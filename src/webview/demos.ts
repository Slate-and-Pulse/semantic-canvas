import {
  CanvasDocument,
  CanvasView,
  Card,
  DEFAULT_VIEW_ID,
  Edge,
  Group,
  SCHEMA_VERSION,
  SemanticAccent,
  buildDefaultViewFromCards,
  createCard,
  createPart,
  generateId,
} from '../shared/schema';
import { computeAxisLayout, computeQuadrantLayout } from './layout';

export type DemoScenarioId = 'tasks' | 'architecture' | 'campaign';

export interface DemoScenarioMeta {
  id: DemoScenarioId;
  title: string;
  badge: string;
  description: string;
  trySteps: string[];
}

export const DEMO_SCENARIOS: DemoScenarioMeta[] = [
  {
    id: 'tasks',
    title: 'Sprint Backlog & 2D Priority Grid',
    badge: '8 Tasks · 2D Grid',
    description:
      '8 wide task cards stacked in clean vertical backlog columns with detailed acceptance checklists, risk accents, dependency links, and a 1-click Effort × Impact 2D Quadrant view.',
    trySteps: [
      'Click the “Effort × Impact” Saved View tab to project all 8 stacked tasks onto a 2D priority matrix',
      'Zoom into Detail tier to inspect multi-line Markdown acceptance checklists on each wide task card',
      'Flip the Lenses on “Fix Mobile Checkout Lag” or “Ship Interactive Onboarding Guide”',
      'Switch to Arrange Mode to re-score on Certainty × Risk or export a launch plan via Synthesize',
    ],
  },
  {
    id: 'architecture',
    title: 'Distributed System Design & Deep Analysis',
    badge: 'Engineering · Stress-Test',
    description:
      'A multi-tier checkout architecture with long-form RFC prose, an unfolded Stress-Test failure tray, a Saga bridge, 6 engineering Lenses across 2 cards, and a 1D Tactical ↔ Structural axis.',
    trySteps: [
      'Zoom smoothly between Abstract boxes, one-sentence Summaries, and multi-paragraph technical RFC prose',
      'Press Tab on “Transactional Outbox Pattern” to cycle through 4 engineering Lenses (Reviewer, Practitioner, Systems, 9yo)',
      'Drag the Stress-Test sibling tray on the right by its header or click Make group / Fold',
      'Click the “Tactical ↔ Structural” Saved View tab to view the system along a 1D engineering spectrum',
    ],
  },
  {
    id: 'campaign',
    title: 'Product Launch & Marketing Funnel',
    badge: 'Product · GTM Funnel',
    description:
      'A 3-tier funnel map connecting hero messaging and ICP triggers through a Self-Serve Proof Loop into Launch Week channels, security FAQs, 5 marketing Lenses, and a Reach × Confidence grid.',
    trySteps: [
      'Flip the 3 Lenses on “Hero Value Narrative” (Outside Reader, Contrarian, Curious 9-Year-Old) to sharpen positioning',
      'Check the 2 Lenses on “Enterprise Security & Privacy FAQ” to test objection handling for non-technical buyers',
      'Switch to the “Reach × Confidence” Saved View tab to rank campaign bets visually without disturbing the funnel map',
      'Click Synthesize → Executive Brief to generate a stakeholder-ready GTM memo in Markdown',
    ],
  },
];

export function buildDemoCanvas(scenarioId: DemoScenarioId, canvasId?: string): CanvasDocument {
  if (scenarioId === 'architecture') {
    return buildArchitectureDemo(canvasId);
  }
  if (scenarioId === 'campaign') {
    return buildCampaignDemo(canvasId);
  }
  return buildTasksDemo(canvasId);
}

function buildQuadrantSavedView(
  id: string,
  name: string,
  cards: Card[],
  labels: { xLow: string; xHigh: string; yLow: string; yHigh: string },
  scores: { cardId: string; x: number; y: number }[]
): CanvasView {
  const { positions, quadrant } = computeQuadrantLayout(scores, labels, cards);
  const posRecord: Record<string, { x: number; y: number }> = {};
  const accents: Record<string, SemanticAccent> = {};
  for (const c of cards) {
    const p = positions.get(c.id);
    posRecord[c.id] = p ? { x: Math.round(p.x), y: Math.round(p.y) } : { x: c.x, y: c.y };
    if (c.attributes?.accent) {
      accents[c.id] = c.attributes.accent;
    }
  }
  return {
    id,
    name,
    kind: 'quadrant',
    positions: posRecord,
    quadrant,
    ...(Object.keys(accents).length > 0 ? { accents } : {}),
  };
}

function buildAxisSavedView(
  id: string,
  name: string,
  cards: Card[],
  low: string,
  high: string,
  scores: { cardId: string; value: number }[]
): CanvasView {
  const { positions, axis } = computeAxisLayout(scores, low, high, cards);
  const posRecord: Record<string, { x: number; y: number }> = {};
  const accents: Record<string, SemanticAccent> = {};
  for (const c of cards) {
    const p = positions.get(c.id);
    posRecord[c.id] = p ? { x: Math.round(p.x), y: Math.round(p.y) } : { x: c.x, y: c.y };
    if (c.attributes?.accent) {
      accents[c.id] = c.attributes.accent;
    }
  }
  return {
    id,
    name,
    kind: 'axis',
    positions: posRecord,
    axis,
    ...(Object.keys(accents).length > 0 ? { accents } : {}),
  };
}

/**
 * Demo 1: Sprint Backlog & 2D Priority Grid
 * Visual silhouette: 8 wide cards (520px) stacked vertically one under another in 2 clean backlog columns,
 * paired with a 1-click "Effort × Impact" 2D Quadrant Saved View.
 */
function buildTasksDemo(canvasId?: string): CanvasDocument {
  const gBlockersId = generateId('g');
  const gGrowthId = generateId('g');

  // Column 1: Release Blockers (4 wide cards stacked vertically)
  const t1 = createCard({
    id: generateId('c'),
    x: 40,
    y: 40,
    width: 520,
    groupId: gBlockersId,
    title: 'Fix Mobile Checkout Lag',
    summary:
      'Payment screen stalls ~2.8s on mid-range Android devices due to synchronous bundle hydration.',
    status: 'ready',
    attributes: { accent: 'rose', role: 'P0 Blocker' },
    parts: [
      createPart(
        'Checkout drop-off jumped **14% on Android** after the last release, concentrated on Moto G and Galaxy A-series devices.\n\n- Capture field `INP` and long-task flamegraphs on mid-tier hardware\n- Lazy-load address autocomplete and tax preview off the critical path\n- Defer non-essential analytics scripts until after card element mount\n- **Exit bar:** p95 interaction latency `< 600ms` across 500 canary sessions'
      ),
    ],
    lenses: [
      {
        id: generateId('ln'),
        presetId: 'seasoned-practitioner',
        label: 'Seasoned Practitioner',
        prompt:
          'Test this idea against reality: identify operational friction, hidden constraints, edge cases, resource bottlenecks, and the most likely ways it breaks in actual execution.',
        title: 'Measure Third-Party Payment Iframe First',
        summary:
          'Splitting app chunks alone will not recover 2 seconds if the payment provider iframe blocks the main thread.',
        body: 'Before rewriting checkout hydration, capture a real-device Android trace showing how much of the 2.8s stall comes from our bundle versus the embedded PSP card frame. If the PSP frame dominates, preconnecting and mounting it earlier saves days of churn.',
        keyPoints: [
          'Separate first-party hydration cost from PSP iframe initialization',
          'Roll out behind a 10% Android canary with automated conversion guardrails',
        ],
      },
      {
        id: generateId('ln'),
        presetId: 'strict-editor',
        label: 'Strict Editor',
        prompt:
          'Strip away hedging, filler, ambiguity, and repetition down to the sharpest core claim.',
        title: 'Cut Android Checkout INP Under 600ms',
        summary:
          'Release blocker: Android checkout stalls 2.8s and drops 14% of buyers; ship only once p95 < 600ms.',
        body: 'Single pass/fail definition: p95 interaction latency under 600ms on mid-tier Android with zero regression in payment authorization rate across 500 live sessions.',
        keyPoints: [
          'Explicit hardware baseline prevents desktop-only sign-off',
          'Single measurable latency threshold eliminates debate during release review',
        ],
      },
    ],
  });

  const t2 = createCard({
    id: generateId('c'),
    x: 40,
    y: 290,
    width: 520,
    groupId: gBlockersId,
    title: 'Audit Billing Webhook Rate Limits',
    summary:
      'Verify burst ceilings, idempotency keys, and retry backoff so launch spikes cannot desync subscriptions.',
    status: 'ready',
    attributes: { accent: 'rose', role: 'P0 Blocker' },
    parts: [
      createPart(
        'Billing upgrades failed silently during our last partner promo when webhook retries hit the API gateway burst limit.\n\n- Replay a **5x peak load test** against `/webhooks/billing`\n- Enforce `Idempotency-Key` deduplication on every subscription state transition\n- Add exponential backoff with jitter and dead-letter alerting to Slack'
      ),
    ],
  });

  const t3 = createCard({
    id: generateId('c'),
    x: 40,
    y: 520,
    width: 520,
    groupId: gBlockersId,
    title: 'Migrate Auth Refresh Tokens',
    summary:
      'Rotate legacy long-lived session cookies to short-lived tokens with silent refresh before public signups.',
    status: 'ready',
    attributes: { accent: 'amber', role: 'P1 Security' },
    parts: [
      createPart(
        'Legacy 30-day cookies cannot be revoked cleanly across tabs when enterprise admins reset sessions.\n\n- Complete dual-read migration window for existing beta accounts\n- Verify immediate cross-tab logout revocation and clock-skew tolerance\n- Document one-click rollback flag in the launch runbook'
      ),
    ],
  });

  const t4 = createCard({
    id: generateId('c'),
    x: 40,
    y: 750,
    width: 520,
    groupId: gBlockersId,
    title: 'Automate Zero-Downtime DB Backups',
    summary:
      'Run automated nightly restore drills into staging so recovery time stays verified under 15 minutes.',
    status: 'ready',
    attributes: { accent: 'amber', role: 'P1 Reliability' },
    parts: [
      createPart(
        'Point-in-time snapshots are enabled, but we have not tested a full restore since adding the new billing ledger tables.\n\n- Script nightly restore into an isolated staging database\n- Verify row-count parity and schema migrations automatically\n- Alert on-call if restore duration exceeds `15 min`'
      ),
    ],
  });

  // Column 2: Activation & Growth (4 wide cards stacked vertically)
  const t5 = createCard({
    id: generateId('c'),
    x: 680,
    y: 40,
    width: 520,
    groupId: gGrowthId,
    title: 'Ship Interactive Onboarding Guide',
    summary:
      'Replace the blank workspace with a 3-step guided setup so new users hit their first win within 2 minutes.',
    status: 'ready',
    attributes: { accent: 'teal', role: 'Quick Win' },
    parts: [
      createPart(
        'Session recordings show **48% of new signups** bounce on the empty workspace before creating their first artifact.\n\n- Offer 3 one-click starter templates right on the empty screen\n- Guide users through importing one real file and exporting a clean summary\n- Dismiss permanently once the first export succeeds'
      ),
    ],
    lenses: [
      {
        id: generateId('ln'),
        presetId: 'future-historian',
        label: 'Future Historian',
        prompt:
          'Evaluate this idea from 5 to 10 years in the future. Separate durable structural substance that will still matter from short-term noise.',
        title: 'First-Minute Clarity Compounds Every Acquisition Channel',
        summary:
          'Activation friction silently taxes every future marketing dollar; fixing time-to-first-value pays dividends permanently.',
        body: 'Launch campaigns fade in a week, whereas doubling day-1 activation permanently raises the conversion ceiling of organic search, referrals, and product-led shares for years.',
        keyPoints: [
          'Highest compounding ROI item in the entire Q3 backlog',
          'Prioritize ahead of cosmetic UI polish',
        ],
      },
    ],
  });

  const t6 = createCard({
    id: generateId('c'),
    x: 680,
    y: 290,
    width: 520,
    groupId: gGrowthId,
    title: 'Record 20-Second Launch Walkthroughs',
    summary:
      'Capture crisp customer-facing clips highlighting concrete workflow wins for the changelog and launch post.',
    status: 'ready',
    attributes: { accent: 'teal', role: 'Quick Win' },
    parts: [
      createPart(
        'Users scan visuals before reading release notes. Prepare three focused clips under 20 seconds each:\n\n- Clip 1: Turning a raw Markdown checklist into a 2D priority matrix\n- Clip 2: Zooming smoothly from high-level overview to editable prose\n- Clip 3: Exporting a clean executive brief with zero copy-paste'
      ),
    ],
  });

  const t7 = createCard({
    id: generateId('c'),
    x: 680,
    y: 520,
    width: 520,
    groupId: gGrowthId,
    title: 'Add Team Invite & Role Defaults',
    summary:
      'Let workspace owners invite teammates via email link with Viewer/Editor defaults instead of manual admin setup.',
    status: 'ready',
    attributes: { accent: 'blue', role: 'Expansion' },
    parts: [
      createPart(
        'Early design-partner teams asked for a fast way to bring PMs and stakeholders in to review plans without granting billing permissions.\n\n- Add copyable invite link with 7-day expiry\n- Default invitees to `Editor` or `Read-Only Reviewer`\n- Track team-invite acceptance rate in weekly activation digest'
      ),
    ],
  });

  const t8 = createCard({
    id: generateId('c'),
    x: 680,
    y: 750,
    width: 520,
    groupId: gGrowthId,
    title: 'Polish Light & High-Contrast Themes',
    summary:
      'Audit badge contrast, border visibility, and focus rings across Paper Light, Warm Editorial, and Dark modes.',
    status: 'ready',
    attributes: { accent: 'blue', role: 'Polish' },
    parts: [
      createPart(
        'Ensure every card chip, popover border, and keyboard focus indicator passes **WCAG AA (4.5:1 text / 3:1 UI)** across both dark and daylight themes.\n\n- Tighten semantic accent saturation on light backgrounds\n- Verify Forced Colors Mode outlines on Windows'
      ),
    ],
  });

  const groups: Group[] = [
    {
      id: gBlockersId,
      label: 'Release Blockers',
      kind: 'theme',
      overview: 'Reliability, latency, and security tasks required before opening public signups.',
      cardIds: [t1.id, t2.id, t3.id, t4.id],
      source: null,
    },
    {
      id: gGrowthId,
      label: 'Activation & Growth',
      kind: 'theme',
      overview: 'High-leverage onboarding wins, launch assets, and team expansion polish.',
      cardIds: [t5.id, t6.id, t7.id, t8.id],
      source: null,
    },
  ];

  const edges: Edge[] = [
    {
      id: generateId('e'),
      from: t1.id,
      to: t5.id,
      kind: 'manual',
      style: 'solid',
      label: 'protects first-session conversion',
    },
    {
      id: generateId('e'),
      from: t2.id,
      to: t6.id,
      kind: 'manual',
      style: 'solid',
      label: 'must clear before launch post',
    },
    {
      id: generateId('e'),
      from: t3.id,
      to: t7.id,
      kind: 'manual',
      style: 'solid',
      label: 'unlocks safe team sessions',
    },
  ];

  const cards = [t1, t2, t3, t4, t5, t6, t7, t8];
  const defaultView = buildDefaultViewFromCards(cards, 'Backlog List');
  const quadrantView = buildQuadrantSavedView(
    'view-demo-effort-impact',
    'Effort × Impact',
    cards,
    { xLow: 'Low Effort', xHigh: 'High Effort', yLow: 'Low Impact', yHigh: 'High Impact' },
    [
      { cardId: t5.id, x: 0.22, y: 0.92 }, // Quick Win: huge impact, low effort
      { cardId: t6.id, x: 0.18, y: 0.74 }, // Quick Win
      { cardId: t2.id, x: 0.36, y: 0.86 }, // Critical reliability audit
      { cardId: t1.id, x: 0.72, y: 0.95 }, // Major P0 blocker
      { cardId: t3.id, x: 0.84, y: 0.72 }, // High effort security migration
      { cardId: t7.id, x: 0.62, y: 0.58 }, // Medium-high effort growth bet
      { cardId: t4.id, x: 0.52, y: 0.44 }, // Operational hygiene
      { cardId: t8.id, x: 0.28, y: 0.32 }, // Low effort polish
    ]
  );

  return {
    schemaVersion: SCHEMA_VERSION,
    canvasId: canvasId || generateId('cv'),
    goal: 'Prioritize 8 Q3 release tasks to eliminate launch-day reliability blockers first, then ship high-leverage activation wins.',
    cards,
    groups,
    edges,
    views: [defaultView, quadrantView],
    activeViewId: DEFAULT_VIEW_ID,
    history: [],
  };
}

/**
 * Demo 2: Distributed System Design & Deep Thinking (Engineering)
 * Visual silhouette: Asymmetric multi-tier engineering flow with long technical RFC prose,
 * an unfolded Stress-Test sibling tray on the right, a central Saga bridge, 6 engineering Lenses,
 * and a 1D Semantic Axis Saved View ("Tactical Fix ↔ Structural Bet").
 */
function buildArchitectureDemo(canvasId?: string): CanvasDocument {
  const gWriteId = generateId('g');
  const gFailureId = generateId('g');

  // Top-left group: Core Write Path (2 wide deep-prose cards side by side)
  const a1 = createCard({
    id: generateId('c'),
    x: 40,
    y: 40,
    width: 480,
    groupId: gWriteId,
    title: 'Transactional Outbox Pattern',
    summary:
      'Commit order state and domain events in one local SQL transaction so payment and inventory never drift.',
    status: 'ready',
    attributes: { accent: 'teal', role: 'Core RFC' },
    parts: [
      createPart(
        'Writing directly to Postgres and then publishing to Kafka creates a classic **dual-write failure window**: if the process crashes or the broker times out after `COMMIT`, inventory is never reserved and downstream billing diverges permanently.\n\nInstead, append every domain event to an `outbox_events` table inside the **same local ACID transaction** as the order row. A dedicated Debezium CDC relay tails the Postgres WAL and publishes committed rows to Kafka with at-least-once delivery.\n\n- Keeps checkout write-path p95 under `45ms` in the primary region\n- Guarantees zero lost events even during broker restarts\n- Shifts deduplication responsibility explicitly onto downstream consumers'
      ),
    ],
    lenses: [
      {
        id: generateId('ln'),
        presetId: 'skeptical-reviewer',
        label: 'Skeptical Reviewer',
        prompt:
          'Adopt the analytical habit of a skeptical domain expert reviewing a claim. Flag weak evidence, unstated assumptions, logical leaps, and the strongest objection.',
        title: 'Consumers Still Need Strict Idempotency',
        summary:
          'The outbox eliminates producer dual-writes, but at-least-once relay shifts duplicate-handling risk onto every downstream service.',
        body: 'If the CDC relay restarts after publishing to Kafka but before checkpointing its LSN offset, downstream billing and fulfillment consumers will receive duplicate `OrderPlaced` events. Without deterministic `event_id` deduplication tables audited in CI on every consumer, double-charges can still occur.',
        keyPoints: [
          'Outbox solves producer atomicity, not end-to-end exactly-once',
          'Enforce consumer-side idempotency tables as a mandatory PR check',
        ],
      },
      {
        id: generateId('ln'),
        presetId: 'seasoned-practitioner',
        label: 'Seasoned Practitioner',
        prompt:
          'Test this idea against reality: identify operational friction, hidden constraints, edge cases, and resource bottlenecks.',
        title: 'Outbox Table Bloat & WAL Retention Risk',
        summary:
          'Flash-sale traffic inflates Postgres WAL and dead tuples unless the outbox is time-partitioned and dropped aggressively.',
        body: 'Teams routinely get paged 6 months post-launch when `outbox_events` reaches 50M rows and autovacuum falls behind during peak sales. Partition by day and run instant `DROP TABLE` on expired partitions instead of `DELETE`, and page on replication slot lag before disk fills.',
        keyPoints: [
          'Daily time-partitioned outbox tables avoid vacuum storms',
          'Monitor `pg_replication_slots` lag with hard disk-budget alerts',
        ],
      },
      {
        id: generateId('ln'),
        presetId: 'systems-thinker',
        label: 'Systems Thinker',
        prompt:
          'Zoom out to trace dependencies, feedback loops, incentives, and unintended second-order effects 6 to 12 months downstream.',
        title: 'Internal Table Columns Become Accidental Public APIs',
        summary:
          'Once 5+ downstream services subscribe to outbox rows, every database migration turns into a cross-team contract negotiation.',
        body: 'Streaming raw storage schemas leaks internal coupling across org boundaries. Emit explicit, versioned event envelopes (`v1/OrderPlaced`) with automated schema-registry compatibility gates before onboarding external consumers.',
        keyPoints: [
          'Decouple domain event contracts from internal SQL table columns',
          'Require backwards-compatible schema checks in CI',
        ],
      },
      {
        id: generateId('ln'),
        presetId: 'curious-9yo',
        label: 'Curious 9-Year-Old',
        prompt:
          'Adopt the analytical habit of a relentlessly curious 9-year-old asking "why does that have to be true?" repeatedly.',
        title: 'Do We Even Need Kafka Between Two Services?',
        summary:
          'If only Checkout and Inventory talk to each other today, a Postgres job queue avoids running an entire broker cluster.',
        body: 'Adding Debezium + Kafka introduces three new distributed moving parts to monitor at 3am. Ask honestly whether expected order throughput (< 200 writes/sec) could run on Postgres `SKIP LOCKED` workers for the next 18 months until fan-out actually demands a log broker.',
        keyPoints: [
          'Validate actual write throughput before adopting CDC + Kafka ops overhead',
          'Keep the event envelope clean so migrating from Postgres queue to Kafka later is trivial',
        ],
      },
    ],
  });

  const a2 = createCard({
    id: generateId('c'),
    x: 580,
    y: 40,
    width: 440,
    groupId: gWriteId,
    title: 'Idempotent Payment Ledger',
    summary:
      'Enforce unique `checkout_attempt_id` constraints so mobile retries and failover replays can never double-charge.',
    status: 'ready',
    attributes: { accent: 'blue', role: 'Invariant' },
    parts: [
      createPart(
        'Mobile clients routinely retry `POST /checkout` over flaky cellular links when the response drops after the payment gateway already captured funds.\n\nEvery checkout session generates a client-scoped `idempotency_key` stored in an **append-only payment ledger** with a `UNIQUE(merchant_id, idempotency_key)` constraint. Replayed requests return the persisted authorization state rather than opening a second gateway call.'
      ),
    ],
  });

  // Top-right Unfolded Stress-Test Sibling Tray (attached to a1!)
  const aStress1 = createCard({
    id: generateId('c'),
    kind: 'unfold',
    x: 1120,
    y: 40,
    width: 340,
    groupId: null,
    title: 'CDC Relay Crash Before LSN Checkpoint',
    summary:
      'A relay restart between Kafka ACK and offset save replays the last batch to every consumer.',
    status: 'ready',
    attributes: { accent: 'rose', role: 'Failure Mode' },
    unfoldMeta: { parentCardId: a1.id, mode: 'stress_test' },
    parts: [
      createPart(
        'Because Kafka publish and Debezium LSN checkpointing are not atomic, crashes routinely re-deliver the trailing 10–50 events. Every downstream handler must treat duplicate delivery as a normal steady-state path.'
      ),
    ],
  });

  const aStress2 = createCard({
    id: generateId('c'),
    kind: 'unfold',
    x: 1120,
    y: 270,
    width: 340,
    groupId: null,
    title: 'Replication Slot Lag Fills Primary Disk',
    summary:
      'If the CDC consumer stalls for 6 hours during peak traffic, retained Postgres WAL can exhaust primary storage.',
    status: 'ready',
    attributes: { accent: 'amber', role: 'Scale Limit' },
    unfoldMeta: { parentCardId: a1.id, mode: 'stress_test' },
    parts: [
      createPart(
        'Set `max_slot_wal_keep_size` explicitly and wire a high-urgency alert at 40% WAL quota so a stalled analytics consumer can never take down the primary checkout database.'
      ),
    ],
  });

  // Bottom-left Reconciling Bridge Card (with 2 Lenses!)
  const aBridge = createCard({
    id: generateId('c'),
    kind: 'bridge',
    x: 40,
    y: 420,
    width: 480,
    groupId: null,
    title: 'Saga Compensation State Machine',
    summary:
      'Explicit compensating events reconcile partial failures between payment capture and regional stock reservation.',
    status: 'ready',
    attributes: { accent: 'purple', role: 'Bridge' },
    parts: [
      createPart(
        'Distributed 2PC locks across regions collapse under tail latency. Instead, model checkout as a durable **explicit state machine**:\n\n`ReserveStock -> AuthorizeCard -> ConfirmOrder`\n\nIf regional stock fails after card authorization, the Saga orchestrator emits `ReleaseAuthorization` automatically within 5 seconds and records a clean audit trail for support.'
      ),
    ],
    lenses: [
      {
        id: generateId('ln'),
        presetId: 'thoughtful-contrarian',
        label: 'Thoughtful Contrarian',
        prompt:
          'Step outside the framing and build the strongest, most charitable case for the opposite conclusion.',
        title: 'Reverse the Order: Reserve Before Authorizing',
        summary:
          'Holding a 90-second soft stock lock before touching the card avoids awkward pending bank holds entirely.',
        body: 'Releasing a card authorization still leaves a visible pending charge on a customer’s bank statement for 2–5 business days. Taking a short-lived Redis/SQL stock reservation first eliminates 95% of customer-visible payment reversals.',
        keyPoints: [
          'Soft inventory TTL locks prevent bank-statement friction',
          'Compensation only triggers on rare lock expiry races',
        ],
      },
      {
        id: generateId('ln'),
        presetId: 'patient-teacher',
        label: 'Patient Teacher',
        prompt:
          'Translate dense or abstract notes into an intuitive mental model or concrete example.',
        title: 'Think of It Like Booking a Flight + Hotel',
        summary:
          'Instead of freezing both airlines and hotels at once, you book step-by-step with an automatic free cancellation policy.',
        body: 'A Saga works just like booking travel: reserve the seat, book the room, and if the room sells out, automatically cancel the seat. Every forward step has a named undo step written down ahead of time.',
        keyPoints: [
          'Forward steps pair 1-to-1 with compensating undo actions',
          'No global lock needed across independent services',
        ],
      },
    ],
  });

  // Bottom-right Group: Multi-Region Failure Boundaries (2 cards)
  const a3 = createCard({
    id: generateId('c'),
    x: 580,
    y: 540,
    width: 440,
    groupId: gFailureId,
    title: 'Cross-Region Failover Drift',
    summary:
      'Async read replicas trail the primary by 120–400ms, risking phantom stock reads during sudden region failover.',
    status: 'ready',
    attributes: { accent: 'rose', role: 'Failure Mode' },
    parts: [
      createPart(
        'Promoting an EU read replica during a US-East outage can drop the last ~300ms of unshipped WAL transactions.\n\nFor scarce SKUs, either **shard inventory authority by region** (each region owns its own stock slice) or hold new writes for a 2-second reconciliation grace window upon failover.'
      ),
    ],
  });

  const a4 = createCard({
    id: generateId('c'),
    x: 1080,
    y: 540,
    width: 400,
    groupId: gFailureId,
    title: 'PSP Timeout Circuit Breaker',
    summary:
      'Fail fast and route new authorizations to a secondary processor when upstream p99 exceeds 1.5s for 30s.',
    status: 'ready',
    attributes: { accent: 'amber', role: 'Mitigation' },
    parts: [
      createPart(
        'Unbounded payment gateway retries exhaust API worker pools and cascade into site-wide 503 outages. Trip a per-PSP circuit breaker at `5% timeout rate`, cap retries to 2 with jitter, and fail over new sessions to the backup processor.'
      ),
    ],
  });

  aBridge.bridgeMeta = {
    fromCardId: a1.id,
    toCardId: a3.id,
    relation: 'reconciles partial outage',
  };

  const groups: Group[] = [
    {
      id: gWriteId,
      label: 'Core Write Path & Invariants',
      kind: 'theme',
      overview: 'Local ACID transactions and idempotency keys protecting payment and order state.',
      cardIds: [a1.id, a2.id],
      source: null,
    },
    {
      id: gFailureId,
      label: 'Multi-Region Failure Boundaries',
      kind: 'theme',
      overview: 'Replication lag during region failover and upstream PSP timeout isolation.',
      cardIds: [a3.id, a4.id],
      source: null,
    },
  ];

  const edges: Edge[] = [
    {
      id: generateId('e'),
      from: a1.id,
      to: aStress1.id,
      kind: 'stress_test',
      style: 'dashed',
      label: 'stress-test',
    },
    {
      id: generateId('e'),
      from: a1.id,
      to: aStress2.id,
      kind: 'stress_test',
      style: 'dashed',
      label: 'stress-test',
    },
    {
      id: generateId('e'),
      from: a1.id,
      to: aBridge.id,
      kind: 'bridge',
      style: 'dashed',
      label: 'publishes outbox events',
    },
    {
      id: generateId('e'),
      from: aBridge.id,
      to: a3.id,
      kind: 'bridge',
      style: 'dashed',
      label: 'reconciles failover drift',
    },
    {
      id: generateId('e'),
      from: a2.id,
      to: a4.id,
      kind: 'manual',
      style: 'solid',
      label: 'guards retry replays',
    },
  ];

  const cards = [a1, a2, aStress1, aStress2, aBridge, a3, a4];
  const defaultView = buildDefaultViewFromCards(cards, 'Architecture Map');
  const spectrumView = buildAxisSavedView(
    'view-demo-tactical-structural',
    'Tactical ↔ Structural',
    cards,
    'Tactical Guardrail (Ship Today)',
    'Structural Architecture Bet',
    [
      { cardId: a4.id, value: 0.12 },
      { cardId: aStress2.id, value: 0.24 },
      { cardId: a2.id, value: 0.4 },
      { cardId: aStress1.id, value: 0.56 },
      { cardId: a1.id, value: 0.72 },
      { cardId: aBridge.id, value: 0.85 },
      { cardId: a3.id, value: 0.96 },
    ]
  );

  return {
    schemaVersion: SCHEMA_VERSION,
    canvasId: canvasId || generateId('cv'),
    goal: 'Design a resilient multi-region checkout architecture that keeps p95 latency under 180ms without risking double-charges during region failover.',
    cards,
    groups,
    edges,
    views: [defaultView, spectrumView],
    activeViewId: DEFAULT_VIEW_ID,
    history: [],
  };
}

/**
 * Demo 3: Product Launch & Marketing Campaign Funnel
 * Visual silhouette: 3-tier top-down GTM Funnel (Top: Positioning & ICP -> Middle: Proof Loop Bridge ->
 * Bottom: 2 side-by-side execution groups covering Launch Channels & Enterprise Conversion),
 * with 5 marketing Lenses and a "Reach × Confidence" 2D Quadrant Saved View.
 */
function buildCampaignDemo(canvasId?: string): CanvasDocument {
  const gPositioningId = generateId('g');
  const gChannelsId = generateId('g');
  const gConversionId = generateId('g');

  // Top Tier: Positioning & Narrative (2 wide cards spanning the top of the funnel)
  const m1 = createCard({
    id: generateId('c'),
    x: 240,
    y: 40,
    width: 520,
    groupId: gPositioningId,
    title: 'Hero Value Narrative',
    summary:
      'Lead with “See the whole strategy and the fine print in one zoom” instead of generic AI-canvas buzzwords.',
    status: 'ready',
    attributes: { accent: 'teal', role: 'Core Story' },
    parts: [
      createPart(
        'Buyers are exhausted by vague "AI workspace" slogans. Anchor the landing page hero, README, and launch video on one **visceral before/after shift**:\n\n- **Before:** 12-page docs nobody reads + sticky-note boards disconnected from real prose and version control\n- **After:** One spatial canvas where AI maintains the summary zoom layer, challenges weak assumptions in place, and exports crisp executive briefs'
      ),
    ],
    lenses: [
      {
        id: generateId('ln'),
        presetId: 'outside-reader',
        label: 'Outside Reader',
        prompt:
          'Read as an intelligent person from another discipline. Flag insider jargon, missing context, and steps that only make sense if the reader already agrees.',
        title: 'Show One Concrete Job in 5 Seconds',
        summary:
          'A busy PM or VP does not wake up wanting a "spatial canvas"—they want to prep a quarterly roadmap review in 15 minutes.',
        body: 'Replace abstract capability language with one familiar deliverable right above the fold: "Drop a messy 40-bullet roadmap doc in, inspect an Effort × Impact quadrant, and export a 1-page exec brief in 60 seconds."',
        keyPoints: [
          'Lead with a recognizable artifact (roadmap, RFC, campaign brief)',
          'Let visitors play with a live demo before asking for signup or install',
        ],
      },
      {
        id: generateId('ln'),
        presetId: 'thoughtful-contrarian',
        label: 'Thoughtful Contrarian',
        prompt:
          'Step outside the framing and build the strongest, most charitable case for the opposite conclusion.',
        title: 'Teams Stay for Shareable Outputs, Not Visual Novelty',
        summary:
          'If outputs cannot drop directly into Slack, Notion, or GitHub PRs, visual polish alone will not drive week-2 retention.',
        body: 'Dozens of clever visual thinking tools get bookmarked on launch day and abandoned by Friday because organizations run on docs and tickets. Make export and stakeholder sharing—not just zooming—co-star in launch week.',
        keyPoints: [
          'Feature 1-click Markdown & interactive HTML exports right in the hero',
          'Track week-2 repeat exports rather than vanity launch-day pageviews',
        ],
      },
      {
        id: generateId('ln'),
        presetId: 'curious-9yo',
        label: 'Curious 9-Year-Old',
        prompt:
          'Adopt the analytical habit of a relentlessly curious 9-year-old asking "why does that have to be true?" repeatedly.',
        title: 'Why Would Anyone Leave Google Docs?',
        summary:
          'People only leave linear docs when a decision has too many tangled trade-offs to hold in working memory at once.',
        body: 'Focus every launch story on moments of high cognitive overload—quarterly planning, product launches, architecture debates—rather than daily meeting notes where linear bullet lists already win.',
        keyPoints: [
          'Target multi-factor strategic decisions, not simple note-taking',
          'Show a messy real-world dilemma getting untangled on screen',
        ],
      },
    ],
  });

  const m2 = createCard({
    id: generateId('c'),
    x: 820,
    y: 40,
    width: 460,
    groupId: gPositioningId,
    title: 'ICP & Champion Trigger Moments',
    summary:
      'Focus on technical PMs, staff engineers, and strategy leads synthesizing messy inputs right before leadership reviews.',
    status: 'ready',
    attributes: { accent: 'blue', role: 'Audience' },
    parts: [
      createPart(
        'Our highest-intent champions feel acute pain once a week: turning 30 customer interviews, Slack debates, and half-baked specs into a coherent decision map before an exec review.\n\n- **Discovery window:** Evaluates new tools in `< 3 minutes`\n- **Adoption catalyst:** Shares an exported board with 5–15 teammates immediately'
      ),
    ],
  });

  // Middle Tier: Central Conversion Bridge
  const mBridge = createCard({
    id: generateId('c'),
    kind: 'bridge',
    x: 520,
    y: 340,
    width: 480,
    groupId: null,
    title: 'Self-Serve Interactive Proof Loop',
    summary:
      'A zero-signup browser playground plus shareable interactive exports turn every champion’s board into organic acquisition.',
    status: 'ready',
    attributes: { accent: 'purple', role: 'Growth Loop' },
    parts: [
      createPart(
        'Replace gated sales demos with an instant interactive sandbox on the homepage (`semcanvas.com`) that lets visitors zoom tiers and toggle 2D quadrants in 3 seconds.\n\nEvery exported interactive HTML brief carries an understated **“Made with Semantic Canvas”** link so executives and teammates discover the app naturally.'
      ),
    ],
  });

  // Bottom-Left Group: Launch Week Channels (2 cards)
  const m3 = createCard({
    id: generateId('c'),
    x: 40,
    y: 620,
    width: 360,
    groupId: gChannelsId,
    title: 'Show HN & Community Wave',
    summary:
      'Sequence a problem-first Show HN launch with deep-dive threads in PKM, Cursor, and LocalLLaMA communities.',
    status: 'ready',
    attributes: { accent: 'teal', role: 'Channel' },
    parts: [
      createPart(
        '- **Day 1:** `Show HN` linking straight to the live browser playground + crisp technical write-up\n- **Day 3:** Targeted workflow demos in `r/PKMS`, `r/vscode`, `r/cursor`, and `r/LocalLLaMA`\n- **Day 5:** Follow-up roundup with 3 indie newsletters covering developer & product tools'
      ),
    ],
  });

  const m4 = createCard({
    id: generateId('c'),
    x: 440,
    y: 620,
    width: 360,
    groupId: gChannelsId,
    title: '20-Second Visual Clips (X & LinkedIn)',
    summary:
      'Ship native silent-autoplay clips demonstrating Optical Zoom and Checklist-to-Quadrant in under 20 seconds.',
    status: 'ready',
    attributes: { accent: 'teal', role: 'Content' },
    parts: [
      createPart(
        'Social feeds reward immediate visual payoff without audio:\n\n- **0–4s:** Drop a chaotic 15-bullet Markdown list onto the board\n- **4–12s:** Project onto Effort × Impact 2D Quadrant + flip Skeptical Reviewer lens\n- **12–18s:** Zoom seamlessly into prose and export a polished Markdown brief'
      ),
    ],
  });

  // Bottom-Right Group: Conversion & Objections (2 cards)
  const m5 = createCard({
    id: generateId('c'),
    x: 900,
    y: 620,
    width: 380,
    groupId: gConversionId,
    title: 'Enterprise Security & Privacy FAQ',
    summary:
      'Pre-empt IT and budget pushback with plain local JSON files, zero telemetry, and bring-your-own-model privacy.',
    status: 'ready',
    attributes: { accent: 'amber', role: 'Objection' },
    parts: [
      createPart(
        'Corporate champions get stalled by security review when a tool requires cloud data sync or a proprietary AI proxy.\n\nLead our FAQ and Marketplace listing with **local-first Git-diffable files**, **zero Semantic Canvas servers**, and direct **Copilot / BYOK / local Ollama** support.'
      ),
    ],
    lenses: [
      {
        id: generateId('ln'),
        presetId: 'strict-editor',
        label: 'Strict Editor',
        prompt:
          'Strip away hedging, filler, ambiguity, and repetition down to the sharpest core claim.',
        title: 'Three-Line Security Answer for IT Review',
        summary:
          'Your notes never touch our servers: files stay local, telemetry is zero, and AI calls go straight to your approved provider.',
        body: 'Give champions a copy-paste 3-bullet security blurb they can drop straight into an IT approval ticket: (1) local JSON files in Git, (2) zero telemetry or external sync, (3) uses existing corporate Copilot or local Ollama.',
        keyPoints: [
          'Copy-paste IT approval blurb removes days of procurement drag',
          'Avoid burying privacy guarantees at the bottom of the README',
        ],
      },
      {
        id: generateId('ln'),
        presetId: 'outside-reader',
        label: 'Outside Reader',
        prompt:
          'Read as an intelligent person from another discipline. Flag insider jargon and missing context.',
        title: 'Translate “BYOK” for Non-Technical Buyers',
        summary:
          'Product and marketing leaders do not know what BYOK means—say “Connect your existing Claude, ChatGPT, or Gemini account in one click.”',
        body: 'Acronyms like BYOK and PKCE resonate with engineers but alienate product managers and strategists. Pair technical precision on GitHub with plain-English language on the landing page.',
        keyPoints: [
          'Use plain language ("Use your existing AI account") on marketing pages',
          'Keep technical details (SecretStorage, local JSON) in the security FAQ',
        ],
      },
    ],
  });

  const m6 = createCard({
    id: generateId('c'),
    x: 1320,
    y: 620,
    width: 360,
    groupId: gConversionId,
    title: 'Activation & Week-2 Retention KPIs',
    summary:
      'Measure real workflow adoption via completed exports and multi-session boards instead of raw installs.',
    status: 'ready',
    attributes: { accent: 'blue', role: 'Metrics' },
    parts: [
      createPart(
        'Define clear launch success criteria before Day 1:\n\n- **Playground tryout rate:** `> 40%` of landing-page visitors interact with zoom or views\n- **Install-to-first-export:** `> 25%` synthesize Markdown or save a 2D quadrant\n- **Signal for Pro tier:** Track click-through on interactive HTML & coworking waitlist'
      ),
    ],
  });

  mBridge.bridgeMeta = {
    fromCardId: m1.id,
    toCardId: m3.id,
    relation: 'converts interest to live trial',
  };

  const groups: Group[] = [
    {
      id: gPositioningId,
      label: 'Positioning & ICP',
      kind: 'theme',
      overview: 'The core before/after story and the exact weekly trigger moments of our champions.',
      cardIds: [m1.id, m2.id],
      source: null,
    },
    {
      id: gChannelsId,
      label: 'Launch Week Channels',
      kind: 'theme',
      overview: 'Organic community launches and high-signal 20-second visual demos.',
      cardIds: [m3.id, m4.id],
      source: null,
    },
    {
      id: gConversionId,
      label: 'Conversion & Objections',
      kind: 'theme',
      overview: 'Eliminating enterprise security friction and tracking true week-2 retention.',
      cardIds: [m5.id, m6.id],
      source: null,
    },
  ];

  const edges: Edge[] = [
    {
      id: generateId('e'),
      from: m1.id,
      to: mBridge.id,
      kind: 'bridge',
      style: 'dashed',
      label: 'proves claim live',
    },
    {
      id: generateId('e'),
      from: mBridge.id,
      to: m3.id,
      kind: 'bridge',
      style: 'dashed',
      label: 'anchors Show HN link',
    },
    {
      id: generateId('e'),
      from: mBridge.id,
      to: m4.id,
      kind: 'manual',
      style: 'solid',
      label: 'drives demo clips',
    },
    {
      id: generateId('e'),
      from: m2.id,
      to: m5.id,
      kind: 'manual',
      style: 'solid',
      label: 'unblocks IT approval',
    },
    {
      id: generateId('e'),
      from: m5.id,
      to: m6.id,
      kind: 'manual',
      style: 'solid',
      label: 'lifts team conversion',
    },
  ];

  const cards = [m1, m2, mBridge, m3, m4, m5, m6];
  const defaultView = buildDefaultViewFromCards(cards, 'Campaign Funnel');
  const betView = buildQuadrantSavedView(
    'view-demo-reach-confidence',
    'Reach × Confidence',
    cards,
    { xLow: 'Niche Reach', xHigh: 'Broad Reach', yLow: 'Lower Confidence', yHigh: 'High Confidence' },
    [
      { cardId: mBridge.id, x: 0.86, y: 0.92 },
      { cardId: m1.id, x: 0.76, y: 0.84 },
      { cardId: m3.id, x: 0.9, y: 0.64 },
      { cardId: m4.id, x: 0.72, y: 0.54 },
      { cardId: m2.id, x: 0.3, y: 0.86 },
      { cardId: m5.id, x: 0.44, y: 0.74 },
      { cardId: m6.id, x: 0.24, y: 0.48 },
    ]
  );

  return {
    schemaVersion: SCHEMA_VERSION,
    canvasId: canvasId || generateId('cv'),
    goal: 'Plan a 4-week GTM launch campaign that turns individual champions into team adoption through interactive proof instead of paid ads.',
    cards,
    groups,
    edges,
    views: [defaultView, betView],
    activeViewId: DEFAULT_VIEW_ID,
    history: [],
  };
}
