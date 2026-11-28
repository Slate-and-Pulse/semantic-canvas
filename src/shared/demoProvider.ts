import { localFallbackAbstract, splitSentences } from './parsers';
import { fallbackGlyphSvg } from './svg';

interface ExtractedCard {
  id: string;
  partId: string;
  title: string;
  text: string;
}

function extractCardsFromPrompt(prompt: string): ExtractedCard[] {
  const out: ExtractedCard[] = [];
  const regex = /<card\s+([^>]+)>([\s\S]*?)<\/card>/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(prompt)) !== null) {
    const attrs = match[1] || '';
    const text = (match[2] || '').trim();
    const idMatch = attrs.match(/\bid="([^"]*)"/i);
    const partMatch = attrs.match(/\bpartId="([^"]*)"/i);
    const titleMatch = attrs.match(/\btitle="([^"]*)"/i);
    out.push({
      id: idMatch ? idMatch[1] : `c_${out.length + 1}`,
      partId: partMatch ? partMatch[1] : `p_${out.length + 1}`,
      title: titleMatch ? titleMatch[1] : '',
      text,
    });
  }
  return out;
}

/**
 * Deterministic built-in Demo/Mock provider for offline development, UI walkthroughs,
 * and running Semantic Canvas without an active Copilot subscription.
 */
export function runDemoPrompt(prompt: string): string {
  const cards = extractCardsFromPrompt(prompt);

  if (prompt.includes('thumbnail illustration representing this idea as SVG')) {
    const seed = cards[0]?.title || cards[0]?.text || 'idea';
    return fallbackGlyphSvg(seed);
  }

  if (prompt.includes('semantic reading engine') && prompt.includes('</canvas_data>')) {
    const titleMatch = prompt.match(/<canvas_data title="([^"]*)"/i);
    const docTitle = titleMatch?.[1] || 'Imported Article';
    const bodyMatch = prompt.match(/<canvas_data[^>]*>([\s\S]*?)<\/canvas_data>/i);
    const bodyText = (bodyMatch?.[1] || '').trim();
    const paragraphs = bodyText
      .split(/\n{2,}/)
      .map(p => p.trim())
      .filter(p => p.length > 30);
    const bucketCount = Math.max(4, Math.min(6, paragraphs.length || 4));
    const bucketSize = Math.max(1, Math.ceil(paragraphs.length / bucketCount));
    const concepts = Array.from({ length: bucketCount }, (_, i) => {
      const slice = paragraphs.slice(i * bucketSize, (i + 1) * bucketSize).join('\n\n');
      const fallback = localFallbackAbstract([{ id: `p_${i}`, text: slice || docTitle }]);
      return {
        title: fallback.title || `Key Theme ${i + 1}`,
        summary: fallback.summary,
        text: slice.slice(0, 900) || `Core insights from theme ${i + 1} of ${docTitle}.`,
      };
    });
    return JSON.stringify({
      documentTitle: docTitle,
      overview: `Distilled overview of ${docTitle} across ${concepts.length} core concepts.`,
      concepts,
    });
  }

  if (prompt.includes('</canvas_data>')) {
    const title = 'Synthesized Canvas Document';
    const body = cards.length
      ? cards.map((c, i) => `## ${c.title || `Section ${i + 1}`}\n\n${c.text}`).join('\n\n')
      : 'This canvas currently has no notes to synthesize.';
    return `# ${title}\n\n${body}\n`;
  }

  if (prompt.includes('semantic search engine') && prompt.includes('</lens>')) {
    const qMatch = prompt.match(/<lens>([^<]*)<\/lens>/i);
    const qWords = (qMatch?.[1] || '')
      .toLowerCase()
      .split(/\W+/)
      .filter(w => w.length >= 3);
    const matches = cards
      .map(c => {
        const hay = `${c.title} ${c.text}`.toLowerCase();
        const hits = qWords.filter(w => hay.includes(w)).length;
        const score = qWords.length > 0 ? Math.min(0.95, 0.3 + (hits / qWords.length) * 0.65) : 0.7;
        return {
          cardId: c.id,
          score: Number(score.toFixed(2)),
          reason: hits > 0 ? 'Directly discusses query concepts' : 'Related contextual theme',
        };
      })
      .filter(m => m.score >= 0.45)
      .sort((a, b) => b.score - a.score);
    // Guarantee at least one match in demo mode when cards exist
    if (matches.length === 0 && cards.length > 0) {
      matches.push({ cardId: cards[0].id, score: 0.68, reason: 'Closest conceptual match' });
    }
    return JSON.stringify({ matches });
  }

  if (prompt.includes("Continue or complete the user's draft")) {
    const title = cards[0]?.title || 'this note';
    return JSON.stringify({
      continuation: `Building directly on ${title.toLowerCase()}, the next concrete step is to make the constraint explicit and test it against a real scenario before locking in the design. Specifically, outline who owns the handoff, what threshold triggers a fallback, and how you will measure whether the change actually worked.`,
      rationale: 'Extends the draft into concrete next steps and verification criteria',
    });
  }

  if (prompt.includes('collaborative thinking and debate partner')) {
    const steerMatch = prompt.match(/<steer>\s*([\s\S]*?)\s*<\/steer>/i);
    const q = (steerMatch?.[1] || '').trim();
    const title = cards[0]?.title || 'this idea';
    const isDebate = /debate|challenge|counter|wrong|blind/i.test(q);
    return JSON.stringify({
      reply: isDebate
        ? `Pushing back on "${title}": this assumes the bottleneck is what you named, rather than upstream incentives or hidden coordination costs. What concrete evidence would convince you the opposite holds in practice?`
        : `Following up on "${title}": the sharpest way to move this forward is to separate the non-negotiable constraint from the reversible implementation choice, then run a small time-boxed test on the riskiest assumption.`,
      suggestedTitle: isDebate ? `Counterpoint: ${title}`.slice(0, 56) : `Next Step: ${title}`.slice(0, 56),
      suggestedSummary: isDebate
        ? `Challenges the core assumption in "${title}" by testing whether upstream incentives drive the outcome.`
        : `Separates non-negotiable constraints from reversible choices to validate "${title}" quickly.`,
      followUps: [
        'What assumption here is most likely to fail first?',
        'What concrete experiment would settle this in a week?',
        'How would a skeptical stakeholder reframe this?',
      ],
    });
  }

  if (prompt.includes('Scan the cards below for conflicting claims')) {
    const contradictions =
      cards.length >= 2
        ? [
            {
              cardIds: [cards[0].id, cards[1].id],
              tension: 'Competing priorities',
              reason: `"${cards[0].title || 'First note'}" and "${cards[1].title || 'Second note'}" pull in different directions on the primary lever.`,
            },
          ]
        : [];
    return JSON.stringify({ contradictions });
  }

  if (prompt.includes('Identify the missing concept, hidden prerequisite')) {
    const a = cards[0]?.title || 'First concept';
    const b = cards[1]?.title || 'Second concept';
    return JSON.stringify({
      title: 'Shared Prerequisite',
      summary: `A common structural assumption links "${a}" and "${b}".`,
      body: `Both "${a}" and "${b}" rely on an implicit shared condition that determines whether they reinforce or constrain each other.`,
      relation: 'shared prerequisite',
    });
  }

  if (prompt.includes('analytical reframing engine') && prompt.includes('</lens>')) {
    const lensMatch = prompt.match(/<lens>([^<]*)<\/lens>/i);
    const lensText = (lensMatch ? lensMatch[1] : '').trim();
    const isReverse = /opposing|inverted|contrarian/i.test(lensText);
    const isWhy = /ask "why\?"|root cause|deeper motivation/i.test(lensText);
    const base = cards[0]?.text || 'this idea';
    const first = splitSentences(base)[0] || base.slice(0, 100);
    if (isWhy) {
      return JSON.stringify({
        title: 'Root Purpose',
        summary: `Beneath "${cards[0]?.title || 'this note'}", the deeper driver is solving an underlying structural need.`,
        body: `Asking "why" reveals that "${first}" is not an end in itself—it responds to a more fundamental constraint that shapes every downstream choice.`,
        keyPoints: ['Traces surface claim to root need', 'Clarifies why it matters in practice'],
      });
    }
    if (isReverse) {
      return JSON.stringify({
        title: 'Inverted Perspective',
        summary: `The opposite case challenges the core assumption behind "${cards[0]?.title || 'this note'}".`,
        body: `Reversing the claim suggests that instead of "${first}", the constraining factor may operate in the opposite direction.`,
        keyPoints: ['Questions the primary assumption', 'Tests whether the inverse holds under different conditions'],
      });
    }
    return JSON.stringify({
      title: 'Reframed View',
      summary: `Examined through this lens, the critical factor is how "${cards[0]?.title || 'this idea'}" holds up under scrutiny.`,
      body: `Viewed through the requested lens, "${first}" highlights hidden trade-offs, dependencies, and criteria worth validating before committing.`,
      keyPoints: ['Surfaces hidden assumptions', 'Highlights actionable gaps'],
    });
  }

  if (prompt.includes('Distill the following group of related notes')) {
    const validPartIds = cards.map(c => c.partId);
    return JSON.stringify({
      title: 'Distilled Group Concept',
      summary: `Together, these ${cards.length} notes converge on one overarching theme while leaving key implementation trade-offs open.`,
      themes: ['core theme', 'alignment'],
      unresolved: ['Which constraint should take priority?'],
      attributions: [{ sentenceIndex: 0, partIds: validPartIds.slice(0, 3) }],
    });
  }

  if (prompt.includes('Group the cards below by meaning into clusters')) {
    const half = Math.max(1, Math.ceil(cards.length / 2));
    const clusters = [
      { label: 'Core Themes', cardIds: cards.slice(0, half).map(c => c.id) },
      { label: 'Supporting Ideas', cardIds: cards.slice(half).map(c => c.id) },
    ].filter(g => g.cardIds.length > 0);
    const merge =
      cards.length >= 2
        ? [
            {
              cardIds: [cards[0].id, cards[1].id],
              reason: 'These two notes address complementary aspects of the same problem.',
            },
          ]
        : [];
    return JSON.stringify({ clusters, merge });
  }

  if (prompt.includes('Score each card along two independent axes')) {
    const xMatch = prompt.match(/X-axis: "([^"]+)" \(0\.0\) to "([^"]+)" \(1\.0\)/);
    const yMatch = prompt.match(/Y-axis: "([^"]+)" \(0\.0\) to "([^"]+)" \(1\.0\)/);
    const xLow = xMatch ? xMatch[1] : 'Low X';
    const xHigh = xMatch ? xMatch[2] : 'High X';
    const yLow = yMatch ? yMatch[1] : 'Low Y';
    const yHigh = yMatch ? yMatch[2] : 'High Y';
    const coords: [number, number][] = [
      [0.2, 0.82],
      [0.78, 0.78],
      [0.25, 0.24],
      [0.76, 0.22],
      [0.5, 0.55],
    ];
    const scores = cards.map((c, idx) => {
      const [bx, by] = coords[idx % coords.length];
      const jitter = Math.floor(idx / coords.length) * 0.07;
      return {
        cardId: c.id,
        x: Number(Math.min(0.95, Math.max(0.05, bx + jitter)).toFixed(2)),
        y: Number(Math.min(0.95, Math.max(0.05, by - jitter)).toFixed(2)),
      };
    });
    return JSON.stringify({ xLow, xHigh, yLow, yHigh, scores });
  }

  if (prompt.includes('Classify each card by the semantic criterion')) {
    const critMatch = prompt.match(/semantic criterion "([^"]+)"/);
    const criterion = critMatch ? critMatch[1] : 'Semantic Role';
    const lower = criterion.toLowerCase();
    const palette: { accent: string; tag: string }[] = lower.includes('risk')
      ? [
          { accent: 'teal', tag: 'Low Risk' },
          { accent: 'amber', tag: 'Medium Risk' },
          { accent: 'rose', tag: 'High Risk' },
        ]
      : lower.includes('confidence') || lower.includes('maturity')
        ? [
            { accent: 'teal', tag: 'Validated' },
            { accent: 'blue', tag: 'Emerging' },
            { accent: 'amber', tag: 'Speculative' },
          ]
        : [
            { accent: 'blue', tag: 'Claim' },
            { accent: 'teal', tag: 'Evidence' },
            { accent: 'amber', tag: 'Question' },
            { accent: 'purple', tag: 'Strategy' },
            { accent: 'rose', tag: 'Critique' },
          ];
    const items = cards.map((c, idx) => {
      const pick = palette[idx % palette.length];
      return { cardId: c.id, accent: pick.accent, tag: pick.tag };
    });
    return JSON.stringify({ criterion, items });
  }

  if (prompt.includes('Score each card from 0.0 to 1.0 along the spectrum')) {
    const specMatch = prompt.match(/spectrum "([^"]+)" \(0\.0\) to "([^"]+)" \(1\.0\)/);
    const low = specMatch ? specMatch[1] : 'Low';
    const high = specMatch ? specMatch[2] : 'High';
    const scores = cards.map((c, idx) => ({
      cardId: c.id,
      value: cards.length > 1 ? Number((idx / (cards.length - 1)).toFixed(2)) : 0.5,
    }));
    return JSON.stringify({ low, high, scores });
  }

  if (prompt.includes('Dissect the text into exactly')) {
    const m = prompt.match(/exactly (\d+)/);
    const n = m ? Math.max(2, Math.min(4, Number(m[1]))) : 3;
    const baseText = cards.map(c => c.text).join(' ');
    const sents = splitSentences(baseText);
    const kinds = ['claim', 'cause', 'effect', 'assumption'];
    const items = Array.from({ length: n }, (_, i) => ({
      title: `Atomic Part ${i + 1}`,
      kind: kinds[i % kinds.length],
      text: sents[i] || `Distinct component ${i + 1} extracted from the note.`,
    }));
    return JSON.stringify(items);
  }

  if (prompt.includes('Lay out the logical skeleton')) {
    return JSON.stringify([
      { title: 'Core Premise', kind: 'claim', text: 'The main claim establishes the central relationship.' },
      { title: 'Hidden Assumption', kind: 'assumption', text: 'The argument assumes background conditions remain stable.' },
      { title: 'Key Implication', kind: 'implication', text: 'If the premise holds, downstream decisions should adapt accordingly.' },
    ]);
  }

  if (prompt.includes('key concepts:') || prompt.includes('key concrete elements')) {
    return JSON.stringify([
      { title: 'Core Concept', kind: 'concept', text: 'Primary concept named in the source text.' },
      { title: 'Core Metric', kind: 'figure', text: 'Implicit magnitude or threshold that needs quantification.' },
      { title: 'Open Question', kind: 'question', text: 'What concrete evidence validates this claim in practice?' },
    ]);
  }

  if (prompt.includes('concrete, specific, distinct examples')) {
    return JSON.stringify([
      { title: 'Everyday Scenario', kind: 'example', text: 'A practical day-to-day situation illustrating this principle.' },
      { title: 'Scale Scenario', kind: 'example', text: 'A larger organizational case where the same pattern emerges.' },
    ]);
  }

  if (prompt.includes('counter-examples, edge conditions, or failure scenarios')) {
    return JSON.stringify([
      { title: 'Scale Breakdown', kind: 'failure_mode', text: 'At high volume, coordination overhead can reverse the expected benefit.' },
      { title: 'Boundary Condition', kind: 'edge_case', text: 'The claim fails when baseline assumptions do not hold.' },
      { title: 'Counter-Example', kind: 'counterexample', text: 'A contrasting real-world case produces the opposite outcome.' },
    ]);
  }

  if (/\b(SYNTHESIZE|COMPARE|RESOLVE)\b/.test(prompt)) {
    const partIds = cards.map(c => c.partId);
    const firstFallback = localFallbackAbstract(
      cards.map(c => ({ id: c.partId, text: c.text }))
    );
    if (prompt.includes('COMPARE')) {
      return JSON.stringify({
        title: `Comparing ${firstFallback.title}`.slice(0, 60),
        summary: 'Both notes target the same underlying problem space. They diverge on which lever should carry primary weight.',
        themes: firstFallback.themes,
        agreements: ['shared goal', 'common context'],
        divergences: ['primary lever', 'trade-off priority'],
        unresolved: [],
        attributions: [
          { sentenceIndex: 0, partIds: partIds.slice(0, 2) },
          { sentenceIndex: 1, partIds },
        ],
      });
    }
    if (prompt.includes('RESOLVE')) {
      return JSON.stringify({
        title: `Resolving ${firstFallback.title}`.slice(0, 60),
        summary: 'Both positions hold when scoped to different contexts. Sequence the lower-cost lever first and apply the second where constraints bind.',
        themes: firstFallback.themes,
        agreements: ['shared objective'],
        divergences: [],
        unresolved: ['exact handoff threshold between the two approaches'],
        attributions: [
          { sentenceIndex: 0, partIds },
          { sentenceIndex: 1, partIds: partIds.slice(-1) },
        ],
      });
    }
    return JSON.stringify({
      title: `Synthesis: ${firstFallback.title}`.slice(0, 60),
      summary: 'Combining these notes reveals a system-level insight beyond either note alone. The interaction between them reframes the problem.',
      themes: firstFallback.themes.length ? firstFallback.themes : ['synthesis', 'connection'],
      agreements: [],
      divergences: [],
      unresolved: [],
      attributions: [
        { sentenceIndex: 0, partIds },
        { sentenceIndex: 1, partIds: partIds.slice(0, 2) },
      ],
    });
  }

  if (prompt.includes('<group label=')) {
    return JSON.stringify({
      title: 'Group Overview',
      summary: `This group brings together ${cards.length} related notes exploring connected facets of the topic.`,
    });
  }

  // Default: single-card abstract
  const fb = localFallbackAbstract(cards.map(c => ({ id: c.partId, text: c.text })));
  return JSON.stringify({
    title: fb.title,
    summary: fb.summary,
  });
}
