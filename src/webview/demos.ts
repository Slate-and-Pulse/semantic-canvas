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
    title: 'Opening a Neighborhood Bakery',
    badge: '9 Tasks · 2D Matrix',
    description:
      '9 practical pre-opening tasks organized into two clean columns with interactive checklists, priority colors, dependency links, and a 1-click Effort × Impact 2D Matrix view.',
    trySteps: [
      'Click the “Effort × Impact” Saved View tab to map all 9 tasks onto a clean 2D priority grid',
      'Zoom into Detail tier (or open a card) to check off interactive Markdown checklists',
      'Flip the Lenses on “Finalize Signature Bread & Pastry Menu” or “Set Up Counter POS & Card Payments”',
      'Switch to Arrange Mode to test a new axis or export a 1-page plan via Synthesize',
    ],
  },
  {
    id: 'architecture',
    title: 'Designing an Online Store App',
    badge: 'Software & Product',
    description:
      'A clear blueprint of an online shopping app covering catalog, checkout, payments, accounts, and order tracking — with an unfolded Stress-Test tray, a Bridge card, 6 Lenses, and a 1D scale axis.',
    trySteps: [
      'Zoom smoothly between Abstract module titles, one-sentence Summaries, and full Detail notes',
      'Press Tab on “Product Catalog & Fast Search” to flip through 4 Lenses (Reviewer, Practitioner, Systems, 9yo)',
      'Drag the Stress-Test failure tray on the right by its header or click Make group / Fold',
      'Click the “Quick Launch ↔ Long-Term Scale” Saved View tab to view every module along a 1D timeline',
    ],
  },
  {
    id: 'campaign',
    title: 'Launching a New Beverage in Retail Stores',
    badge: 'Retail Marketing',
    description:
      'A 3-tier retail launch strategy connecting shelf story and target shoppers through weekend in-store tastings into local grocers, cooler placement, pricing margins, 5 Lenses, and a Reach × Confidence grid.',
    trySteps: [
      'Flip the 3 Lenses on “Shelf Story: Crisp, Low-Sugar Citrus Drink” (Outside Reader, Contrarian, Curious 9-Year-Old)',
      'Check the 2 Lenses on “Retail Margin, Slotting Fees & Price Point” to pressure-test store economics',
      'Switch to the “Reach × Confidence” Saved View tab to rank retail bets without changing your strategy map',
      'Click Synthesize → Executive Brief to turn the whole launch map into a clean Markdown brief',
    ],
  },
];

export function buildDemoCanvas(scenarioId: DemoScenarioId, canvasId?: string): CanvasDocument {
  if (scenarioId === 'architecture') {
    return buildOnlineStoreDemo(canvasId);
  }
  if (scenarioId === 'campaign') {
    return buildRetailLaunchDemo(canvasId);
  }
  return buildBakeryTasksDemo(canvasId);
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
 * Demo 1: Opening a Neighborhood Bakery (9-Task Checklist & 2D Priority Matrix)
 * Visual silhouette: 9 wide cards (520px) stacked cleanly in 2 columns (5 + 4),
 * featuring interactive Markdown checklists, priority accents, dependency links, 3 Lenses,
 * and a 1-click "Effort × Impact" 2D Quadrant Saved View.
 */
function buildBakeryTasksDemo(canvasId?: string): CanvasDocument {
  const gPrepId = generateId('g');
  const gLaunchId = generateId('g');

  // Column 1: Before Opening Day (5 cards)
  const t1 = createCard({
    id: generateId('c'),
    x: 40,
    y: 40,
    width: 520,
    groupId: gPrepId,
    title: 'Finalize Signature Bread & Pastry Menu',
    summary:
      'Keep the opening menu focused on 8 daily staples so early morning bakes stay fast, fresh, and repeatable.',
    status: 'ready',
    attributes: { accent: 'rose', role: 'Must-Have' },
    parts: [
      createPart(
        'Starting with 30 different pastries sounds exciting, but small kitchens get overwhelmed before 7 AM and waste expensive ingredients.\n\n- [x] Pick 3 core sourdough & sandwich loaves for daily baking\n- [x] Test 5 high-margin pastries (croissant, cinnamon roll, seasonal tart)\n- [ ] Calculate exact ingredient cost and retail price per item\n- [ ] Write clear allergen cards (gluten, dairy, nuts) for the counter'
      ),
    ],
    lenses: [
      {
        id: generateId('ln'),
        presetId: 'seasoned-practitioner',
        label: 'Seasoned Practitioner',
        prompt:
          'Test this idea against reality: identify operational friction, hidden constraints, edge cases, resource bottlenecks, and the most likely ways it breaks in actual execution.',
        title: 'Match Every Pastry to Your Oven Schedule',
        summary:
          'Two items that need wildly different oven temperatures at 5:30 AM will bottleneck your whole morning bake.',
        body: 'Map every menu item onto a single oven timeline from 4:00 AM to 7:00 AM. Group items that share the same dough base or bake temperature so one small oven rack never delays opening the front door.',
        keyPoints: [
          'Reuse 2–3 base doughs across multiple pastries to cut prep time',
          'Keep one baked-to-order afternoon item so shelves stay fresh after noon',
        ],
      },
      {
        id: generateId('ln'),
        presetId: 'strict-editor',
        label: 'Strict Editor',
        prompt:
          'Strip away hedging, filler, ambiguity, and repetition down to the sharpest core claim. Call out vague statements, missing definitions, or underspecified criteria directly.',
        title: 'Define Your Exact Profit Margin Target',
        summary:
          'Listing "calculate ingredient cost" is not enough — set a hard rule that ingredients stay under 25% of retail price.',
        body: 'Butter and specialty flour prices swing seasonally. Write a clear rule now: every menu item must hold at least a 70% gross margin after packaging, or it becomes a weekend special instead of a daily staple.',
        keyPoints: [
          'Set a concrete food-cost ceiling (e.g. <= 25–28% of shelf price)',
          'Review waste counts every Sunday for the first 4 weeks',
        ],
      },
    ],
  });

  const t2 = createCard({
    id: generateId('c'),
    x: 40,
    y: 410,
    width: 520,
    groupId: gPrepId,
    title: 'Pass Health Inspection & Business Permits',
    summary:
      'Food-safety licensing, fire ventilation checks, and food-handler certificates can delay opening by weeks if started late.',
    status: 'ready',
    attributes: { accent: 'rose', role: 'Must-Have' },
    parts: [
      createPart(
        'City permits and health inspections have fixed wait times you cannot rush during opening week.\n\n- [x] Submit retail food business permit application\n- [ ] Schedule pre-opening kitchen sanitation & grease-trap inspection\n- [ ] Verify hand-washing sink, cold storage thermometers, and allergen binder\n- [ ] Collect food-handler certificates for every staff member'
      ),
    ],
  });

  const t3 = createCard({
    id: generateId('c'),
    x: 40,
    y: 780,
    width: 520,
    groupId: gPrepId,
    title: 'Lease Space & Install Commercial Ovens',
    summary:
      'Verify power and gas lines, dough-prep counter flow, and front-window pastry display before signing off on contractors.',
    status: 'ready',
    attributes: { accent: 'rose', role: 'Must-Have' },
    parts: [
      createPart(
        'Heavy deck ovens, spiral mixers, and proofing cabinets require specific electrical and ventilation hookups.\n\n- [x] Confirm 3-phase power and hood exhaust specs with landlord\n- [ ] Install commercial oven, dough mixer, and walk-in cooler\n- [ ] Run a 48-hour heat & refrigeration test before stocking ingredients\n- [ ] Arrange front counter so customers see fresh loaves from the sidewalk'
      ),
    ],
  });

  const t4 = createCard({
    id: generateId('c'),
    x: 40,
    y: 1150,
    width: 520,
    groupId: gPrepId,
    title: 'Lock In Flour, Butter & Coffee Suppliers',
    summary:
      'Set up wholesale deliveries with one primary local mill plus a backup vendor so a missed truck never empties morning shelves.',
    status: 'ready',
    attributes: { accent: 'amber', role: 'Supply' },
    parts: [
      createPart(
        'Consistent butter fat percentage and flour protein make or break croissants and sourdough.\n\n- [x] Request sample sacks from two regional flour mills\n- [ ] Lock in wholesale pricing and Tuesday/Friday delivery windows\n- [ ] Confirm backup supplier for butter, eggs, milk, and paper bags\n- [ ] Choose one local coffee roaster for espresso and drip service'
      ),
    ],
  });

  const t5 = createCard({
    id: generateId('c'),
    x: 40,
    y: 1520,
    width: 520,
    groupId: gPrepId,
    title: 'Hire & Train Opening Morning Team',
    summary:
      'Pair one experienced head baker with two welcoming counter staff and run two full 5 AM dress-rehearsal mornings.',
    status: 'ready',
    attributes: { accent: 'amber', role: 'Team' },
    parts: [
      createPart(
        'Warm, fast counter service turns first-time visitors into daily regulars who stop by before work.\n\n- [ ] Hire 1 morning baker and 2 front-counter baristas/cashiers\n- [ ] Practice espresso rush and pastry boxing speed in two dry runs\n- [ ] Write a 1-page opening and closing cleaning checklist'
      ),
    ],
  });

  // Column 2: Launch & First Customers (4 cards)
  const t6 = createCard({
    id: generateId('c'),
    x: 680,
    y: 40,
    width: 520,
    groupId: gLaunchId,
    title: 'Set Up Counter POS & Card Payments',
    summary:
      'Fast tap-to-pay checkout, clear price tags, and simple pre-order pickup tickets keep the 8 AM commuter line moving.',
    status: 'ready',
    attributes: { accent: 'teal', role: 'Quick Win' },
    parts: [
      createPart(
        'Long checkout waits make commuters walk past the door tomorrow morning.\n\n- [x] Order countertop tap-to-pay card terminal and receipt printer\n- [ ] Load all 8 menu items, coffee sizes, and tax rates into buttons\n- [ ] Test offline card mode in case shop Wi-Fi drops during rush hour\n- [ ] Add simple punch card or digital 10th-coffee-free loyalty perk'
      ),
    ],
    lenses: [
      {
        id: generateId('ln'),
        presetId: 'future-historian',
        label: 'Future Historian',
        prompt:
          'Evaluate this idea from 5 to 10 years in the future. Separate durable structural substance that will still matter from short-term noise, hype, or temporary constraints.',
        title: 'Sales Data by Hour Becomes Your Secret Baking Guide',
        summary:
          'Six months from now, hourly checkout logs will tell you exactly how many croissants to bake on rainy Tuesdays vs sunny Saturdays.',
        body: 'Choosing a simple POS that exports clean hourly item sales pays off for years: it removes guesswork from morning bake quantities, cuts end-of-day food waste in half, and reveals which seasonal specials deserve a permanent spot.',
        keyPoints: [
          'Track sell-out times per pastry from week one',
          'Use hourly sales patterns to tune weekday vs weekend batch sizes',
        ],
      },
    ],
  });

  const t7 = createCard({
    id: generateId('c'),
    x: 680,
    y: 410,
    width: 520,
    groupId: gLaunchId,
    title: 'Design Storefront Sign & Pastry Boxes',
    summary:
      'A readable sidewalk chalkboard sign and stamped kraft boxes turn every customer walking down the street into word-of-mouth.',
    status: 'ready',
    attributes: { accent: 'teal', role: 'Quick Win' },
    parts: [
      createPart(
        'Most neighborhood bakery customers discover you simply by walking or driving past.\n\n- [x] Order custom rubber stamp for recyclable paper bags and cake boxes\n- [ ] Paint clear window lettering showing opening hours ("Fresh Bread 7 AM")\n- [ ] Place a sturdy sidewalk A-frame board highlighting today’s bake'
      ),
    ],
  });

  const t8 = createCard({
    id: generateId('c'),
    x: 680,
    y: 780,
    width: 520,
    groupId: gLaunchId,
    title: 'Host Friends & Neighbors Soft Opening',
    summary:
      'Run two half-price preview mornings for nearby shops and neighbors to catch kitchen bottlenecks before Grand Opening Day.',
    status: 'ready',
    attributes: { accent: 'blue', role: 'Launch' },
    parts: [
      createPart(
        'A calm soft opening lets your team practice real orders without the pressure of a crowded Saturday launch line.\n\n- [ ] Drop sample pastry boxes at 10 neighboring offices and salons\n- [ ] Invite friends, family, and nearby residents for Saturday 8–11 AM preview\n- [ ] Note which items sell out first and where the counter queue slows down'
      ),
    ],
  });

  const t9 = createCard({
    id: generateId('c'),
    x: 680,
    y: 1150,
    width: 520,
    groupId: gLaunchId,
    title: 'Set Up Google Maps & Opening-Week Offers',
    summary:
      'Claim your Google Maps pin with bright pastry photos, accurate hours, and an opening-week free coffee offer to draw locals in.',
    status: 'ready',
    attributes: { accent: 'blue', role: 'Launch' },
    parts: [
      createPart(
        'When locals search "fresh bakery near me" on Saturday morning, your map listing is your digital storefront.\n\n- [ ] Claim and verify Google Maps & Apple Maps business listings\n- [ ] Upload 8 natural-light photos of fresh loaves, croissants, and storefront\n- [ ] Print 200 neighborhood flyers offering a free drip coffee with any pastry'
      ),
    ],
  });

  const cards = [t1, t2, t3, t4, t5, t6, t7, t8, t9];

  const groups: Group[] = [
    {
      id: gPrepId,
      label: 'Before Opening Day',
      kind: 'theme',
      overview: 'Menu, permits, ovens, suppliers, and morning team readiness.',
      cardIds: [t1.id, t2.id, t3.id, t4.id, t5.id],
      source: null,
    },
    {
      id: gLaunchId,
      label: 'Launch & First Customers',
      kind: 'theme',
      overview: 'Fast checkout, storefront visibility, soft opening, and local discovery.',
      cardIds: [t6.id, t7.id, t8.id, t9.id],
      source: null,
    },
  ];

  const edges: Edge[] = [
    {
      id: generateId('e'),
      from: t1.id,
      to: t4.id,
      kind: 'manual',
      style: 'solid',
      label: 'sets ingredients',
    },
    {
      id: generateId('e'),
      from: t3.id,
      to: t2.id,
      kind: 'manual',
      style: 'solid',
      label: 'inspected by',
    },
    {
      id: generateId('e'),
      from: t5.id,
      to: t8.id,
      kind: 'manual',
      style: 'solid',
      label: 'rehearses at',
    },
    {
      id: generateId('e'),
      from: t7.id,
      to: t9.id,
      kind: 'manual',
      style: 'dashed',
      label: 'boosts walk-ins',
    },
  ];

  const defaultView = buildDefaultViewFromCards(cards, 'Task List');
  const effortImpactView = buildQuadrantSavedView(
    'view-demo-effort-impact',
    'Effort × Impact',
    cards,
    {
      xLow: 'Low Effort',
      xHigh: 'High Effort',
      yLow: 'Low Impact',
      yHigh: 'High Impact',
    },
    [
      { cardId: t6.id, x: 0.14, y: 0.88 }, // Quick Win: POS
      { cardId: t9.id, x: 0.18, y: 0.78 }, // Quick Win: Google Maps
      { cardId: t7.id, x: 0.28, y: 0.82 }, // Quick Win: Sign & Boxes
      { cardId: t1.id, x: 0.42, y: 0.94 }, // High Impact: Signature Menu
      { cardId: t8.id, x: 0.36, y: 0.64 }, // Moderate: Soft Opening
      { cardId: t4.id, x: 0.56, y: 0.76 }, // Moderate-High: Suppliers
      { cardId: t2.id, x: 0.76, y: 0.92 }, // Heavy Must-Have: Permits
      { cardId: t3.id, x: 0.9, y: 0.95 }, // Heavy Must-Have: Lease & Ovens
      { cardId: t5.id, x: 0.72, y: 0.82 }, // Team hiring & training
    ]
  );

  return {
    schemaVersion: SCHEMA_VERSION,
    canvasId: canvasId || generateId('cv'),
    goal: 'Open our neighborhood bakery smoothly on budget, with consistent morning bakes and a warm opening week.',
    cards,
    groups,
    edges,
    views: [defaultView, effortImpactView],
    activeViewId: DEFAULT_VIEW_ID,
    history: [],
  };
}

/**
 * Demo 2: Designing an Online Store App (Software Development — Zero AI, 100% Universal Modules)
 * Visual silhouette: Asymmetric multi-tier module & trade-off map with rich multi-paragraph prose,
 * an unfolded Stress-Test sibling tray on the right, a central Order Tracking bridge, 6 Lenses,
 * and a 1D Semantic Axis Saved View ("Quick Launch ↔ Long-Term Scale").
 */
function buildOnlineStoreDemo(canvasId?: string): CanvasDocument {
  const gStorefrontId = generateId('g');
  const gOrdersId = generateId('g');

  // Top-left group: Customer Storefront (2 wide deep-prose cards side by side)
  const a1 = createCard({
    id: generateId('c'),
    x: 40,
    y: 40,
    width: 480,
    groupId: gStorefrontId,
    title: 'Product Catalog & Fast Search',
    summary:
      'Keep browsing instant with accurate size/price filters and live stock badges so shoppers never click into sold-out items.',
    status: 'ready',
    attributes: { accent: 'teal', role: 'Storefront' },
    parts: [
      createPart(
        'Most shoppers decide within **10 seconds** whether an online store feels trustworthy and easy to use. Slow category pages, blurry images, or filters that show out-of-stock sizes cause immediate bounce.\n\nKeep the catalog module fast and simple: cache product descriptions and photos near users, index key filter attributes (size, color, price, rating), and show honest live stock badges right on the search grid.\n\n- Target page load under `1 second` on standard mobile connections\n- Support typo-tolerant search and clear empty-state suggestions\n- Hide completely sold-out variants by default unless shoppers opt in'
      ),
    ],
    lenses: [
      {
        id: generateId('ln'),
        presetId: 'skeptical-reviewer',
        label: 'Skeptical Reviewer',
        prompt:
          'Adopt the analytical habit of a skeptical domain expert reviewing a claim. Flag weak evidence, unstated assumptions, logical leaps, and the strongest objection.',
        title: 'Cached Pages Can Still Show Stale Prices or Stock',
        summary:
          'Aggressive caching makes browsing fast, but showing a discount that expired an hour ago creates instant checkout frustration.',
        body: 'Separate slow-changing content (photos, sizing charts, descriptions) from fast-changing fields (exact price and live inventory). Cache the heavy page layout aggressively, and refresh stock and price badges dynamically in a lightweight check.',
        keyPoints: [
          'Split static product media from live price & stock lookups',
          'Never let a shopper add a stale promotional price that jumps at checkout',
        ],
      },
      {
        id: generateId('ln'),
        presetId: 'seasoned-practitioner',
        label: 'Seasoned Practitioner',
        prompt:
          'Test this idea against reality: identify operational friction, hidden constraints, edge cases, and resource bottlenecks.',
        title: 'Bad Product Data Breaks Even Great Search',
        summary:
          'If half the catalog labels sizes as "Medium" and the other half uses "M", filters miss half your inventory.',
        body: 'Before tuning search algorithms, give merchandisers strict dropdown templates for categories, colors, and sizes when uploading new items. Clean structured attributes solve 80% of search complaints without complex engineering.',
        keyPoints: [
          'Enforce consistent size/color taxonomy at product upload time',
          'Review the top 20 "zero-results" search terms every week',
        ],
      },
      {
        id: generateId('ln'),
        presetId: 'systems-thinker',
        label: 'Systems Thinker',
        prompt:
          'Zoom out to trace dependencies, feedback loops, incentives, and unintended second-order effects 6 to 12 months downstream.',
        title: 'Catalog Accuracy Directly Cuts Return Rates',
        summary:
          'Clear sizing guides, real fabric photos, and honest customer reviews save far more money in shipping returns than ads generate.',
        body: 'Every missing measurement or misleading studio photo shifts cost downstream to customer support and return shipping. Treating clear product detail pages as a return-prevention system compounds profit as order volume grows.',
        keyPoints: [
          'Measure return rate per product page, not just click-through rate',
          'Surface "runs small / true to size" summaries right beside the Buy button',
        ],
      },
      {
        id: generateId('ln'),
        presetId: 'curious-9yo',
        label: 'Curious 9-Year-Old',
        prompt:
          'Adopt the analytical habit of a relentlessly curious 9-year-old asking "why does that have to be true?" repeatedly.',
        title: 'Do Small Stores Even Need Complex Search?',
        summary:
          'If a store only sells 40 products, clear visual collections and 3 simple filters beat a giant search engine.',
        body: 'Search bars matter enormously once a store passes hundreds of items, but early on, clear visual categories and curated bundles ("Best Sellers", "Under $50") get shoppers to the right item faster with far less code to maintain.',
        keyPoints: [
          'Start with clean categories and simple filters before custom search tuning',
          'Upgrade search complexity only when catalog size actually demands it',
        ],
      },
    ],
  });

  const a2 = createCard({
    id: generateId('c'),
    x: 580,
    y: 40,
    width: 440,
    groupId: gStorefrontId,
    title: 'Shopping Cart & 2-Step Checkout',
    summary:
      'Support guest checkout, transparent shipping totals upfront, and Apple/Google Pay so shoppers finish buying in under 30 seconds.',
    status: 'ready',
    attributes: { accent: 'blue', role: 'Core Flow' },
    parts: [
      createPart(
        'Every forced account-creation screen or surprise shipping fee causes shoppers to abandon a full cart.\n\nKeep checkout to **two calm steps**: shipping address + payment method. Allow guest checkout by default, show exact delivery cost and estimated arrival date before the final button, and auto-fill addresses cleanly on phones.'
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
    title: 'Flash Sale Oversells Last Item',
    summary:
      'When 50 shoppers click Buy on the final item at the same second, naive stock checks confirm orders the warehouse cannot ship.',
    status: 'ready',
    attributes: { accent: 'rose', role: 'Failure Mode' },
    unfoldMeta: { parentCardId: a1.id, mode: 'stress_test' },
    parts: [
      createPart(
        'High-traffic drops expose race conditions immediately. Place a short 10-minute stock hold when checkout starts and deduct inventory atomically when payment succeeds so two buyers never win the exact same last unit.'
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
    title: 'Slow Signal Causes Double Charge',
    summary:
      'If a buyer taps "Pay Now" twice on weak mobile reception, retries can charge their card twice unless each order carries one unique payment key.',
    status: 'ready',
    attributes: { accent: 'amber', role: 'Edge Case' },
    unfoldMeta: { parentCardId: a1.id, mode: 'stress_test' },
    parts: [
      createPart(
        'Disable the Pay button on first tap AND attach one unique order payment key on the server so repeated network retries safely return the original receipt instead of creating a second charge.'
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
    title: 'Order Tracking & Proactive Updates',
    summary:
      'Connect checkout with warehouse fulfillment via clear order status milestones and instant shipping alerts so shoppers stay informed.',
    status: 'ready',
    attributes: { accent: 'purple', role: 'Bridge' },
    parts: [
      createPart(
        'The #1 source of customer support tickets for any online store is simply: **"Where is my order?"**\n\nModel the post-purchase flow as one clear shared status timeline:\n\n`Order Confirmed -> Packed -> Shipped (Live Link) -> Delivered`\n\nWhenever the warehouse scans a label or a carrier reports a delay, notify the customer automatically by email or SMS so support stays focused on real issues.'
      ),
    ],
    lenses: [
      {
        id: generateId('ln'),
        presetId: 'thoughtful-contrarian',
        label: 'Thoughtful Contrarian',
        prompt:
          'Step outside the framing and build the strongest, most charitable case for the opposite conclusion.',
        title: 'Too Many Notifications Feel Like Spam',
        summary:
          'Sending six emails and four text messages for a $25 t-shirt annoys buyers into unsubscribing before their next purchase.',
        body: 'Keep automatic alerts strictly to the three moments customers actually care about: order confirmation, shipped with tracking link, and out-for-delivery (or unexpected delay). Skip noisy "warehouse picked your box" pings.',
        keyPoints: [
          'Limit alerts to 3 high-value milestones plus real delays',
          'Put a clean self-serve return link right on the order status page',
        ],
      },
      {
        id: generateId('ln'),
        presetId: 'patient-teacher',
        label: 'Patient Teacher',
        prompt:
          'Translate dense or abstract notes into an intuitive mental model or concrete example.',
        title: 'Like a Pizza Tracker That Builds Quiet Trust',
        summary:
          'Seeing clear progress from kitchen to doorstep turns anxious waiting into calm confidence.',
        body: 'Shoppers do not mind waiting 3 days for delivery when they know exactly what is happening. One simple status page with an honest arrival window prevents worry and makes customers feel cared for after they have already paid.',
        keyPoints: [
          'Honest delivery dates beat optimistic promises that slip',
          'One clean tracking link works without forcing a password login',
        ],
      },
    ],
  });

  // Bottom-right Group: Orders, Payments & Reliability (2 cards)
  const a3 = createCard({
    id: generateId('c'),
    x: 580,
    y: 540,
    width: 440,
    groupId: gOrdersId,
    title: 'Payments, Taxes & Easy Refunds',
    summary:
      'Delegate card handling to a trusted payment processor, calculate regional sales tax cleanly, and support 1-click partial refunds.',
    status: 'ready',
    attributes: { accent: 'rose', role: 'Billing' },
    parts: [
      createPart(
        'Never store raw credit card numbers in your own database. Embed a hosted payment form (such as Stripe or Adyen), log every refund cleanly against the original order line items, and automate daily payout reconciliation for accounting.'
      ),
    ],
  });

  const a4 = createCard({
    id: generateId('c'),
    x: 1080,
    y: 540,
    width: 400,
    groupId: gOrdersId,
    title: 'Accounts, Receipts & Inventory Sync',
    summary:
      'Keep saved addresses and order history convenient for returning shoppers while syncing warehouse counts reliably in the background.',
    status: 'ready',
    attributes: { accent: 'amber', role: 'Reliability' },
    parts: [
      createPart(
        'Let returning buyers reorder past items in two clicks, support instant sign-out across devices after a password reset, and fall back gracefully to "ships in 2–3 days" if the warehouse inventory feed briefly lags.'
      ),
    ],
  });

  const cards = [a1, a2, aStress1, aStress2, aBridge, a3, a4];

  const groups: Group[] = [
    {
      id: gStorefrontId,
      label: 'Customer Storefront',
      kind: 'theme',
      overview: 'Fast product discovery, accurate sizing/stock badges, and friction-free 2-step checkout.',
      cardIds: [a1.id, a2.id],
      source: null,
    },
    {
      id: gOrdersId,
      label: 'Orders, Payments & Reliability',
      kind: 'theme',
      overview: 'Safe hosted payments, clean refund logs, user accounts, and resilient inventory sync.',
      cardIds: [a3.id, a4.id],
      source: null,
    },
  ];

  const edges: Edge[] = [
    {
      id: generateId('e'),
      from: a1.id,
      to: aStress1.id,
      kind: 'unfold',
      label: 'stress-test',
      style: 'dashed',
    },
    {
      id: generateId('e'),
      from: a1.id,
      to: aStress2.id,
      kind: 'unfold',
      label: 'stress-test',
      style: 'dashed',
    },
    {
      id: generateId('e'),
      from: a1.id,
      to: aBridge.id,
      kind: 'bridge',
      style: 'solid',
      label: 'connects',
    },
    {
      id: generateId('e'),
      from: a2.id,
      to: a3.id,
      kind: 'manual',
      style: 'solid',
      label: 'charges via',
    },
    {
      id: generateId('e'),
      from: aBridge.id,
      to: a4.id,
      kind: 'bridge',
      style: 'solid',
      label: 'updates',
    },
  ];

  const defaultView = buildDefaultViewFromCards(cards, 'App Architecture');
  const scaleAxisView = buildAxisSavedView(
    'view-demo-tactical-structural',
    'Quick Launch ↔ Long-Term Scale',
    cards,
    'Quick Launch (Day 1)',
    'Long-Term Scale',
    [
      { cardId: a2.id, value: 0.1 },
      { cardId: a3.id, value: 0.24 },
      { cardId: aStress2.id, value: 0.4 },
      { cardId: aBridge.id, value: 0.56 },
      { cardId: a1.id, value: 0.7 },
      { cardId: aStress1.id, value: 0.84 },
      { cardId: a4.id, value: 0.94 },
    ]
  );

  return {
    schemaVersion: SCHEMA_VERSION,
    canvasId: canvasId || generateId('cv'),
    goal: 'Design a fast, reliable online store app that ships cleanly for v1 without overselling inventory or creating payment bugs.',
    cards,
    groups,
    edges,
    views: [defaultView, scaleAxisView],
    activeViewId: DEFAULT_VIEW_ID,
    history: [],
  };
}

/**
 * Demo 3: Launching a New Beverage in Retail Stores (Retail Marketing Strategy)
 * Visual silhouette: 3-tier top-down Retail Launch Map (Top: Brand Story & Shopper ->
 * Middle: Weekend In-Store Tastings Bridge -> Bottom: 2 side-by-side execution groups covering
 * Retail Channels & Shelf Placement, and Pricing Margins & Reorder Goals),
 * with 5 Lenses and a "Reach × Confidence" 2D Quadrant Saved View.
 */
function buildRetailLaunchDemo(canvasId?: string): CanvasDocument {
  const gStoryId = generateId('g');
  const gChannelsId = generateId('g');
  const gEconomicsId = generateId('g');

  // Top Tier: Brand Story & Target Shopper
  const m1 = createCard({
    id: generateId('c'),
    x: 240,
    y: 40,
    width: 520,
    groupId: gStoryId,
    title: 'Shelf Story: Crisp, Low-Sugar Citrus Drink',
    summary:
      'Shoppers scan a grocery cooler in 3 seconds — lead with one unmistakable promise ("Real Pressed Citrus · Half the Sugar") instead of crowded health claims.',
    status: 'ready',
    attributes: { accent: 'teal', role: 'Brand Story' },
    parts: [
      createPart(
        'Crowded beverage labels lose shoppers behind a fogged cooler door. Anchor our can front, shelf talkers, and local ads on **one clear everyday promise**:\n\n- **The Problem:** Most cold grab-and-go drinks are either syrupy sweet sodas or bland sparkling water\n- **Our Promise:** Bright real-juice citrus refreshment with only 4g of sugar and crisp fizz — something you genuinely look forward to at 2 PM'
      ),
    ],
    lenses: [
      {
        id: generateId('ln'),
        presetId: 'outside-reader',
        label: 'Outside Reader',
        prompt:
          'Read as an intelligent person from another discipline. Flag insider jargon, missing context, and steps that only make sense if the reader already agrees.',
        title: 'Flavor Always Beats Health Claims at the Cooler',
        summary:
          'Nobody reaches for a drink a second time just because it has less sugar — make the fruit flavor sound mouth-watering first.',
        body: 'Test the front of the can from six feet away: shoppers should immediately read the flavor ("Blood Orange & Yuzu") and crave the taste. Keep "Only 4g Sugar" as a reassuring secondary badge right underneath.',
        keyPoints: [
          'Lead with unmistakable flavor appeal from 6 feet away',
          'Use "Low Sugar" as permission to buy, not the whole personality',
        ],
      },
      {
        id: generateId('ln'),
        presetId: 'thoughtful-contrarian',
        label: 'Thoughtful Contrarian',
        prompt:
          'Step outside the framing and build the strongest, most charitable case for the opposite conclusion.',
        title: 'Store Buyers Care About Turnover, Not Brand Poetry',
        summary:
          'Retailers have 100 drinks pitching them every week — they only keep brands that prove fast weekly sales per shelf.',
        body: 'A great shelf story helps once you are in the cooler, but getting shelf space requires proving you pull shoppers in. Pair your brand pitch with concrete local tasting dates and co-funded intro discounts for store managers.',
        keyPoints: [
          'Lead supermarket buyer meetings with proof of weekly store sell-through',
          'Show a clear 60-day plan for how you will drive foot traffic to their cooler',
        ],
      },
      {
        id: generateId('ln'),
        presetId: 'curious-9yo',
        label: 'Curious 9-Year-Old',
        prompt:
          'Adopt the analytical habit of a relentlessly curious 9-year-old asking "why does that have to be true?" repeatedly.',
        title: 'Why Would Someone Pick This Over Their Usual Drink?',
        summary:
          'Habit is hard to break unless a shopper tastes it cold or sees a friend drinking it.',
        body: 'Most people buy the exact same lunchtime drink on autopilot. Getting the first sip into someone’s hand — via free samples, lunch combos at local delis, or eye-catching color — is what breaks autopilot.',
        keyPoints: [
          'Focus launch spend on getting cold first sips, not billboard awareness',
          'Partner with neighborhood sandwich shops for a lunch-plus-can combo',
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
    title: 'Target Shopper & Everyday Moment',
    summary:
      'Busy commuters, office workers, and gym-goers buying a midday single can before ever committing to a 4-pack.',
    status: 'ready',
    attributes: { accent: 'blue', role: 'Audience' },
    parts: [
      createPart(
        'Win one clear daily habit first: the **midday lunch & post-workout cooler stop**.\n\n- **First purchase:** A single chilled can beside sandwiches or salads\n- **Repeat purchase:** Grabbing a 4-pack during the weekend grocery run once they already love the flavor'
      ),
    ],
  });

  // Middle Tier: Conversion Bridge
  const mBridge = createCard({
    id: generateId('c'),
    kind: 'bridge',
    x: 520,
    y: 340,
    width: 480,
    groupId: null,
    title: 'Weekend In-Store Tastings & Trial Loop',
    summary:
      'Hand shoppers a cold 2oz sample right beside the cooler with a "$1 off your first 4-pack" neck tag to turn tasters into repeat buyers.',
    status: 'ready',
    attributes: { accent: 'purple', role: 'Trial Loop' },
    parts: [
      createPart(
        'In retail food and drink, **tasting beats digital ads every time**.\n\nRun energetic 4-hour Saturday tasting tables in our top 15 stores during launch month:\n\n1. Pour an ice-cold sample right near the grab-and-go section\n2. Hand out a simple "$1 off" peel-off sticker on every 4-pack\n3. Ask every taster which flavor they preferred to guide our next batch'
      ),
    ],
  });

  // Bottom Left Group: Retail Channels & Shelf Presence
  const m3 = createCard({
    id: generateId('c'),
    x: 40,
    y: 620,
    width: 360,
    groupId: gChannelsId,
    title: 'Local Grocers First, Then Chains',
    summary:
      'Win 25 independent neighborhood markets and cafes first to prove weekly sales velocity before pitching big supermarkets.',
    status: 'ready',
    attributes: { accent: 'teal', role: 'Channel' },
    parts: [
      createPart(
        'Independent markets move fast, love supporting fresh local brands, and let us learn directly from store owners. Once 25 neighborhood stores reorder steadily for 8 weeks, bring those real sales-per-store numbers to regional grocery chains.'
      ),
    ],
  });

  const m4 = createCard({
    id: generateId('c'),
    x: 440,
    y: 620,
    width: 360,
    groupId: gChannelsId,
    title: 'Eye-Level Cooler & Bold Can Design',
    summary:
      'Bright color-blocked cans stand out behind glass doors; negotiate eye-level single-can placement near grab-and-go lunches.',
    status: 'ready',
    attributes: { accent: 'teal', role: 'Shelf Appeal' },
    parts: [
      createPart(
        'Bottom-shelf warm aisles kill new beverage launches. Prioritize **cold single-can coolers** near checkout and deli counters, and group 3 flavor facings side by side so the bold colors form an unmistakable visual block.'
      ),
    ],
  });

  // Bottom Right Group: Pricing, Margins & Reorder Goals
  const m5 = createCard({
    id: generateId('c'),
    x: 900,
    y: 620,
    width: 380,
    groupId: gEconomicsId,
    title: 'Retail Margin, Slotting & Price Point',
    summary:
      'Account for 35–45% retailer margins, distributor fees, and promo discounts so a $2.99 shelf price still stays profitable.',
    status: 'ready',
    attributes: { accent: 'amber', role: 'Pricing' },
    parts: [
      createPart(
        'New retail brands often underprice cans and run out of cash as soon as sales take off. Build the full price waterfall upfront — canning, shipping, distributor cut, retailer margin, and 2-for-$5 weekend promos — before printing price sheets.'
      ),
    ],
    lenses: [
      {
        id: generateId('ln'),
        presetId: 'strict-editor',
        label: 'Strict Editor',
        prompt:
          'Strip away hedging, filler, ambiguity, and repetition down to the sharpest core claim.',
        title: 'Write Down Your Minimum Profitable Wholesale Price',
        summary:
          'Never agree to a supermarket promotional discount without checking whether each case still covers production and delivery.',
        body: 'Put a hard floor on your wholesale sheet: know your exact landed cost per can, minimum distributor margin, and how many discounted intro promos you can afford per quarter without bleeding cash.',
        keyPoints: [
          'Lock in exact per-can cost including freight and damaged-case buffer',
          'Cap promotional discounts to fixed 2-week windows instead of permanent markdowns',
        ],
      },
      {
        id: generateId('ln'),
        presetId: 'outside-reader',
        label: 'Outside Reader',
        prompt:
          'Read as an intelligent person from another discipline. Flag insider jargon and missing context.',
        title: 'Test Whether $2.99 Feels Worth It Next to Rivals',
        summary:
          'Walk into three real supermarkets and stand in front of the cooler — compare your price right next to the cans shoppers already buy.',
        body: 'Pricing in a spreadsheet misses the shelf reality. If neighboring sparkling waters sit at $1.79 and craft sodas sit at $2.79, shoppers will judge whether your can looks noticeably fresher and more special for $2.99.',
        keyPoints: [
          'Benchmark directly against the 3 closest drinks in the same cooler door',
          'Offer a better per-can value on 4-packs to reward repeat fans',
        ],
      },
    ],
  });

  const m6 = createCard({
    id: generateId('c'),
    x: 1320,
    y: 620,
    width: 360,
    groupId: gEconomicsId,
    title: '90-Day Repeat Sales & Reorder Goals',
    summary:
      'Store count means nothing if cans sit unsold — track weekly cans sold per store and aim for >65% store reorder rate within 45 days.',
    status: 'ready',
    attributes: { accent: 'blue', role: 'Metrics' },
    parts: [
      createPart(
        'Measure real shopper pull rather than vanity press mentions:\n\n- **Weekly velocity:** Target 18+ cans sold per store per week\n- **Store reorders:** >65% of initial 25 markets reorder within 45 days\n- **Tasting lift:** Track 4-pack coupon redemptions and post-tasting week-2 sales'
      ),
    ],
  });

  const cards = [m1, m2, mBridge, m3, m4, m5, m6];

  const groups: Group[] = [
    {
      id: gStoryId,
      label: 'Brand Story & Shopper',
      kind: 'theme',
      overview: '3-second cooler promise and target midday grab-and-go shopper.',
      cardIds: [m1.id, m2.id],
      source: null,
    },
    {
      id: gChannelsId,
      label: 'Retail Channels & Shelf',
      kind: 'theme',
      overview: 'Local market beachhead and eye-level cold placement.',
      cardIds: [m3.id, m4.id],
      source: null,
    },
    {
      id: gEconomicsId,
      label: 'Pricing & Reorder Goals',
      kind: 'theme',
      overview: 'Healthy retail margins and weekly per-store sell-through targets.',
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
      style: 'solid',
      label: 'tested live via',
    },
    {
      id: generateId('e'),
      from: m2.id,
      to: mBridge.id,
      kind: 'bridge',
      style: 'solid',
      label: 'samples at',
    },
    {
      id: generateId('e'),
      from: mBridge.id,
      to: m3.id,
      kind: 'manual',
      style: 'solid',
      label: 'proves demand in',
    },
    {
      id: generateId('e'),
      from: mBridge.id,
      to: m5.id,
      kind: 'manual',
      style: 'dashed',
      label: 'funded inside',
    },
    {
      id: generateId('e'),
      from: m3.id,
      to: m6.id,
      kind: 'manual',
      style: 'solid',
      label: 'measured by',
    },
  ];

  const defaultView = buildDefaultViewFromCards(cards, 'Retail Launch Map');
  const reachConfidenceView = buildQuadrantSavedView(
    'view-demo-reach-confidence',
    'Reach × Confidence',
    cards,
    {
      xLow: 'Narrow Reach',
      xHigh: 'Wide Reach',
      yLow: 'Lower Confidence',
      yHigh: 'High Confidence',
    },
    [
      { cardId: mBridge.id, x: 0.72, y: 0.92 },
      { cardId: m1.id, x: 0.82, y: 0.84 },
      { cardId: m4.id, x: 0.88, y: 0.76 },
      { cardId: m3.id, x: 0.42, y: 0.88 },
      { cardId: m2.id, x: 0.34, y: 0.82 },
      { cardId: m5.id, x: 0.56, y: 0.68 },
      { cardId: m6.id, x: 0.24, y: 0.52 },
    ]
  );

  return {
    schemaVersion: SCHEMA_VERSION,
    canvasId: canvasId || generateId('cv'),
    goal: 'Launch our new sparkling citrus beverage into 25 local grocers with strong repeat weekly sales before pitching regional chains.',
    cards,
    groups,
    edges,
    views: [defaultView, reachConfidenceView],
    activeViewId: DEFAULT_VIEW_ID,
    history: [],
  };
}
