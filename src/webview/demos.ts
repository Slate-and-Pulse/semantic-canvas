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
    title: 'Q3 Product Roadmap & 2D Matrix',
    badge: '8 Priorities · 2D Grid',
    description:
      '8 product and launch priorities stacked in two clean columns with concrete checklists, priority colors, dependency links, and a 1-click Effort × Impact 2D Matrix view.',
    trySteps: [
      'Click the “Effort × Impact” Saved View tab to project all 8 stacked items onto a 2D priority matrix',
      'Zoom into Detail tier to inspect multi-line Markdown checklists on each priority card',
      'Flip the Lenses on “Speed Up Mobile Checkout” or “Simplify First-Time Setup”',
      'Switch to Arrange Mode to re-score on Certainty × Risk or export a brief via Synthesize',
    ],
  },
  {
    id: 'architecture',
    title: 'Launching an AI Support Assistant',
    badge: 'Product & System Design',
    description:
      'A high-level decision map balancing AI answer quality, customer trust, and cost risk — complete with an unfolded Stress-Test tray, a Human Handoff bridge, 6 Lenses, and a 1D spectrum view.',
    trySteps: [
      'Zoom smoothly between high-level Abstract titles, one-sentence Summaries, and full Detail notes',
      'Press Tab on “Answer Only from Approved Help Docs” to flip through 4 Lenses (Reviewer, Practitioner, Systems, 9yo)',
      'Drag the Stress-Test failure tray on the right by its header or click Make group / Fold',
      'Click the “Quick Guardrail ↔ Long-Term” Saved View tab to view each decision along a 1D timeline',
    ],
  },
  {
    id: 'campaign',
    title: 'New Product Launch Plan',
    badge: 'Marketing & Launch',
    description:
      'A 3-tier launch map connecting core story and target audience through a Try-Before-You-Buy playground into launch channels, buyer trust FAQs, 5 Lenses, and a Reach × Confidence grid.',
    trySteps: [
      'Flip the 3 Lenses on “Core Story: One Clear Before & After” (Outside Reader, Contrarian, Curious 9-Year-Old)',
      'Check the 2 Lenses on “Security & Privacy One-Pager” to sharpen answers for business buyers',
      'Switch to the “Reach × Confidence” Saved View tab to rank launch bets without disturbing the funnel map',
      'Click Synthesize → Executive Brief to generate a stakeholder-ready launch memo in Markdown',
    ],
  },
];

export function buildDemoCanvas(scenarioId: DemoScenarioId, canvasId?: string): CanvasDocument {
  if (scenarioId === 'architecture') {
    return buildAiAssistantDemo(canvasId);
  }
  if (scenarioId === 'campaign') {
    return buildLaunchPlanDemo(canvasId);
  }
  return buildRoadmapDemo(canvasId);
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
 * Demo 1: Q3 Product Roadmap & 2D Matrix
 * Visual silhouette: 8 wide cards (520px) stacked vertically in 2 clean priority columns,
 * paired with a 1-click "Effort × Impact" 2D Quadrant Saved View.
 */
function buildRoadmapDemo(canvasId?: string): CanvasDocument {
  const gMustHavesId = generateId('g');
  const gGrowthId = generateId('g');

  // Column 1: Launch Must-Haves (4 wide cards stacked vertically)
  const t1 = createCard({
    id: generateId('c'),
    x: 40,
    y: 40,
    width: 520,
    groupId: gMustHavesId,
    title: 'Speed Up Mobile Checkout',
    summary:
      'Shoppers on mid-range Android phones wait nearly 3 seconds on the payment screen, causing a 14% drop-off.',
    status: 'ready',
    attributes: { accent: 'rose', role: 'Must-Have' },
    parts: [
      createPart(
        'Mobile checkout abandonment jumped **14% on Android** after our last update, mostly on older and mid-range phones.\n\n- Measure real tap-to-response delays on everyday Android phones\n- Load address lookup and tax previews only when the shopper reaches that step\n- Delay non-essential tracking scripts until the payment form is ready\n- **Launch bar:** Under `0.6 seconds` response time across 500 real test checkouts'
      ),
    ],
    lenses: [
      {
        id: generateId('ln'),
        presetId: 'seasoned-practitioner',
        label: 'Seasoned Practitioner',
        prompt:
          'Test this idea against reality: identify operational friction, hidden constraints, edge cases, resource bottlenecks, and the most likely ways it breaks in actual execution.',
        title: 'Check the Payment Widget Delay First',
        summary:
          'Optimizing our own page will not save 2 seconds if the external payment form itself is what freezes the screen.',
        body: 'Before rebuilding the checkout screen, record a real-phone timing breakdown showing how much of the 2.8-second freeze comes from our own code versus the embedded card-payment box. If the payment provider loads slowly, warming that connection earlier saves days of engineering effort.',
        keyPoints: [
          'Separate our own page delay from the third-party payment widget',
          'Roll out to 10% of Android shoppers first and watch completed-order rate',
        ],
      },
      {
        id: generateId('ln'),
        presetId: 'strict-editor',
        label: 'Strict Editor',
        prompt:
          'Strip away hedging, filler, ambiguity, and repetition down to the sharpest core claim.',
        title: 'Cut Android Checkout Wait Under 0.6s',
        summary:
          'Release blocker: mobile checkout stalls nearly 3 seconds and loses 14% of buyers; ship only once wait time drops under 0.6s.',
        body: 'Single pass/fail bar: payment form responds in under 0.6 seconds on mid-range Android phones with zero drop in successful card approvals across 500 live checkouts.',
        keyPoints: [
          'Naming real test phones prevents desktop-only sign-off',
          'One clear speed target ends debate during launch review',
        ],
      },
    ],
  });

  const t2 = createCard({
    id: generateId('c'),
    x: 40,
    y: 290,
    width: 520,
    groupId: gMustHavesId,
    title: 'Prevent Duplicate Billing Charges',
    summary:
      'Traffic spikes caused payment updates to retry and leave some customer plans out of sync.',
    status: 'ready',
    attributes: { accent: 'rose', role: 'Must-Have' },
    parts: [
      createPart(
        'Plan upgrades failed silently during our last partner promotion when burst traffic overwhelmed our billing updates.\n\n- Run a **5× peak traffic test** against the subscription upgrade flow\n- Track a unique receipt ID on every billing event so repeats are ignored safely\n- Alert the on-call team in Slack immediately if any payment notice fails after retries'
      ),
    ],
  });

  const t3 = createCard({
    id: generateId('c'),
    x: 40,
    y: 520,
    width: 520,
    groupId: gMustHavesId,
    title: 'Upgrade Account Session Security',
    summary:
      'Old 30-day login sessions stay active on other devices even after a user or admin resets a password.',
    status: 'ready',
    attributes: { accent: 'amber', role: 'Security' },
    parts: [
      createPart(
        'Business customers expect signing out or changing a password to lock every open browser tab right away.\n\n- Switch from 30-day static logins to short-lived sessions that refresh quietly\n- Verify instant sign-out across laptops, phones, and open tabs\n- Keep a one-click rollback switch in the release checklist in case legacy accounts hit friction'
      ),
    ],
  });

  const t4 = createCard({
    id: generateId('c'),
    x: 40,
    y: 750,
    width: 520,
    groupId: gMustHavesId,
    title: 'Automate Nightly Recovery Drills',
    summary:
      'Backups run every day, but we have not tested a full restore since adding the new billing history tables.',
    status: 'ready',
    attributes: { accent: 'amber', role: 'Reliability' },
    parts: [
      createPart(
        'Unverified backups are only assumptions until you actually restore them under pressure.\n\n- Schedule an automated nightly restore into a separate test environment\n- Check that customer records and billing history match cleanly after restore\n- Alert the team automatically if full recovery ever takes longer than `15 minutes`'
      ),
    ],
  });

  // Column 2: Growth & Adoption (4 wide cards stacked vertically)
  const t5 = createCard({
    id: generateId('c'),
    x: 680,
    y: 40,
    width: 520,
    groupId: gGrowthId,
    title: 'Simplify First-Time Setup',
    summary:
      'Replace the blank starting screen with a 3-step guided setup so new users reach their first win in under 2 minutes.',
    status: 'ready',
    attributes: { accent: 'teal', role: 'Quick Win' },
    parts: [
      createPart(
        'User sessions show **48% of new signups** leave an empty workspace before creating anything useful.\n\n- Offer 3 one-click starter templates right on the welcome screen\n- Walk newcomers through importing one real note and exporting a clean summary\n- Hide the checklist automatically as soon as they finish their first export'
      ),
    ],
    lenses: [
      {
        id: generateId('ln'),
        presetId: 'future-historian',
        label: 'Future Historian',
        prompt:
          'Evaluate this idea from 5 to 10 years in the future. Separate durable structural substance that will still matter from short-term noise.',
        title: 'First-Minute Clarity Multiplies Every Future Campaign',
        summary:
          'Confusing onboarding quietly taxes every future marketing dollar; making the first 2 minutes click pays off permanently.',
        body: 'Launch posts fade within a week, whereas doubling first-day completion permanently raises the return on organic search, word-of-mouth shares, and partner promotions for years to come.',
        keyPoints: [
          'Highest compounding payoff item on the entire Q3 roadmap',
          'Prioritize ahead of cosmetic visual tweaks',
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
    title: 'Record 20-Second Product Clips',
    summary:
      'Capture three short, clear clips showing real workflow wins for release notes and launch posts.',
    status: 'ready',
    attributes: { accent: 'teal', role: 'Quick Win' },
    parts: [
      createPart(
        'Busy readers scan visuals before reading release notes. Prepare three focused clips under 20 seconds each:\n\n- Clip 1: Turning a messy bullet list into a 2D priority matrix\n- Clip 2: Zooming smoothly from high-level overview down to full notes\n- Clip 3: Exporting a polished executive summary with one click'
      ),
    ],
  });

  const t7 = createCard({
    id: generateId('c'),
    x: 680,
    y: 520,
    width: 520,
    groupId: gGrowthId,
    title: 'Add One-Click Team Invites',
    summary:
      'Let project owners invite teammates via a shareable link with Viewer or Editor access instead of manual admin setup.',
    status: 'ready',
    attributes: { accent: 'blue', role: 'Expansion' },
    parts: [
      createPart(
        'Early customer teams want a fast way to bring product owners and stakeholders in to review plans without granting billing controls.\n\n- Add a copyable invite link that expires automatically after 7 days\n- Let owners pick **Editor** or **Read-Only Reviewer** right in the invite box\n- Track invite acceptance weekly to measure organic team spread'
      ),
    ],
  });

  const t8 = createCard({
    id: generateId('c'),
    x: 680,
    y: 750,
    width: 520,
    groupId: gGrowthId,
    title: 'Improve Light & Dark Readability',
    summary:
      'Check text contrast, card borders, and keyboard highlights across Light, Warm Editorial, and Dark themes.',
    status: 'ready',
    attributes: { accent: 'blue', role: 'Polish' },
    parts: [
      createPart(
        'Make sure every card badge, menu border, and keyboard focus outline stays crisp and comfortable to read in bright offices and dim rooms alike.\n\n- Deepen tag colors on light paper backgrounds so labels never wash out\n- Verify clean high-contrast outlines for keyboard-only navigation'
      ),
    ],
  });

  const groups: Group[] = [
    {
      id: gMustHavesId,
      label: 'Launch Must-Haves',
      kind: 'theme',
      overview: 'Speed, billing accuracy, security, and recovery work required before opening public signups.',
      cardIds: [t1.id, t2.id, t3.id, t4.id],
      source: null,
    },
    {
      id: gGrowthId,
      label: 'Growth & Adoption',
      kind: 'theme',
      overview: 'High-leverage first-time setup wins, short visual clips, and team sharing polish.',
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
      label: 'protects first-visit conversion',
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
      label: 'unlocks safe team sharing',
    },
  ];

  const cards = [t1, t2, t3, t4, t5, t6, t7, t8];
  const defaultView = buildDefaultViewFromCards(cards, 'Roadmap List');
  const quadrantView = buildQuadrantSavedView(
    'view-demo-effort-impact',
    'Effort × Impact',
    cards,
    { xLow: 'Low Effort', xHigh: 'High Effort', yLow: 'Low Impact', yHigh: 'High Impact' },
    [
      { cardId: t5.id, x: 0.22, y: 0.92 }, // Quick Win: huge impact, low effort
      { cardId: t6.id, x: 0.18, y: 0.74 }, // Quick Win
      { cardId: t2.id, x: 0.36, y: 0.86 }, // Critical billing reliability
      { cardId: t1.id, x: 0.72, y: 0.95 }, // Major mobile checkout blocker
      { cardId: t3.id, x: 0.84, y: 0.72 }, // High effort security upgrade
      { cardId: t7.id, x: 0.62, y: 0.58 }, // Medium-high effort growth bet
      { cardId: t4.id, x: 0.52, y: 0.44 }, // Operational reliability
      { cardId: t8.id, x: 0.28, y: 0.32 }, // Low effort polish
    ]
  );

  return {
    schemaVersion: SCHEMA_VERSION,
    canvasId: canvasId || generateId('cv'),
    goal: 'Prioritize 8 Q3 roadmap items so we clear checkout and billing blockers first, then ship the highest-leverage adoption wins.',
    cards,
    groups,
    edges,
    views: [defaultView, quadrantView],
    activeViewId: DEFAULT_VIEW_ID,
    history: [],
  };
}

/**
 * Demo 2: Launching an AI Support Assistant (Product & System Design)
 * Visual silhouette: Asymmetric multi-tier decision flow with rich multi-paragraph prose,
 * an unfolded Stress-Test sibling tray on the right, a central Human Handoff bridge, 6 Lenses,
 * and a 1D Semantic Axis Saved View ("Quick Guardrail ↔ Long-Term").
 */
function buildAiAssistantDemo(canvasId?: string): CanvasDocument {
  const gCoreId = generateId('g');
  const gSafetyId = generateId('g');

  // Top-left group: Core Design & Accuracy (2 wide deep-prose cards side by side)
  const a1 = createCard({
    id: generateId('c'),
    x: 40,
    y: 40,
    width: 480,
    groupId: gCoreId,
    title: 'Answer Only from Approved Help Docs',
    summary:
      'Ground every AI reply strictly in our live Help Center with clickable citations so the assistant never invents policies.',
    status: 'ready',
    attributes: { accent: 'teal', role: 'Core Design' },
    parts: [
      createPart(
        'Letting a general AI model answer customer questions from memory creates an immediate **trust hazard**: it will politely invent refund windows, plan limits, or product features that do not exist.\n\nInstead, restrict the assistant to retrieve passages only from our **published Help Center and pricing pages**, and attach a clickable source link beneath every claim so customers and support agents can verify answers in one click.\n\n- Target median reply speed under `2 seconds` from question to first sentence\n- Refresh the search index within `10 minutes` whenever a help article is edited\n- Track citation click-through and "Solved my issue" feedback per article'
      ),
    ],
    lenses: [
      {
        id: generateId('ln'),
        presetId: 'skeptical-reviewer',
        label: 'Skeptical Reviewer',
        prompt:
          'Adopt the analytical habit of a skeptical domain expert reviewing a claim. Flag weak evidence, unstated assumptions, logical leaps, and the strongest objection.',
        title: 'Outdated Help Articles Still Produce Wrong Answers',
        summary:
          'Citing our Help Center stops pure hallucination, but every stale or contradictory policy article now gets broadcast at scale.',
        body: 'Support teams often know informally that a pricing rule changed last month even when the public article has not been updated yet. Before launching the assistant, audit the top 50 support articles for outdated numbers and assign clear article owners.',
        keyPoints: [
          'AI amplifies existing documentation gaps immediately',
          'Audit top 50 help articles before turning the assistant on for all customers',
        ],
      },
      {
        id: generateId('ln'),
        presetId: 'seasoned-practitioner',
        label: 'Seasoned Practitioner',
        prompt:
          'Test this idea against reality: identify operational friction, hidden constraints, edge cases, and resource bottlenecks.',
        title: 'Keep Sync Fast or Agents Lose Trust on Day One',
        summary:
          'If a support lead fixes a wrong policy doc and the bot keeps repeating the old answer for 24 hours, the team will shut it off.',
        body: 'Overnight batch refreshes fail during fast-moving promotions or service incidents. Wire a simple "Update AI Index" trigger whenever an article is published so corrections go live within minutes, not tomorrow morning.',
        keyPoints: [
          'Trigger index refresh automatically on article publish',
          'Give support leads a one-click way to pin temporary outage notices',
        ],
      },
      {
        id: generateId('ln'),
        presetId: 'systems-thinker',
        label: 'Systems Thinker',
        prompt:
          'Zoom out to trace dependencies, feedback loops, incentives, and unintended second-order effects 6 to 12 months downstream.',
        title: 'Documentation Quality Becomes Support Quality',
        summary:
          'Within six months, every unanswered AI question becomes a live roadmap of what is confusing in the product or docs.',
        body: 'Instead of treating the assistant as a ticket-deflection wall, feed its weekly "could not answer confidently" log directly to Product and Documentation leads. Fixing the top 5 recurring confusions permanently reduces both AI load and human tickets.',
        keyPoints: [
          'Turn unanswered assistant queries into a weekly product-clarity report',
          'Reward support teams for improving root docs, not just closing chats',
        ],
      },
      {
        id: generateId('ln'),
        presetId: 'curious-9yo',
        label: 'Curious 9-Year-Old',
        prompt:
          'Adopt the analytical habit of a relentlessly curious 9-year-old asking "why does that have to be true?" repeatedly.',
        title: 'Do Customers Want Chat, or Just Better Search?',
        summary:
          'If 70% of questions are "Where is my invoice?", an instant search bar with direct buttons beats a back-and-forth chat.',
        body: 'A chat window adds typing friction and waiting time when someone just wants a billing link or password reset. Test whether smart search suggestions with direct action buttons solve the top 10 questions faster — and reserve the AI chat for multi-step troubleshooting.',
        keyPoints: [
          'Measure whether direct quick-links outperform chat for simple requests',
          'Use AI where combining multiple rules actually saves the customer time',
        ],
      },
    ],
  });

  const a2 = createCard({
    id: generateId('c'),
    x: 580,
    y: 40,
    width: 440,
    groupId: gCoreId,
    title: 'Confidence Bar & Strict Refusal Rule',
    summary:
      'When confidence is low — especially on refunds, cancellations, or billing disputes — refuse to guess and escalate cleanly.',
    status: 'ready',
    attributes: { accent: 'blue', role: 'Safety Rule' },
    parts: [
      createPart(
        'A confident wrong answer damages customer loyalty far more than saying "Let me connect you with a specialist."\n\nRequire a **high confidence match** before generating a direct answer. For high-stakes topics (billing disputes, account deletion, security reports, or legal questions), skip automated advice and route directly to a human specialist with the relevant help links attached.'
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
    title: 'Wrong Refund Promise Goes Viral',
    summary:
      'If a customer coaxes the assistant into promising an unauthorized refund, the company still wears the public backlash.',
    status: 'ready',
    attributes: { accent: 'rose', role: 'Failure Mode' },
    unfoldMeta: { parentCardId: a1.id, mode: 'stress_test' },
    parts: [
      createPart(
        'Users routinely test support bots with clever prompts trying to extract free credits or discounts. Keep all refunds, plan changes, and exceptions strictly behind human approval — never let the assistant commit to financial terms.'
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
    title: 'Outage Traffic Multiplies AI Costs',
    summary:
      'During a service outage, support volume can jump 10× in an hour and burn the monthly AI budget answering the same question.',
    status: 'ready',
    attributes: { accent: 'amber', role: 'Cost Risk' },
    unfoldMeta: { parentCardId: a1.id, mode: 'stress_test' },
    parts: [
      createPart(
        'Add a cached "Active Incident Banner" switch at the top of the widget and a daily AI spend cap so a major outage serves an instant free status update instead of thousands of redundant AI calls.'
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
    title: 'Seamless Human Handoff with Context',
    summary:
      'Pass a crisp 3-bullet summary, customer tier, and steps already tried straight into the human agent queue on escalation.',
    status: 'ready',
    attributes: { accent: 'purple', role: 'Bridge' },
    parts: [
      createPart(
        'The #1 reason people hate support bots is getting transferred to a human and having to **repeat their entire story from scratch**.\n\nModel every escalation as a clean handoff:\n\n`Customer Question -> Tried Steps -> 3-Bullet Agent Brief`\n\nWhen the assistant escalates, the support agent opens the ticket with the customer plan, order ID, and exact failed step already summarized — cutting human resolution time in half.'
      ),
    ],
    lenses: [
      {
        id: generateId('ln'),
        presetId: 'thoughtful-contrarian',
        label: 'Thoughtful Contrarian',
        prompt:
          'Step outside the framing and build the strongest, most charitable case for the opposite conclusion.',
        title: 'Let VIP & Frustrated Customers Skip the Bot',
        summary:
          'Making top-tier accounts or visibly angry users pass through an AI filter first risks losing renewals over a $0.05 chat.',
        body: 'Even a great handoff still feels like an obstacle when a customer is already frustrated or paying for priority support. Offer an immediate "Talk to a person" button for enterprise accounts and anyone who clicks "Not helpful" once.',
        keyPoints: [
          'Never trap paying priority customers inside an automated loop',
          'Keep a visible human-escape hatch after a single unhelpful reply',
        ],
      },
      {
        id: generateId('ln'),
        presetId: 'patient-teacher',
        label: 'Patient Teacher',
        prompt:
          'Translate dense or abstract notes into an intuitive mental model or concrete example.',
        title: 'Think of It Like a Hospital Triage Nurse',
        summary:
          'The assistant gathers clear symptoms and handles routine care, then hands a neat chart straight to the doctor.',
        body: 'A great support assistant works like a triage desk: simple questions get answered on the spot, and complex cases arrive at the human specialist with the background, account details, and tried steps already written neatly at the top of the chart.',
        keyPoints: [
          'Patients never have to repeat their history twice',
          'Specialists spend time solving, not re-asking basic questions',
        ],
      },
    ],
  });

  // Bottom-right Group: Safety, Privacy & Fallback (2 cards)
  const a3 = createCard({
    id: generateId('c'),
    x: 580,
    y: 540,
    width: 440,
    groupId: gSafetyId,
    title: 'Customer Privacy & Data Boundaries',
    summary:
      'Mask sensitive account details before calling AI models and verify zero-training guarantees for business customers.',
    status: 'ready',
    attributes: { accent: 'rose', role: 'Trust Risk' },
    parts: [
      createPart(
        'Customers routinely paste credit card digits, phone numbers, or private account links directly into support chat.\n\nAutomatically strip payment numbers and passwords before any text leaves our server, confirm **zero model-training retention** with our AI provider, and let enterprise admins opt out of AI support in workspace settings.'
      ),
    ],
  });

  const a4 = createCard({
    id: generateId('c'),
    x: 1080,
    y: 540,
    width: 400,
    groupId: gSafetyId,
    title: 'Instant Fallback to Guided Search',
    summary:
      'If the AI provider slows past 3 seconds or goes down, switch quietly to fast Help Center search and direct ticket submission.',
    status: 'ready',
    attributes: { accent: 'amber', role: 'Mitigation' },
    parts: [
      createPart(
        'External AI outages should never break customer support. If response latency passes `3 seconds` or error rates spike above 5%, fail over automatically to instant keyword search plus our standard contact form until service recovers.'
      ),
    ],
  });

  aBridge.bridgeMeta = {
    fromCardId: a1.id,
    toCardId: a3.id,
    relation: 'protects customer trust',
  };

  const groups: Group[] = [
    {
      id: gCoreId,
      label: 'Core Design & Accuracy',
      kind: 'theme',
      overview: 'Grounding replies strictly in live Help Center articles with clear refusal rules.',
      cardIds: [a1.id, a2.id],
      source: null,
    },
    {
      id: gSafetyId,
      label: 'Privacy, Cost & Fallback',
      kind: 'theme',
      overview: 'Protecting sensitive customer data and keeping support online during AI slowdowns.',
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
      label: 'passes summary & links',
    },
    {
      id: generateId('e'),
      from: aBridge.id,
      to: a3.id,
      kind: 'bridge',
      style: 'dashed',
      label: 'keeps data redacted',
    },
    {
      id: generateId('e'),
      from: a2.id,
      to: a4.id,
      kind: 'manual',
      style: 'solid',
      label: 'routes safely on timeout',
    },
  ];

  const cards = [a1, a2, aStress1, aStress2, aBridge, a3, a4];
  const defaultView = buildDefaultViewFromCards(cards, 'Decision Map');
  const spectrumView = buildAxisSavedView(
    'view-demo-tactical-structural',
    'Quick Guardrail ↔ Long-Term',
    cards,
    'Quick Guardrail (Ship Week 1)',
    'Long-Term Architecture Bet',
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
    goal: 'Launch an AI customer support assistant that resolves 40% of routine questions accurately without risking wrong policy promises, privacy leaks, or runaway costs.',
    cards,
    groups,
    edges,
    views: [defaultView, spectrumView],
    activeViewId: DEFAULT_VIEW_ID,
    history: [],
  };
}

/**
 * Demo 3: New Product Launch Plan (Marketing & Product)
 * Visual silhouette: 3-tier top-down Launch Funnel (Top: Story & Audience -> Middle: Try-Before-You-Buy Bridge ->
 * Bottom: 2 side-by-side execution groups covering Launch Channels & Buyer Trust / Goals),
 * with 5 Lenses and a "Reach × Confidence" 2D Quadrant Saved View.
 */
function buildLaunchPlanDemo(canvasId?: string): CanvasDocument {
  const gStoryId = generateId('g');
  const gChannelsId = generateId('g');
  const gTrustId = generateId('g');

  // Top Tier: Core Story & Audience (2 wide cards spanning the top of the funnel)
  const m1 = createCard({
    id: generateId('c'),
    x: 240,
    y: 40,
    width: 520,
    groupId: gStoryId,
    title: 'Core Story: One Clear Before & After',
    summary:
      'Skip generic AI buzzwords and lead with one concrete shift: turning scattered meeting notes into a 5-minute leadership brief.',
    status: 'ready',
    attributes: { accent: 'teal', role: 'Core Story' },
    parts: [
      createPart(
        'Buyers tune out vague "next-generation AI workspace" headlines. Anchor our homepage, launch video, and partner pitch on one **clear before-and-after shift**:\n\n- **Before:** 12-page docs nobody reads plus messy sticky notes disconnected from real decisions\n- **After:** One shared visual plan where leadership sees the big picture at a glance and zooms in whenever someone asks for the fine print'
      ),
    ],
    lenses: [
      {
        id: generateId('ln'),
        presetId: 'outside-reader',
        label: 'Outside Reader',
        prompt:
          'Read as an intelligent person from another discipline. Flag insider jargon, missing context, and steps that only make sense if the reader already agrees.',
        title: 'Show One Familiar Deliverable in 5 Seconds',
        summary:
          'A busy product lead or director does not wake up wanting a new canvas — they want to finish Friday’s roadmap review in 15 minutes.',
        body: 'Replace abstract capability claims above the fold with one recognizable outcome: "Paste a messy 30-item quarterly plan, see what matters most on an Effort × Impact grid, and export a 1-page summary in 60 seconds."',
        keyPoints: [
          'Lead with a familiar artifact (quarterly plan, launch brief, decision map)',
          'Let visitors try a live sample before asking for an email or signup',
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
          'If finished plans cannot drop cleanly into Slack, email, or team docs, visual polish alone will not drive week-2 habit.',
        body: 'Many clever planning apps get bookmarked on launch day and forgotten by Friday because companies run on docs and meetings. Make sharing and clean export — not just the visual editor — co-star during launch week.',
        keyPoints: [
          'Highlight 1-click executive summary & interactive link sharing in the hero',
          'Track repeat exports in week 2 instead of launch-day pageviews',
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
          'People only switch away from linear docs when a decision has too many moving parts to hold in their head at once.',
        body: 'Focus every launch example on high-stakes, multi-factor decisions — quarterly planning, product launches, trade-off reviews — rather than simple daily meeting notes where plain bullet lists already win.',
        keyPoints: [
          'Target messy multi-factor decisions, not basic note-taking',
          'Show a real trade-off getting untangled on screen in seconds',
        ],
      },
    ],
  });

  const m2 = createCard({
    id: generateId('c'),
    x: 820,
    y: 40,
    width: 460,
    groupId: gStoryId,
    title: 'Who Feels the Pain Most',
    summary:
      'Focus first on product leads, engineering managers, and strategy owners pulling messy inputs together before weekly reviews.',
    status: 'ready',
    attributes: { accent: 'blue', role: 'Audience' },
    parts: [
      createPart(
        'Our strongest early advocates hit the exact same wall every week: turning 30 customer calls, chat debates, and rough specs into one clear story before leadership meets.\n\n- **Decision window:** Judges a new tool in under `3 minutes`\n- **Natural spread:** Shares a finished plan with 5–15 teammates immediately'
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
    title: 'Try-Before-You-Buy Playground',
    summary:
      'An instant no-signup sample on the homepage plus shareable interactive briefs turn every finished board into organic word of mouth.',
    status: 'ready',
    attributes: { accent: 'purple', role: 'Growth Loop' },
    parts: [
      createPart(
        'Replace "Book a Sales Demo" forms with an instant interactive sample right on the homepage so visitors can zoom, switch priority grids, and test perspectives in 5 seconds.\n\nEvery shared read-only brief includes a subtle **“Try this template”** link so executives and teammates discover the app naturally.'
      ),
    ],
  });

  // Bottom-Left Group: Launch Channels (2 cards)
  const m3 = createCard({
    id: generateId('c'),
    x: 40,
    y: 620,
    width: 360,
    groupId: gChannelsId,
    title: 'Community & Partner Launch Wave',
    summary:
      'Sequence a problem-first launch story with early customer walkthroughs and three trusted industry newsletters.',
    status: 'ready',
    attributes: { accent: 'teal', role: 'Channel' },
    parts: [
      createPart(
        '- **Day 1:** Publish a crisp problem-first launch post linking straight to the live no-signup playground\n- **Day 3:** Share real workflow templates with product, design, and engineering communities\n- **Day 5:** Follow up with 3 trusted newsletters read by team leads and founders'
      ),
    ],
  });

  const m4 = createCard({
    id: generateId('c'),
    x: 440,
    y: 620,
    width: 360,
    groupId: gChannelsId,
    title: '20-Second Silent Demo Clips',
    summary:
      'Ship short, crisp clips designed for silent autoplay on LinkedIn and X showing real before-and-after payoff.',
    status: 'ready',
    attributes: { accent: 'teal', role: 'Content' },
    parts: [
      createPart(
        'Social feeds reward instant visual payoff with sound off:\n\n- **0–4s:** Paste a chaotic 15-bullet project list onto the board\n- **4–12s:** Switch to an Effort × Impact priority grid and test a critical perspective\n- **12–18s:** Zoom into details and export a clean one-page summary'
      ),
    ],
  });

  // Bottom-Right Group: Buyer Trust & Success Goals (2 cards)
  const m5 = createCard({
    id: generateId('c'),
    x: 900,
    y: 620,
    width: 380,
    groupId: gTrustId,
    title: 'Security & Privacy One-Pager',
    summary:
      'Pre-empt IT and budget pushback with a clear 3-bullet privacy summary champions can paste straight into approval requests.',
    status: 'ready',
    attributes: { accent: 'amber', role: 'Buyer Trust' },
    parts: [
      createPart(
        'Internal champions often get stalled by IT review when a new tool requires cloud sync or sends company notes through an unknown middleman server.\n\nLead our FAQ and homepage with **files saved locally**, **zero tracking**, and **direct connection to your company’s approved AI provider**.'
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
          'Your notes never touch our servers: files stay local, tracking is zero, and AI requests go straight to your approved provider.',
        body: 'Give buyers a copy-paste 3-bullet privacy summary they can drop straight into an IT review form: (1) portable local files, (2) zero tracking or cloud storage required, (3) works with your existing approved AI account.',
        keyPoints: [
          'A copy-paste IT summary removes days of approval drag',
          'Put privacy guarantees right up front instead of hiding them in the footer',
        ],
      },
      {
        id: generateId('ln'),
        presetId: 'outside-reader',
        label: 'Outside Reader',
        prompt:
          'Read as an intelligent person from another discipline. Flag insider jargon and missing context.',
        title: 'Explain Privacy Without Technical Acronyms',
        summary:
          'Product and marketing leaders do not care about technical acronyms — tell them plainly where their files and AI keys live.',
        body: 'Phrases like "zero-proxy client-side key architecture" lose non-technical buyers immediately. Say simply: "Your files stay on your computer, and your AI key stays private in your browser."',
        keyPoints: [
          'Use plain everyday language on landing pages and buyer guides',
          'Keep deeper technical specifications neatly separated in a dedicated security page',
        ],
      },
    ],
  });

  const m6 = createCard({
    id: generateId('c'),
    x: 1320,
    y: 620,
    width: 360,
    groupId: gTrustId,
    title: 'Week-2 Usage & Retention Goals',
    summary:
      'Measure real team value through completed summaries and repeat weekly use instead of raw launch-day signups.',
    status: 'ready',
    attributes: { accent: 'blue', role: 'Goals' },
    parts: [
      createPart(
        'Agree on clear launch success targets before Day 1:\n\n- **Playground engagement:** Over `40%` of homepage visitors zoom or switch views\n- **First real output:** Over `25%` of new users export a summary or priority grid\n- **Repeat habit:** Track how many teams come back for a second planning session in week 2'
      ),
    ],
  });

  mBridge.bridgeMeta = {
    fromCardId: m1.id,
    toCardId: m3.id,
    relation: 'turns interest into live trial',
  };

  const groups: Group[] = [
    {
      id: gStoryId,
      label: 'Core Story & Audience',
      kind: 'theme',
      overview: 'The clear before-and-after value story and the exact weekly review moments of early buyers.',
      cardIds: [m1.id, m2.id],
      source: null,
    },
    {
      id: gChannelsId,
      label: 'Launch Channels',
      kind: 'theme',
      overview: 'Community launch sequencing, trusted newsletters, and 20-second silent visual clips.',
      cardIds: [m3.id, m4.id],
      source: null,
    },
    {
      id: gTrustId,
      label: 'Buyer Trust & Goals',
      kind: 'theme',
      overview: 'Removing IT privacy friction early and tracking genuine week-2 repeat usage.',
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
      label: 'proves the promise live',
    },
    {
      id: generateId('e'),
      from: mBridge.id,
      to: m3.id,
      kind: 'bridge',
      style: 'dashed',
      label: 'anchors launch post link',
    },
    {
      id: generateId('e'),
      from: mBridge.id,
      to: m4.id,
      kind: 'manual',
      style: 'solid',
      label: 'drives short demo clips',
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
      label: 'lifts team adoption',
    },
  ];

  const cards = [m1, m2, mBridge, m3, m4, m5, m6];
  const defaultView = buildDefaultViewFromCards(cards, 'Launch Funnel');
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
    goal: 'Plan a 4-week product launch that turns individual early adopters into team-wide adoption through hands-on proof instead of paid ads.',
    cards,
    groups,
    edges,
    views: [defaultView, betView],
    activeViewId: DEFAULT_VIEW_ID,
    history: [],
  };
}
