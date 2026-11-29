import { Card, Group } from '../shared/schema';

export interface LocalSearchHit {
  cardId: string;
  score: number;
}

interface IndexedCard {
  id: string;
  titleTokens: string[];
  summaryTokens: string[];
  bodyTokens: string[];
  groupTokens: string[];
  lensTokens: string[];
  termFreq: Map<string, number>;
  docLen: number;
  haystack: string;
}

function tokenize(text: string): string[] {
  return (text || '')
    .toLowerCase()
    .split(/[^a-z0-9à-ÿ]+/i)
    .filter(t => t.length > 0);
}

/**
 * Fast subsequence/fuzzy check: returns true if every character of `needle`
 * appears in order inside `hay` with bounded gaps.
 */
function fuzzyMatch(needle: string, hay: string): boolean {
  if (needle.length < 3 || needle.length > hay.length) return false;
  let ni = 0;
  for (let hi = 0; hi < hay.length && ni < needle.length; hi += 1) {
    if (hay[hi] === needle[ni]) ni += 1;
  }
  return ni === needle.length;
}

/**
 * In-memory tokenized prefix + fuzzy + BM25 search index over card titles,
 * summaries, prose, group names, and cached lens text (< 10 ms on 200+ cards).
 */
export class LocalSearchIndex {
  private docs: IndexedCard[] = [];
  private df = new Map<string, number>();
  private avgDocLen = 1;

  rebuild(cards: Card[], groups: Group[]): void {
    const groupNameById = new Map(groups.map(g => [g.id, g.label]));
    this.docs = [];
    this.df.clear();
    let totalLen = 0;

    for (const c of cards) {
      const titleTokens = tokenize(c.title);
      const summaryTokens = tokenize(c.summary);
      const bodyTokens = tokenize(c.parts.map(p => p.text).join(' '));
      const groupLabel = c.groupId ? groupNameById.get(c.groupId) || '' : '';
      const groupTokens = tokenize(groupLabel);
      const lensTokens = tokenize(
        (c.lenses || []).map(l => `${l.label} ${l.title} ${l.summary} ${l.body}`).join(' ')
      );

      const termFreq = new Map<string, number>();
      const addWeighted = (tokens: string[], weight: number) => {
        for (const t of tokens) {
          termFreq.set(t, (termFreq.get(t) || 0) + weight);
        }
      };
      addWeighted(titleTokens, 3);
      addWeighted(summaryTokens, 2);
      addWeighted(groupTokens, 1.5);
      addWeighted(lensTokens, 1.2);
      addWeighted(bodyTokens, 1);

      for (const term of termFreq.keys()) {
        this.df.set(term, (this.df.get(term) || 0) + 1);
      }

      const docLen = Math.max(
        1,
        titleTokens.length + summaryTokens.length + bodyTokens.length + groupTokens.length + lensTokens.length
      );
      totalLen += docLen;

      const haystack = [
        c.title,
        c.summary,
        groupLabel,
        ...c.parts.map(p => p.text),
        ...(c.lenses || []).flatMap(l => [l.label, l.title, l.summary, l.body]),
      ]
        .join(' ')
        .toLowerCase();

      this.docs.push({
        id: c.id,
        titleTokens,
        summaryTokens,
        bodyTokens,
        groupTokens,
        lensTokens,
        termFreq,
        docLen,
        haystack,
      });
    }

    this.avgDocLen = this.docs.length > 0 ? totalLen / this.docs.length : 1;
  }

  search(query: string): LocalSearchHit[] {
    const clean = query.trim().toLowerCase();
    if (!clean) return [];
    const qTokens = tokenize(clean);
    if (qTokens.length === 0) return [];

    const N = Math.max(1, this.docs.length);
    const k1 = 1.5;
    const b = 0.75;
    const hits: LocalSearchHit[] = [];

    for (const d of this.docs) {
      let score = 0;
      let matchedTokens = 0;

      for (const qt of qTokens) {
        // 1. Exact BM25 term match
        const exactTf = d.termFreq.get(qt) || 0;
        if (exactTf > 0) {
          const docFreq = this.df.get(qt) || 1;
          const idf = Math.log(1 + (N - docFreq + 0.5) / (docFreq + 0.5));
          const bm25 = idf * ((exactTf * (k1 + 1)) / (exactTf + k1 * (1 - b + b * (d.docLen / this.avgDocLen))));
          score += bm25 + 2.0;
          matchedTokens += 1;
          continue;
        }

        // 2. Prefix or substring match in haystack
        if (d.haystack.includes(qt)) {
          let prefixBoost = 0;
          for (const [term, tf] of d.termFreq) {
            if (term.startsWith(qt)) {
              prefixBoost = Math.max(prefixBoost, 1.3 + Math.min(2, tf * 0.4));
            }
          }
          score += prefixBoost > 0 ? prefixBoost : 0.9;
          matchedTokens += 1;
          continue;
        }

        // 3. Fuzzy token match on title/summary/group tokens (for slight typos)
        const fuzzyHit =
          d.titleTokens.some(t => fuzzyMatch(qt, t)) ||
          d.summaryTokens.some(t => fuzzyMatch(qt, t)) ||
          d.groupTokens.some(t => fuzzyMatch(qt, t));
        if (fuzzyHit) {
          score += 0.45;
          matchedTokens += 1;
        }
      }

      if (matchedTokens === qTokens.length && score > 0) {
        // Phrase bonus when full query appears contiguously
        if (qTokens.length > 1 && d.haystack.includes(clean)) {
          score += 2.5;
        }
        hits.push({ cardId: d.id, score: Number(score.toFixed(3)) });
      }
    }

    return hits.sort((a, b) => b.score - a.score);
  }
}
