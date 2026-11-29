import { CanvasContextDigest } from './prompts';
import { CanvasDocument, Card } from './schema';

export function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.ceil(text.length / 4);
}

function cardSummaryOrLead(c: Card, maxChars: number): string {
  const s = (c.summary || c.parts[0]?.text || '').trim().replace(/\s+/g, ' ');
  return s.slice(0, maxChars);
}

/**
 * Deterministic priority-ordered context digest builder for vscode.lm calls.
 * Priority tiers (never violates tokenBudget once Goal is included):
 *   1. Canvas Goal (never truncated)
 *   2. Focused/selected card(s) token reservation (full prose is passed in <card> tags by caller)
 *   3. 1-hop linked neighbor cards (Summary or Detail depending on remaining budget)
 *   4. Same-group sibling cards (Summary tier)
 *   5. Distant canvas overview (Abstract titles only)
 */
export function buildContextDigest(
  doc: CanvasDocument,
  focusCardIds: string[] = [],
  tokenBudget = 1200
): CanvasContextDigest {
  const focusSet = new Set(focusCardIds);
  const byId = new Map(doc.cards.map(c => [c.id, c]));
  const ctx: CanvasContextDigest = {};
  let remaining = Math.max(120, Math.round(tokenBudget));

  // Tier 1: Canvas Goal — ALWAYS preserved in full, never truncated
  const cleanGoal = doc.goal?.trim();
  if (cleanGoal) {
    ctx.goal = cleanGoal;
    remaining = Math.max(0, remaining - estimateTokens(`Canvas goal: ${cleanGoal}`) - 8);
  }

  // Tier 2: Account for focused card prose budget so we scale surrounding context smoothly
  let focusChars = 0;
  for (const id of focusSet) {
    const c = byId.get(id);
    if (!c) continue;
    focusChars += c.parts.reduce((sum, p) => sum + Math.min(p.text.length, 2500), 0);
  }
  const focusOverhead = Math.min(Math.floor(remaining * 0.35), Math.ceil(focusChars / 12));
  remaining = Math.max(0, remaining - focusOverhead);

  const seenIds = new Set<string>(focusSet);

  // Tier 3: 1-hop linked neighbor cards (Detail if ample budget, else Summary)
  if (focusSet.size > 0 && remaining > 40) {
    const neighborIds: string[] = [];
    const seenNeighbor = new Set<string>();
    for (const e of doc.edges) {
      if (e.kind === 'import_hierarchy') continue;
      if (focusSet.has(e.from) && !focusSet.has(e.to) && !seenNeighbor.has(e.to)) {
        seenNeighbor.add(e.to);
        neighborIds.push(e.to);
      }
      if (focusSet.has(e.to) && !focusSet.has(e.from) && !seenNeighbor.has(e.from)) {
        seenNeighbor.add(e.from);
        neighborIds.push(e.from);
      }
    }
    for (const id of focusSet) {
      const c = byId.get(id);
      const pid = c?.unfoldMeta?.parentCardId;
      if (pid && !focusSet.has(pid) && !seenNeighbor.has(pid)) {
        seenNeighbor.add(pid);
        neighborIds.push(pid);
      }
    }

    const detailMode = remaining > 450;
    const perNeighborMax = detailMode ? 240 : 120;
    const linkedNeighbors: { title: string; summary: string }[] = [];
    for (const nid of neighborIds) {
      if (linkedNeighbors.length >= 6) break;
      const nb = byId.get(nid);
      if (!nb || (!nb.title && !nb.summary && nb.parts.length === 0)) continue;
      const title = (nb.title || 'Note').trim().slice(0, 60);
      const summary = cardSummaryOrLead(nb, perNeighborMax);
      const cost = estimateTokens(`- ${title}: ${summary}\n`);
      if (cost > remaining) break;
      linkedNeighbors.push({ title, summary });
      seenIds.add(nid);
      remaining -= cost;
    }
    if (linkedNeighbors.length > 0) {
      ctx.linkedNeighbors = linkedNeighbors;
    }
  }

  // Tier 4: Same-group sibling cards (Summary tier)
  if (focusCardIds.length >= 1 && remaining > 30) {
    const primaryCard = byId.get(focusCardIds[0]);
    if (primaryCard?.groupId) {
      const grp = doc.groups.find(g => g.id === primaryCard.groupId);
      if (grp) {
        ctx.groupLabel = grp.label;
        remaining = Math.max(0, remaining - estimateTokens(`Current group "${grp.label}": `) - 4);
        const sibTitles: string[] = [];
        const sibSummaries: { title: string; summary: string }[] = [];
        for (const id of grp.cardIds) {
          if (seenIds.has(id)) continue;
          const sib = byId.get(id);
          if (!sib || (!sib.title && !sib.summary)) continue;
          const title = (sib.title || 'Note').trim().slice(0, 56);
          const summary = cardSummaryOrLead(sib, 100);
          const fullCost = estimateTokens(`- ${title}: ${summary}\n`);
          const titleCost = estimateTokens(`${title} | `);
          if (summary && fullCost <= remaining && sibSummaries.length < 6) {
            sibSummaries.push({ title, summary });
            sibTitles.push(title);
            seenIds.add(id);
            remaining -= fullCost;
          } else if (titleCost <= remaining && sibTitles.length < 8) {
            sibTitles.push(title);
            seenIds.add(id);
            remaining -= titleCost;
          } else {
            break;
          }
        }
        if (sibTitles.length > 0) ctx.siblingTitles = sibTitles;
        if (sibSummaries.length > 0) ctx.siblingSummaries = sibSummaries;
      }
    }
  }

  // Tier 5: Distant canvas overview (Abstract titles only)
  if (remaining > 20) {
    const otherTitles: string[] = [];
    for (const c of doc.cards) {
      if (seenIds.has(c.id) || !c.title) continue;
      const title = c.title.trim().slice(0, 56);
      const cost = estimateTokens(`${title} | `);
      if (cost > remaining || otherTitles.length >= 20) break;
      otherTitles.push(title);
      seenIds.add(c.id);
      remaining -= cost;
    }
    if (otherTitles.length > 0) {
      ctx.otherTitles = otherTitles;
    }
  }

  return ctx;
}
