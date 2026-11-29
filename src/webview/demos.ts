import {
  CanvasDocument,
  Edge,
  Group,
  SCHEMA_VERSION,
  createCard,
  createPart,
  generateId,
} from '../shared/schema';

export type DemoScenarioId = 'concept' | 'tasks';

export interface DemoScenarioMeta {
  id: DemoScenarioId;
  title: string;
  badge: string;
  description: string;
  trySteps: string[];
}

export const DEMO_SCENARIOS: DemoScenarioMeta[] = [
  {
    id: 'concept',
    title: 'Work Through a Conceptual Problem',
    badge: 'Strategy & Ideas',
    description:
      'Explore a hybrid-work dilemma with pre-grouped arguments, a bridging concept, and built-in Lenses ready to flip.',
    trySteps: [
      'Zoom out and in to move between Abstract titles, Summaries, and full editable prose',
      'Flip the Lenses carousel on “Async Protects Deep Work” or click Stress-Test',
      'Drag two cards onto each other to Synthesize, Compare, Resolve, or Group',
      'Try Organize → Contradiction scan or press / for Semantic Spotlight',
    ],
  },
  {
    id: 'tasks',
    title: 'Organize & Prioritize a Task Backlog',
    badge: 'Tasks & Planning',
    description:
      'A Q3 product launch task list pre-tagged by risk—ready to regroup, rewrite, plot on a 2D Quadrant, and export to a Markdown brief.',
    trySteps: [
      'Switch to Arrange → 2D Quadrant (Effort × Impact) to map priorities visually',
      'Drag group labels to move clusters, or Shift+Drag cards to group or apply a Lens',
      'Double-click any card title or zoom in to rewrite task notes inline',
      'Click Export → Synthesize to Markdown to generate a clean launch plan',
    ],
  },
];

export function buildDemoCanvas(scenarioId: DemoScenarioId, canvasId?: string): CanvasDocument {
  if (scenarioId === 'tasks') {
    return buildTasksDemo(canvasId);
  }
  return buildConceptDemo(canvasId);
}

function buildConceptDemo(canvasId?: string): CanvasDocument {
  const gFocusId = generateId('g');
  const gCohesionId = generateId('g');

  const c1 = createCard({
    id: generateId('c'),
    x: 40,
    y: 40,
    width: 360,
    groupId: gFocusId,
    title: 'Async Protects Deep Work',
    summary:
      'Written asynchronous defaults eliminate fragmented calendars and let engineers stay in uninterrupted flow.',
    status: 'ready',
    attributes: { accent: 'teal', role: 'Advantage' },
    parts: [
      createPart(
        'Replacing status meetings with written async updates gives makers multi-hour blocks of uninterrupted focus. Decisions also leave a searchable paper trail for anyone joining later.'
      ),
    ],
    lenses: [
      {
        id: generateId('ln'),
        presetId: 'curious-9yo',
        label: 'Curious 9-Year-Old',
        prompt:
          'Adopt the analytical habit of a relentlessly curious 9-year-old asking "why does that have to be true?" repeatedly.',
        title: 'Cognitive Switching Cost',
        summary:
          'Deep technical work fails under fragmentation because rebuilding mental context takes far longer than the interruption itself.',
        body: 'The underlying driver is not dislike of coworkers—it is the asymmetric cost of context switching. A 10-minute tap on the shoulder routinely destroys 45 minutes of working memory.',
        keyPoints: [
          'Context restoration dominates calendar cost',
          'Written threads let focus and collaboration coexist',
        ],
      },
      {
        id: generateId('ln'),
        presetId: 'thoughtful-contrarian',
        label: 'Thoughtful Contrarian',
        prompt:
          'Step outside the framing and build the strongest, most charitable case for the opposite conclusion.',
        title: 'Async Slows Ambiguous Decisions',
        summary:
          'When problem boundaries are unclear, slow written ping-pong multiplies misunderstanding instead of saving time.',
        body: 'Async excels at execution of clear tasks, but poorly scoped problems often spiral into 40-comment threads that a 15-minute whiteboard conversation would have resolved cleanly.',
        keyPoints: [
          'High-ambiguity topics stall in text threads',
          'Delayed feedback compounds misaligned work',
        ],
      },
    ],
  });

  const c2 = createCard({
    id: generateId('c'),
    x: 40,
    y: 460,
    width: 360,
    groupId: gFocusId,
    title: 'Global Talent & Autonomy',
    summary:
      'Location flexibility widens the hiring pool and improves retention by trusting outcomes over seat time.',
    status: 'ready',
    attributes: { accent: 'blue', role: 'Evidence' },
    parts: [
      createPart(
        'Teams that measure delivered outcomes instead of desk presence can hire specialists across regions and retain senior contributors whose life constraints shift over time.'
      ),
    ],
  });

  const cBridge = createCard({
    id: generateId('c'),
    kind: 'bridge',
    x: 500,
    y: 220,
    width: 360,
    groupId: null,
    title: 'Intentional Sync Rituals',
    summary:
      'Scheduled high-bandwidth moments bridge async focus and spontaneous alignment without defaulting to constant presence.',
    status: 'ready',
    attributes: { accent: 'purple', role: 'Bridge' },
    parts: [
      createPart(
        'Rather than treating remote and in-office as binary opposites, teams can pair protected async execution days with intentional high-bandwidth rituals—quarterly offsites, live design critiques, and structured pairing for onboarding.'
      ),
    ],
  });

  const c3 = createCard({
    id: generateId('c'),
    x: 960,
    y: 40,
    width: 360,
    groupId: gCohesionId,
    title: 'Junior Onboarding Friction',
    summary:
      'New hires struggle to absorb unwritten context when quick shoulder-tap questions require scheduling a call.',
    status: 'ready',
    attributes: { accent: 'amber', role: 'Tension' },
    parts: [
      createPart(
        'Early-career teammates often hesitate to book formal video calls for small questions, causing silent blockers and slower ramp-up compared to sitting near experienced mentors.'
      ),
    ],
  });

  const c4 = createCard({
    id: generateId('c'),
    x: 960,
    y: 460,
    width: 360,
    groupId: gCohesionId,
    title: 'Tacit Cross-Team Context',
    summary:
      'Informal hallway conversations surface overlapping initiatives early before duplicate architectures ship.',
    status: 'ready',
    attributes: { accent: 'amber', role: 'Risk' },
    parts: [
      createPart(
        'Purely siloed channels optimize within-team efficiency while weakening weak ties between adjacent teams. Strategic alignment often emerges from serendipitous cross-pollination.'
      ),
    ],
  });

  cBridge.bridgeMeta = {
    fromCardId: c1.id,
    toCardId: c3.id,
    relation: 'reconciling mechanism',
  };

  const groups: Group[] = [
    {
      id: gFocusId,
      label: 'Deep Work & Autonomy',
      kind: 'theme',
      overview: 'Why distributed async workflows unlock deep focus and broader talent.',
      cardIds: [c1.id, c2.id],
      source: null,
    },
    {
      id: gCohesionId,
      label: 'Cohesion & Mentorship',
      kind: 'theme',
      overview: 'Where distributed teams feel friction around onboarding and cross-team trust.',
      cardIds: [c3.id, c4.id],
      source: null,
    },
  ];

  const edges: Edge[] = [
    {
      id: generateId('e'),
      from: c1.id,
      to: cBridge.id,
      kind: 'bridge',
      style: 'dashed',
      label: 'reconciling mechanism',
    },
    {
      id: generateId('e'),
      from: cBridge.id,
      to: c3.id,
      kind: 'bridge',
      style: 'dashed',
      label: 'reconciling mechanism',
    },
  ];

  return {
    schemaVersion: SCHEMA_VERSION,
    canvasId: canvasId || generateId('cv'),
    goal: 'Design a practical hybrid-work policy that protects deep focus without sacrificing junior onboarding or cross-team alignment.',
    cards: [c1, c2, cBridge, c3, c4],
    groups,
    edges,
    history: [],
  };
}

function buildTasksDemo(canvasId?: string): CanvasDocument {
  const gBlockersId = generateId('g');
  const gGrowthId = generateId('g');

  const t1 = createCard({
    id: generateId('c'),
    x: 40,
    y: 40,
    width: 360,
    groupId: gBlockersId,
    title: 'Fix Mobile Checkout Lag',
    summary:
      'Payment screen stalls ~2.8s on mid-range Android devices due to synchronous bundle hydration.',
    status: 'ready',
    attributes: { accent: 'rose', role: 'High Risk' },
    parts: [
      createPart(
        'Checkout drop-off jumped 14% on Android after the last release. Profile the payment form bundle, lazy-load address autocomplete, and verify sub-600ms interaction latency before launch.'
      ),
    ],
  });

  const t2 = createCard({
    id: generateId('c'),
    x: 440,
    y: 40,
    width: 360,
    groupId: gBlockersId,
    title: 'Audit API Rate Limits',
    summary:
      'Verify webhook burst ceilings and retry backoff so launch traffic spikes cannot trip billing sync.',
    status: 'ready',
    attributes: { accent: 'rose', role: 'Blocker' },
    parts: [
      createPart(
        'Run a 5x traffic load test against the billing webhook endpoint, confirm idempotency keys are enforced, and add exponential jitter to avoid thundering herds on launch day.'
      ),
    ],
  });

  const t3 = createCard({
    id: generateId('c'),
    x: 40,
    y: 400,
    width: 360,
    groupId: gBlockersId,
    title: 'Migrate Auth Refresh Tokens',
    summary:
      'Rotate legacy session cookies to short-lived tokens with silent refresh before opening public signups.',
    status: 'ready',
    attributes: { accent: 'amber', role: 'Medium Risk' },
    parts: [
      createPart(
        'Complete the dual-read migration window for existing beta accounts, verify logout revocation across tabs, and document rollback steps in the runbook.'
      ),
    ],
  });

  const t4 = createCard({
    id: generateId('c'),
    x: 910,
    y: 40,
    width: 360,
    groupId: gGrowthId,
    title: 'Ship Onboarding Checklist',
    summary:
      'Add a 3-step interactive setup guide so first-time users reach their first success within 2 minutes.',
    status: 'ready',
    attributes: { accent: 'teal', role: 'Quick Win' },
    parts: [
      createPart(
        'Replace the empty dashboard with a dismissible 3-step checklist: import a sample project, invite one teammate, and export a summary report.'
      ),
    ],
  });

  const t5 = createCard({
    id: generateId('c'),
    x: 1310,
    y: 40,
    width: 360,
    groupId: gGrowthId,
    title: 'Write Launch Changelog & Post',
    summary:
      'Draft a crisp customer-facing announcement highlighting concrete workflow wins instead of internal jargon.',
    status: 'ready',
    attributes: { accent: 'teal', role: 'Quick Win' },
    parts: [
      createPart(
        'Capture two short animated walkthrough clips, list top 5 user-requested fixes, and review copy with support so FAQ links are live before publishing.'
      ),
    ],
  });

  const t6 = createCard({
    id: generateId('c'),
    x: 910,
    y: 400,
    width: 360,
    groupId: gGrowthId,
    title: 'Polish Dark-Mode Contrast',
    summary:
      'Tighten secondary badge contrast ratios across cards and modals to meet WCAG AA across all themes.',
    status: 'ready',
    attributes: { accent: 'blue', role: 'Polish' },
    parts: [
      createPart(
        'Audit muted helper text, tooltip borders, and disabled buttons under high-contrast dark and light themes; replace hardcoded opacity values with theme-aware color mixes.'
      ),
    ],
  });

  const groups: Group[] = [
    {
      id: gBlockersId,
      label: 'Launch Blockers',
      kind: 'theme',
      overview: 'Reliability, latency, and security items required before opening public signups.',
      cardIds: [t1.id, t2.id, t3.id],
      source: null,
    },
    {
      id: gGrowthId,
      label: 'Onboarding & Polish',
      kind: 'theme',
      overview: 'High-leverage user activation and launch communication tasks.',
      cardIds: [t4.id, t5.id, t6.id],
      source: null,
    },
  ];

  return {
    schemaVersion: SCHEMA_VERSION,
    canvasId: canvasId || generateId('cv'),
    goal: 'Prioritize Q3 product launch tasks to eliminate launch-day reliability risks first, then ship high-leverage onboarding wins.',
    cards: [t1, t2, t3, t4, t5, t6],
    groups,
    edges: [],
    history: [],
  };
}
