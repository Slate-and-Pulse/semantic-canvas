import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { runDemoPrompt } from '../src/shared/demoProvider';
import {
  applyBack,
  applyOriginals,
  applyPinchApart,
  applyUndoArrangement,
  createHistoryEntry,
} from '../src/shared/history';
import {
  extractBalancedJson,
  parseAbstractResult,
  parseAccentClassifyResult,
  parseAxisScoresResult,
  parseBridgeResult,
  parseContinueDraftResult,
  parseContradictionScanResult,
  parseDistillDocumentResult,
  parseDistillGroupResult,
  parseLensResult,
  parseMergeResult,
  parseQuadrantScoresResult,
  parseSpotlightResult,
  parseThemeClustersResult,
  parseThreadReplyResult,
  parseUnfoldResult,
  unwrapMarkdown,
} from '../src/shared/parsers';
import {
  abstractPrompt,
  accentClassifyPrompt,
  axisScorePrompt,
  bridgePrompt,
  cardThreadPrompt,
  continueDraftPrompt,
  contradictionScanPrompt,
  customLensPrompt,
  distillDocumentPrompt,
  distillGroupPrompt,
  formatCanvasContext,
  mergePrompt,
  quadrantScorePrompt,
  spotlightPrompt,
  synthesizeMarkdownPrompt,
  themeClusterPrompt,
  thumbSvgPrompt,
  unfoldPrompt,
} from '../src/shared/prompts';
import {
  SCHEMA_VERSION,
  createCard,
  createEmptyCanvas,
  createPart,
  parseCanvasDocument,
  serializeCanvas,
} from '../src/shared/schema';
import { sanitizeSvg } from '../src/shared/svg';
import { parseDocumentIntoSections } from '../src/webview/importParser';
import {
  computeBezierEdge,
  computeQuadrantLayout,
  computeSiblingColumnLayout,
  findFreeSpot,
  overlapsAny,
} from '../src/webview/layout';

describe('schema v2 & canonical serialization', () => {
  it('parses empty text into a valid empty v2 canvas', () => {
    const res = parseCanvasDocument('');
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.doc.schemaVersion, SCHEMA_VERSION);
      assert.deepEqual(res.doc.cards, []);
    }
  });

  it('rejects legacy v1 canvases with unsupportedVersion', () => {
    const res = parseCanvasDocument('{"v":1,"cards":[]}');
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.unsupportedVersion, 1);
      assert.match(res.error, /schemaVersion: 2/);
    }
  });

  it('serializes with integer coordinates, sorted card IDs, and strips dangling edges', () => {
    const doc = createEmptyCanvas('cv_test');
    doc.cards.push(
      createCard({ id: 'c_b', x: 10.6, y: 20.4, parts: [createPart('B', null, 'p_b')] }),
      createCard({
        id: 'c_a',
        x: 1.2,
        y: 2.9,
        branchCollapsed: true,
        parts: [createPart('A', null, 'p_a')],
      })
    );
    doc.edges.push(
      { id: 'e_valid', from: 'c_a', to: 'c_b', kind: 'unfold', style: 'dashed' },
      { id: 'e_dangling', from: 'c_a', to: 'c_missing', kind: 'unfold', style: 'dashed' }
    );

    const text = serializeCanvas(doc);
    assert.ok(text.endsWith('\n'));
    const parsed = JSON.parse(text);
    assert.deepEqual(
      parsed.cards.map((c: { id: string }) => c.id),
      ['c_a', 'c_b']
    );
    assert.equal(parsed.cards[0].x, 1);
    assert.equal(parsed.cards[0].y, 3);
    assert.equal(parsed.cards[0].branchCollapsed, true);
    assert.equal(parsed.cards[1].x, 11);
    assert.equal(parsed.cards[1].y, 20);
    assert.equal(parsed.edges.length, 1);
    assert.equal(parsed.edges[0].id, 'e_valid');
  });
});

describe('non-destructive history engine', () => {
  it('supports Back, Pinch apart, recursive Originals, and Undo arrangement', () => {
    const doc = createEmptyCanvas('cv_hist');
    const c1 = createCard({ id: 'c_1', x: 0, y: 0, title: 'One', parts: [createPart('First', null, 'p_1')] });
    const c2 = createCard({ id: 'c_2', x: 200, y: 0, title: 'Two', parts: [createPart('Second', null, 'p_2')] });
    const c3 = createCard({ id: 'c_3', x: 400, y: 0, title: 'Three', parts: [createPart('Third', null, 'p_3')] });

    // Merge c1 + c2 -> m1
    const m1 = createCard({
      id: 'c_m1',
      kind: 'merged',
      x: 100,
      y: 0,
      title: 'M1',
      parts: [...c1.parts, ...c2.parts],
    });
    const op1 = createHistoryEntry({
      op: 'merge',
      targetIds: [m1.id],
      createdIds: { cards: [m1.id] },
      snapshot: { replacedCards: [c1, c2] },
    });

    // Merge m1 + c3 -> m2
    const m2 = createCard({
      id: 'c_m2',
      kind: 'merged',
      x: 300,
      y: 120,
      title: 'M2',
      parts: [...m1.parts, ...c3.parts],
    });
    const op2 = createHistoryEntry({
      op: 'merge',
      targetIds: [m2.id],
      createdIds: { cards: [m2.id] },
      snapshot: { replacedCards: [m1, c3] },
    });

    doc.cards = [m2];
    doc.history = [op1, op2];

    // Pinch apart m2 -> restores m1 and c3 offset around (300, 120)
    const pinched = applyPinchApart(doc, m2.id);
    assert.ok(pinched);
    assert.deepEqual(
      pinched.doc.cards.map(c => c.id).sort(),
      ['c_3', 'c_m1']
    );
    assert.notEqual(pinched.doc.cards[0].x, pinched.doc.cards[1].x);

    // Originals on m2 -> recursively unwinds to c1, c2, c3
    const orig = applyOriginals(doc, m2.id);
    assert.equal(orig.stepsUndone, 2);
    assert.deepEqual(
      orig.doc.cards.map(c => c.id).sort(),
      ['c_1', 'c_2', 'c_3']
    );

    // Layout arrangement + Undo arrangement
    const laidOut = structuredClone(orig.doc);
    const prevPos = Object.fromEntries(laidOut.cards.map(c => [c.id, { x: c.x, y: c.y }]));
    laidOut.cards[0].x = 999;
    laidOut.history.push(
      createHistoryEntry({
        op: 'layout',
        targetIds: laidOut.cards.map(c => c.id),
        snapshot: { previousPositions: prevPos },
      })
    );
    const undone = applyUndoArrangement(laidOut);
    assert.ok(undone);
    assert.equal(undone.cards.find(c => c.id === 'c_1')?.x, 0);

    // Back on single card
    const backRes = applyBack(doc, m2.id);
    assert.ok(backRes);
    assert.deepEqual(
      backRes.doc.cards.map(c => c.id).sort(),
      ['c_3', 'c_m1']
    );
  });
});

describe('defensive parsers & SVG sanitization', () => {
  it('extracts JSON wrapped in prose and fences even with braces inside strings', () => {
    const raw = 'Sure! Here you go:\n```json\n{"title":"Brace {test}","summary":"Ok."}\n```\nThanks!';
    const json = extractBalancedJson(raw);
    assert.deepEqual(JSON.parse(json), { title: 'Brace {test}', summary: 'Ok.' });
  });

  it('drops hallucinated partIds during merge attribution parsing', () => {
    const raw = JSON.stringify({
      title: 'Synth',
      summary: 'Sentence one. Sentence two.',
      themes: ['a'],
      attributions: [
        { sentenceIndex: 0, partIds: ['p_1', 'p_hallucinated'] },
        { sentenceIndex: 1, partIds: ['p_fake'] },
      ],
    });
    const parsed = parseMergeResult(raw, ['p_1', 'p_2']);
    assert.deepEqual(parsed.attributions, [{ sentenceIndex: 0, partIds: ['p_1'] }]);
  });

  it('unwraps a single outer markdown fence while preserving inner code fences', () => {
    const md = '```markdown\n# Heading\n\n```ts\nconst x = 1;\n```\n```';
    assert.equal(unwrapMarkdown(md), '# Heading\n\n```ts\nconst x = 1;\n```');
  });

  it('sanitizes safe SVG and rejects unsafe vectors', () => {
    const safe = sanitizeSvg('Here: <svg viewBox="0 0 120 80"><rect width="120" height="80"/></svg>');
    assert.ok(safe.includes('xmlns="http://www.w3.org/2000/svg"'));
    assert.throws(() => sanitizeSvg('<svg><script>alert(1)</script></svg>'), /Unsafe SVG/);
    assert.throws(() => sanitizeSvg('<svg onload="alert(1)"></svg>'), /Unsafe SVG/);
    assert.throws(() => sanitizeSvg('<svg><foreignObject/></svg>'), /Unsafe SVG/);
    assert.throws(() => sanitizeSvg('<svg><a href="javascript:alert(1)"/></svg>'), /Unsafe SVG/);
  });
});

describe('demoProvider round-trip against all prompt contracts', () => {
  it('satisfies every parser contract deterministically', () => {
    const p1 = createPart('Cities grow faster than transport capacity.', null, 'p_1');
    const p2 = createPart('Remote work cuts commutes and emissions.', null, 'p_2');

    const abs = parseAbstractResult(runDemoPrompt(abstractPrompt(p1)));
    assert.ok(abs.title && abs.summary);

    const merged = parseMergeResult(runDemoPrompt(mergePrompt([p1, p2], 'compare')), ['p_1', 'p_2']);
    assert.ok(merged.agreements.length > 0 && merged.divergences.length > 0);
    assert.ok(merged.attributions.length > 0);

    const parts = parseUnfoldResult(runDemoPrompt(unfoldPrompt([p1], 'parts', 3)), 3);
    assert.equal(parts.length, 3);

    const lens = parseLensResult(
      runDemoPrompt(customLensPrompt('What are operational risks?', [{ id: 'c_1', title: 'T', text: p1.text }]))
    );
    assert.ok(lens.title && lens.body);

    const bridge = parseBridgeResult(
      runDemoPrompt(
        bridgePrompt(
          { id: 'c_1', title: 'A', text: p1.text },
          { id: 'c_2', title: 'B', text: p2.text }
        )
      )
    );
    assert.ok(bridge.relation);

    const distilled = parseDistillGroupResult(
      runDemoPrompt(
        distillGroupPrompt('Mobility', [
          { id: 'c_1', partId: 'p_1', title: 'A', text: p1.text },
          { id: 'c_2', partId: 'p_2', title: 'B', text: p2.text },
        ])
      ),
      ['p_1', 'p_2']
    );
    assert.ok(distilled.attributions.length > 0);

    const clusters = parseThemeClustersResult(
      runDemoPrompt(
        themeClusterPrompt([
          { id: 'c_1', title: 'A', summary: p1.text },
          { id: 'c_2', title: 'B', summary: p2.text },
        ])
      ),
      ['c_1', 'c_2']
    );
    assert.ok(clusters.clusters.length > 0);

    const axis = parseAxisScoresResult(
      runDemoPrompt(
        axisScorePrompt(
          [
            { id: 'c_1', title: 'A', summary: p1.text },
            { id: 'c_2', title: 'B', summary: p2.text },
          ],
          'Abstract',
          'Concrete'
        )
      ),
      ['c_1', 'c_2']
    );
    assert.equal(axis.scores.length, 2);

    const svg = sanitizeSvg(runDemoPrompt(thumbSvgPrompt('Mobility', p1.text)));
    assert.ok(svg.startsWith('<svg'));

    const md = unwrapMarkdown(
      runDemoPrompt(synthesizeMarkdownPrompt('Structured Document', '<card title="A">Body</card>'))
    );
    assert.ok(md.includes('# Synthesized Canvas Document'));

    const docDistill = parseDistillDocumentResult(
      runDemoPrompt(
        distillDocumentPrompt(
          'Long Essay',
          'First major theme paragraph with details.\n\nSecond major theme paragraph with evidence.\n\nThird major theme paragraph.\n\nFourth conclusion paragraph.'
        )
      )
    );
    assert.ok(docDistill.concepts.length >= 4 && docDistill.overview.length > 0);

    const spot = parseSpotlightResult(
      runDemoPrompt(
        spotlightPrompt('commuting emissions', [
          { id: 'c_1', title: 'Transport', summary: p1.text },
          { id: 'c_2', title: 'Remote work', summary: p2.text },
        ])
      ),
      ['c_1', 'c_2']
    );
    assert.ok(spot.length >= 1 && spot[0].cardId === 'c_2');

    const conflicts = parseContradictionScanResult(
      runDemoPrompt(
        contradictionScanPrompt([
          { id: 'c_1', title: 'Expand roads', summary: p1.text },
          { id: 'c_2', title: 'Cut commutes', summary: p2.text },
        ])
      ),
      ['c_1', 'c_2']
    );
    assert.equal(conflicts.length, 1);
    assert.deepEqual(conflicts[0].cardIds, ['c_1', 'c_2']);
  });
});

describe('Phase 2 layout & optical import helpers', () => {
  it('places unfolded siblings in an aligned vertical column to the right of parent', () => {
    const parent = createCard({ id: 'c_root', x: 100, y: 200, width: 250, parts: [createPart('Root')] });
    const positions = computeSiblingColumnLayout(parent, [140, 140, 140], 230, [parent]);
    assert.equal(positions.length, 3);
    assert.equal(positions[0].x, positions[1].x);
    assert.equal(positions[1].x, positions[2].x);
    assert.ok(positions[0].x > parent.x + 250);
    assert.ok(positions[1].y > positions[0].y && positions[2].y > positions[1].y);
  });

  it('computes edge-to-edge cubic Bézier curves between card ports', () => {
    const curve = computeBezierEdge(
      { x: 0, y: 0, w: 250, h: 120 },
      { x: 350, y: 40, w: 230, h: 120 }
    );
    assert.ok(curve.path.startsWith('M 250.0 60.0 C'));
    assert.equal(curve.x1, 250);
    assert.equal(curve.x2, 350);
  });

  it('consolidates long multi-heading articles without 80-card micro-chunk explosion', () => {
    const bigMd =
      '# Long Article\n\n' +
      Array.from(
        { length: 40 },
        (_, i) =>
          `## Chapter ${i + 1}\n` +
          `### Sub ${i + 1}a\n` +
          'Detailed analysis sentence for this section. '.repeat(8)
      ).join('\n\n');
    const parsed = parseDocumentIntoSections(bigMd, 'article');
    assert.ok(parsed.sections.length <= 16, `expected <= 16 sections, got ${parsed.sections.length}`);
    assert.ok(parsed.sections.every(s => !/\(\d+\)$/.test(s.title)));
  });
});

describe('Phase 4: 2D Quadrants, semantic color accents & attribute undo', () => {
  it('round-trips quadrantScorePrompt and accentClassifyPrompt through demoProvider and parsers', () => {
    const briefs = [
      { id: 'c_1', title: 'Quick Win', summary: 'Small effort with large impact.' },
      { id: 'c_2', title: 'Big Bet', summary: 'Large effort with transformative upside.' },
      { id: 'c_3', title: 'Risky Refactor', summary: 'Uncertain migration with high failure risk.' },
    ];
    const quad = parseQuadrantScoresResult(
      runDemoPrompt(quadrantScorePrompt(briefs, 'Low Effort', 'High Effort', 'Low Impact', 'High Impact')),
      briefs.map(b => b.id)
    );
    assert.equal(quad.xLow, 'Low Effort');
    assert.equal(quad.yHigh, 'High Impact');
    assert.equal(quad.scores.length, 3);
    assert.ok(quad.scores.every(s => s.x >= 0 && s.x <= 1 && s.y >= 0 && s.y <= 1));

    const acc = parseAccentClassifyResult(
      runDemoPrompt(accentClassifyPrompt(briefs, 'Risk level')),
      briefs.map(b => b.id)
    );
    assert.equal(acc.criterion, 'Risk level');
    assert.equal(acc.items.length, 3);
    assert.ok(acc.items.every(i => Boolean(i.accent) && Boolean(i.tag)));

    // Invalid accent falls back cleanly to neutral
    const sanitized = parseAccentClassifyResult(
      JSON.stringify({
        criterion: 'Custom',
        items: [{ cardId: 'c_1', accent: 'neon-pink', tag: 'Novel' }],
      }),
      ['c_1']
    );
    assert.equal(sanitized.items[0].accent, 'neutral');
  });

  it('lays out cards across 2D quadrant plane with inverted Y (high score near top) and no overlaps', () => {
    const cHigh = createCard({ id: 'c_hi', x: 0, y: 0, title: 'High', parts: [createPart('High impact')] });
    const cLow = createCard({ id: 'c_lo', x: 0, y: 0, title: 'Low', parts: [createPart('Low impact')] });
    const cSame = createCard({ id: 'c_same', x: 0, y: 0, title: 'Same', parts: [createPart('Also high')] });

    const { positions, quadrant } = computeQuadrantLayout(
      [
        { cardId: 'c_hi', x: 0.2, y: 0.9 },
        { cardId: 'c_same', x: 0.2, y: 0.9 },
        { cardId: 'c_lo', x: 0.85, y: 0.1 },
      ],
      { xLow: 'Low Effort', xHigh: 'High Effort', yLow: 'Low Impact', yHigh: 'High Impact' },
      [cHigh, cSame, cLow]
    );

    const pHi = positions.get('c_hi')!;
    const pSame = positions.get('c_same')!;
    const pLo = positions.get('c_lo')!;
    assert.ok(pHi.y < pLo.y, 'high Y score should be above low Y score');
    assert.ok(pHi.x < pLo.x, 'low X score should be left of high X score');
    assert.ok(
      pHi.x !== pSame.x || pHi.y !== pSame.y,
      'colliding cards in same quadrant must be separated cleanly'
    );
    assert.ok(quadrant.x0 < quadrant.midX && quadrant.midX < quadrant.x1);
    assert.ok(quadrant.y0 < quadrant.midY && quadrant.midY < quadrant.y1);
  });

  it('persists and reverts card.attributes cleanly via applyUndoArrangement and serializeCanvas', () => {
    const doc = createEmptyCanvas('cv_attr');
    const c1 = createCard({ id: 'c_1', x: 10, y: 20, title: 'One', parts: [createPart('Body 1')] });
    const c2 = createCard({
      id: 'c_2',
      x: 300,
      y: 20,
      title: 'Two',
      parts: [createPart('Body 2')],
      attributes: { accent: 'blue', role: 'Claim' },
    });
    doc.cards = [c1, c2];

    const prevPos = { c_1: { x: 10, y: 20 }, c_2: { x: 300, y: 20 } };
    const prevAttr = { c_1: undefined, c_2: { accent: 'blue' as const, role: 'Claim' } };

    doc.cards[0].x = 500;
    doc.cards[0].attributes = { accent: 'rose', role: 'High Risk', scores: { effort: 0.8 } };
    doc.cards[1].attributes = { accent: 'teal', role: 'Low Risk' };
    doc.history.push(
      createHistoryEntry({
        op: 'layout',
        targetIds: ['c_1', 'c_2'],
        snapshot: { previousPositions: prevPos, previousAttributes: prevAttr },
      })
    );

    const serialized = JSON.parse(serializeCanvas(doc));
    assert.equal(serialized.cards[0].attributes.accent, 'rose');
    assert.equal(serialized.cards[0].attributes.scores.effort, 0.8);

    const undone = applyUndoArrangement(doc);
    assert.ok(undone);
    assert.equal(undone.cards.find(c => c.id === 'c_1')?.x, 10);
    assert.equal(undone.cards.find(c => c.id === 'c_1')?.attributes, undefined);
    assert.equal(undone.cards.find(c => c.id === 'c_2')?.attributes?.accent, 'blue');
    assert.equal(undone.cards.find(c => c.id === 'c_2')?.attributes?.role, 'Claim');
  });
});

describe('AI quality: Canvas Goal, context digest & grounded prompts', () => {
  it('persists optional doc.goal in schema v2 and omits it when empty', () => {
    const doc = createEmptyCanvas('cv_goal');
    const withoutGoal = JSON.parse(serializeCanvas(doc));
    assert.equal('goal' in withoutGoal, false);

    doc.goal = '  Prioritize Q3 reliability fixes before growth tasks  ';
    const serialized = serializeCanvas(doc);
    const parsed = parseCanvasDocument(serialized);
    assert.equal(parsed.ok, true);
    if (parsed.ok) {
      assert.equal(parsed.doc.goal, 'Prioritize Q3 reliability fixes before growth tasks');
    }
  });

  it('embeds compact <canvas_context> and writing craft rules without polluting <card> tags', () => {
    const ctx = {
      goal: 'Eliminate launch blockers first',
      groupLabel: 'Launch Blockers',
      siblingTitles: ['Audit Rate Limits', 'Rotate Tokens'],
      linkedNeighbors: [{ title: 'Checkout SLA', summary: 'Must stay under 600ms on mobile.' }],
      otherTitles: ['Write Changelog'],
    };
    const block = formatCanvasContext(ctx);
    assert.ok(block.startsWith('<canvas_context>') && block.endsWith('</canvas_context>'));
    assert.ok(block.includes('Eliminate launch blockers first'));
    assert.ok(block.includes('Launch Blockers'));
    assert.ok(!block.includes('<card'), 'canvas_context must not contain <card> tags');

    const p = createPart('Fix Android checkout stall of 2.8s on payment screen.', null, 'p_1');
    const absPrompt = abstractPrompt(p, ctx);
    assert.ok(absPrompt.includes('Reply in the same language'));
    assert.ok(absPrompt.includes('Never use meta-filler'));
    assert.ok(absPrompt.includes('<canvas_context>'));

    const abs = parseAbstractResult(runDemoPrompt(absPrompt));
    assert.ok(abs.title && abs.summary);

    const lensPrompt = customLensPrompt('Operational Risks', [{ id: 'c_1', title: 'Checkout', text: p.text }], ctx);
    assert.ok(lensPrompt.includes('<canvas_context>'));
    const lens = parseLensResult(runDemoPrompt(lensPrompt));
    assert.ok(lens.title && lens.summary);

    const quadPrompt = quadrantScorePrompt(
      [
        { id: 'c_1', title: 'Fix lag', summary: p.text },
        { id: 'c_2', title: 'Write post', summary: 'Draft launch announcement.' },
      ],
      'Low Effort',
      'High Effort',
      'Low Impact',
      'High Impact',
      ctx
    );
    assert.ok(quadPrompt.includes('0.05 to 0.95'));
    assert.ok(quadPrompt.includes('<canvas_context>'));
    const quad = parseQuadrantScoresResult(runDemoPrompt(quadPrompt), ['c_1', 'c_2']);
    assert.equal(quad.scores.length, 2);
  });

  it('round-trips continueDraftPrompt and cardThreadPrompt through demoProvider and parsers', () => {
    const contPrompt = continueDraftPrompt(
      { title: 'Auth Split', summary: 'Separate auth.', text: 'We should decouple auth from the API gateway because' },
      undefined,
      { goal: 'Harden backend architecture' }
    );
    assert.ok(contPrompt.includes('<canvas_context>'));
    const cont = parseContinueDraftResult(runDemoPrompt(contPrompt));
    assert.ok(cont.continuation.length > 20);

    const threadPrompt = cardThreadPrompt(
      [{ id: 'c_1', title: 'Auth Split', text: 'Decouple auth from gateway.' }],
      [{ role: 'user', text: 'First thought' }],
      'Debate this — challenge my assumption',
      { goal: 'Harden backend architecture' }
    );
    assert.ok(threadPrompt.includes('<thread_history>'));
    const reply = parseThreadReplyResult(runDemoPrompt(threadPrompt));
    assert.ok(reply.reply.length > 20 && reply.suggestedTitle && reply.followUps.length >= 2);
  });

  it('guarantees zero spatial overlap for spawned cards even on a densely packed canvas', () => {
    // Build a dense 4x4 grid surrounding a center parent card
    const dense: ReturnType<typeof createCard>[] = [];
    for (let gx = -1; gx <= 3; gx += 1) {
      for (let gy = -2; gy <= 2; gy += 1) {
        dense.push(
          createCard({
            id: `c_g_${gx}_${gy}`,
            x: gx * 270,
            y: gy * 210,
            width: 250,
            parts: [createPart('Dense card content.')],
          })
        );
      }
    }
    const parent = dense.find(c => c.id === 'c_g_0_0')!;
    const heights = new Map(dense.map(c => [c.id, 185]));

    const positions = computeSiblingColumnLayout(parent, [185, 185, 185], 240, dense, heights);
    assert.equal(positions.length, 3);
    for (let i = 0; i < positions.length; i += 1) {
      const p = positions[i];
      assert.equal(
        overlapsAny(p.x, p.y, 240, 185, dense, undefined, heights, 0),
        false,
        `spawned sibling ${i} must not overlap any existing card`
      );
      for (let j = i + 1; j < positions.length; j += 1) {
        const q = positions[j];
        const overlapsPair =
          p.x < q.x + 240 && p.x + 240 > q.x && p.y < q.y + 185 && p.y + 185 > q.y;
        assert.equal(overlapsPair, false, `spawned siblings ${i} and ${j} must not overlap each other`);
      }
    }

    const [fx, fy] = findFreeSpot(0, 0, 250, 185, dense, undefined, heights);
    assert.equal(overlapsAny(fx, fy, 250, 185, dense, undefined, heights, 0), false);
  });
});
