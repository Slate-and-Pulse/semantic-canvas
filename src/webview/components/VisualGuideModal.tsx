import { h } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { Icon } from '../icons';

export interface VisualGuideModalProps {
  open: boolean;
  onOpenDemos?: () => void;
  onClose: () => void;
}

interface GuideSection {
  id: string;
  num: string;
  shortLabel: string;
  title: string;
  summary: string;
  points: string[];
  tryIt: string;
  renderSvg: () => h.JSX.Element;
}

function ArrowHead({ x, y, dir = 'right' }: { x: number; y: number; dir?: 'right' | 'left' | 'down' }) {
  if (dir === 'left') {
    return <polygon points={`${x},${y} ${x + 6},${y - 3.5} ${x + 6},${y + 3.5}`} class="vg-arrowhead" />;
  }
  if (dir === 'down') {
    return <polygon points={`${x},${y} ${x - 3.5},${y - 6} ${x + 3.5},${y - 6}`} class="vg-arrowhead-mute" />;
  }
  return <polygon points={`${x},${y} ${x - 6},${y - 3.5} ${x - 6},${y + 3.5}`} class="vg-arrowhead" />;
}

function CardAnatomySvg() {
  return (
    <svg
      class="vg-svg"
      role="img"
      viewBox="0 0 680 264"
      aria-label="Schematic anatomy of a Semantic Canvas card"
    >
      <title>Anatomy of a Card</title>
      <rect x="6" y="6" width="668" height="252" rx="12" class="vg-canvas-bg" />
      {/* Card shell */}
      <rect x="184" y="24" width="312" height="216" rx="10" class="vg-card-bg" />
      {/* Left accent strip */}
      <rect x="184" y="24" width="5" height="216" rx="2" class="vg-fill-blue" />
      {/* Header row */}
      <circle cx="202" cy="44" r="2" class="vg-fill-mute" />
      <circle cx="202" cy="50" r="2" class="vg-fill-mute" />
      <circle cx="208" cy="44" r="2" class="vg-fill-mute" />
      <circle cx="208" cy="50" r="2" class="vg-fill-mute" />
      <text x="218" y="50" class="vg-title">
        Launch Bakery Menu
      </text>
      <rect x="460" y="35" width="24" height="20" rx="5" class="vg-pill" />
      <text x="472" y="49" text-anchor="middle" class="vg-mini">
        ↗
      </text>
      <line x1="189" y1="64" x2="496" y2="64" class="vg-line" />
      {/* Action pills */}
      <rect x="198" y="73" width="60" height="21" rx="6" class="vg-pill-acc" />
      <text x="228" y="87" text-anchor="middle" class="vg-mini-acc">
        Lenses
      </text>
      <rect x="264" y="73" width="56" height="21" rx="6" class="vg-pill" />
      <text x="292" y="87" text-anchor="middle" class="vg-mini">
        Unfold
      </text>
      <rect x="326" y="73" width="42" height="21" rx="6" class="vg-pill" />
      <text x="347" y="87" text-anchor="middle" class="vg-mini">
        Ask
      </text>
      <rect x="374" y="73" width="46" height="21" rx="6" class="vg-pill" />
      <text x="397" y="87" text-anchor="middle" class="vg-mini">
        More
      </text>
      {/* Lens carousel strip */}
      <rect x="198" y="101" width="284" height="22" rx="5" class="vg-strip" />
      <text x="208" y="115" class="vg-mini">
        ‹
      </text>
      <text x="340" y="115.5" text-anchor="middle" class="vg-mini-acc">
        Original · Reviewer · 9-Year-Old
      </text>
      <text x="472" y="115" text-anchor="end" class="vg-mini">
        ›
      </text>
      {/* Summary */}
      <text x="198" y="142" class="vg-body">
        Focus on 8 daily staples so morning
      </text>
      <text x="198" y="157" class="vg-body">
        bakes stay fast, fresh, and repeatable.
      </text>
      {/* Detail Markdown + checkboxes */}
      <line x1="198" y1="168" x2="482" y2="168" class="vg-line-dashed" />
      <rect x="198" y="179" width="11" height="11" rx="2" class="vg-fill-teal" />
      <text x="203.5" y="187.5" text-anchor="middle" class="vg-check">
        ✓
      </text>
      <text x="216" y="188" class="vg-mini-strike">
        Pick 3 core sourdough loaves
      </text>
      <rect x="198" y="198" width="11" height="11" rx="2" class="vg-checkbox" />
      <text x="216" y="207" class="vg-mini">
        Calculate ingredient cost per item
      </text>
      <text x="198" y="228" class="vg-hint">
        Click prose to edit · drag right edge to resize
      </text>

      {/* Left Callouts */}
      <text x="166" y="46" text-anchor="end" class="vg-callout">
        Color accent &amp; Title
      </text>
      <line x1="170" y1="43" x2="184" y2="43" class="vg-leader" />

      <text x="166" y="86" text-anchor="end" class="vg-callout">
        In-place AI actions
      </text>
      <line x1="170" y1="83" x2="196" y2="83" class="vg-leader" />

      <text x="166" y="148" text-anchor="end" class="vg-callout">
        AI Summary tier
      </text>
      <line x1="170" y1="145" x2="194" y2="145" class="vg-leader" />

      <text x="166" y="197" text-anchor="end" class="vg-callout">
        Full Markdown
      </text>
      <text x="166" y="211" text-anchor="end" class="vg-callout-sub">
        task or long doc
      </text>
      <line x1="170" y1="194" x2="194" y2="194" class="vg-leader" />

      {/* Right Callouts */}
      <text x="514" y="45" class="vg-callout">
        Card Editor &amp; Reader
      </text>
      <text x="514" y="59" class="vg-callout-sub">
        Write | Preview | Split
      </text>
      <line x1="486" y1="45" x2="509" y2="45" class="vg-leader" />

      <text x="514" y="114" class="vg-callout">
        Lens Carousel (Tab)
      </text>
      <text x="514" y="128" class="vg-callout-sub">
        Flip views in place
      </text>
      <line x1="484" y1="112" x2="509" y2="112" class="vg-leader" />

      <text x="514" y="190" class="vg-callout">
        Ask &amp; Debate
      </text>
      <text x="514" y="204" class="vg-callout-sub">
        Grounded side thread
      </text>
      <line x1="368" y1="84" x2="509" y2="188" class="vg-leader-soft" />
    </svg>
  );
}

function UnfoldSvg() {
  return (
    <svg
      class="vg-svg"
      role="img"
      viewBox="0 0 680 240"
      aria-label="Schematic of unfolding one card into multiple linked cards inside a cluster tray"
    >
      <title>Unfolding One Card into Many</title>
      <rect x="6" y="6" width="668" height="228" rx="12" class="vg-canvas-bg" />

      {/* Source Card */}
      <rect x="24" y="66" width="156" height="108" rx="10" class="vg-card-bg" />
      <rect x="24" y="66" width="4" height="108" rx="2" class="vg-fill-blue" />
      <text x="38" y="92" class="vg-title">
        Checkout Flow
      </text>
      <text x="38" y="112" class="vg-callout-sub">
        Dense idea or spec
      </text>
      <rect x="38" y="130" width="82" height="23" rx="6" class="vg-pill-acc" />
      <text x="79" y="145" text-anchor="middle" class="vg-mini-acc">
        Unfold ▾
      </text>

      {/* Arrow into Preview & Pick */}
      <path d="M 180 120 L 210 120" class="vg-arrow" />
      <ArrowHead x={214} y={120} dir="right" />

      {/* Preview & Pick */}
      <rect x="218" y="40" width="170" height="160" rx="9" class="vg-card-bg" />
      <text x="232" y="62" class="vg-callout">
        Preview &amp; Pick
      </text>
      <text x="232" y="77" class="vg-callout-sub">
        Parts · Logic · Stress-Test
      </text>
      {[
        { y: 92, checked: true, label: 'Payment timeout' },
        { y: 116, checked: true, label: 'Double-charge risk' },
        { y: 140, checked: false, label: 'Minor UI copy' },
        { y: 164, checked: true, label: 'Inventory race' },
      ].map(item => (
        <g key={item.label}>
          <rect
            x="232"
            y={item.y}
            width="11"
            height="11"
            rx="2"
            class={item.checked ? 'vg-fill-teal' : 'vg-checkbox'}
          />
          {item.checked && (
            <text x="237.5" y={item.y + 8.5} text-anchor="middle" class="vg-check">
              ✓
            </text>
          )}
          <text x="250" y={item.y + 9} class={item.checked ? 'vg-mini' : 'vg-callout-sub'}>
            {item.label}
          </text>
        </g>
      ))}

      {/* Curved branches into cluster tray */}
      <path d="M 388 98 C 414 98, 414 72, 444 72" class="vg-curve" />
      <path d="M 388 122 C 414 122, 414 126, 444 126" class="vg-curve" />
      <path d="M 388 168 C 414 168, 414 180, 444 180" class="vg-curve" />

      {/* Cluster Tray */}
      <rect x="434" y="22" width="222" height="196" rx="10" class="vg-group-bg" />
      <text x="448" y="40" class="vg-callout-sub">
        Unfolded tray · Make group · Fold
      </text>
      {[
        { y: 50, title: 'Payment Timeout', accent: 'vg-fill-rose' },
        { y: 104, title: 'Double-Charge Risk', accent: 'vg-fill-amber' },
        { y: 158, title: 'Inventory Race', accent: 'vg-fill-rose' },
      ].map(c => (
        <g key={c.title}>
          <rect x="446" y={c.y} width="198" height="44" rx="8" class="vg-card-bg" />
          <rect x="446" y={c.y} width="4" height="44" rx="2" class={c.accent} />
          <text x="460" y={c.y + 20} class="vg-callout">
            {c.title}
          </text>
          <text x="460" y={c.y + 35} class="vg-callout-sub">
            Linked child card
          </text>
        </g>
      ))}
    </svg>
  );
}

function MergeGroupSvg() {
  return (
    <svg
      class="vg-svg"
      role="img"
      viewBox="0 0 680 242"
      aria-label="Schematic of combining multiple cards via Synthesize, Compare, Resolve, Bridge, Group, or Link"
    >
      <title>Merging, Grouping &amp; Linking Cards</title>
      <rect x="6" y="6" width="668" height="230" rx="12" class="vg-canvas-bg" />

      {/* Two source cards */}
      <rect x="22" y="34" width="154" height="70" rx="9" class="vg-card-bg" />
      <rect x="22" y="34" width="4" height="70" rx="2" class="vg-fill-blue" />
      <text x="36" y="59" class="vg-title">
        Stateless JWTs
      </text>
      <text x="36" y="78" class="vg-callout-sub">
        Fast edge verification
      </text>

      <rect x="22" y="138" width="154" height="70" rx="9" class="vg-card-bg" />
      <rect x="22" y="138" width="4" height="70" rx="2" class="vg-fill-teal" />
      <text x="36" y="163" class="vg-title">
        Redis Sessions
      </text>
      <text x="36" y="182" class="vg-callout-sub">
        Instant revocation
      </text>

      {/* Drag indicator */}
      <path d="M 99 104 L 99 131" class="vg-arrow-dashed" />
      <ArrowHead x={99} y={136} dir="down" />
      <text x="108" y="123" class="vg-callout-sub">
        drag onto
      </text>

      {/* Center options hub */}
      <path d="M 176 69 C 202 69, 202 121, 224 121" class="vg-curve" />
      <path d="M 176 173 C 202 173, 202 121, 224 121" class="vg-curve" />

      <rect x="226" y="34" width="166" height="174" rx="10" class="vg-card-bg" />
      <text x="309" y="55" text-anchor="middle" class="vg-callout">
        Choose how to combine
      </text>
      {[
        { y: 66, label: 'Synthesize (Many → 1)', pill: 'vg-pill-acc', txt: 'vg-mini-acc' },
        { y: 92, label: 'Compare / Resolve', pill: 'vg-pill', txt: 'vg-mini' },
        { y: 118, label: 'Bridge (Missing link)', pill: 'vg-pill', txt: 'vg-mini' },
        { y: 144, label: 'Group (+ Distill)', pill: 'vg-pill', txt: 'vg-mini' },
        { y: 170, label: 'Link (No AI call)', pill: 'vg-pill', txt: 'vg-mini' },
      ].map(o => (
        <g key={o.label}>
          <rect x="238" y={o.y} width="142" height="22" rx="5" class={o.pill} />
          <text x="309" y={o.y + 14.5} text-anchor="middle" class={o.txt}>
            {o.label}
          </text>
        </g>
      ))}

      {/* Output synthesized card */}
      <path d="M 392 121 L 422 121" class="vg-arrow" />
      <ArrowHead x={426} y={121} dir="right" />

      <rect x="430" y="38" width="228" height="166" rx="10" class="vg-card-bg" />
      <rect x="430" y="38" width="5" height="166" rx="2" class="vg-fill-purple" />
      <text x="448" y="64" class="vg-title">
        Hybrid Token Pattern
      </text>
      <rect x="448" y="74" width="68" height="19" rx="4" class="vg-pill" />
      <text x="482" y="87" text-anchor="middle" class="vg-mini">
        synthesis
      </text>
      <rect x="522" y="74" width="56" height="19" rx="4" class="vg-pill" />
      <text x="550" y="87" text-anchor="middle" class="vg-mini">
        2 parts
      </text>
      <text x="448" y="116" class="vg-body">
        Short-lived JWTs paired with
      </text>
      <text x="448" y="132" class="vg-body">
        a compact revocation list.
      </text>
      <rect x="448" y="152" width="196" height="32" rx="6" class="vg-strip" />
      <text x="546" y="172" text-anchor="middle" class="vg-mini-acc">
        Non-destructive · Unmerge anytime
      </text>
    </svg>
  );
}

function CanvasZoomSvg() {
  return (
    <svg
      class="vg-svg"
      role="img"
      viewBox="0 0 680 258"
      aria-label="Schematic of optical semantic zoom across Abstract, Summary, and Detail tiers"
    >
      <title>Zoomable Canvas &amp; Optical Semantic Zoom</title>
      <rect x="6" y="6" width="668" height="246" rx="12" class="vg-canvas-bg" />

      {/* Top context strip: Goal + Spotlight */}
      <rect x="22" y="20" width="252" height="25" rx="6" class="vg-pill-acc" />
      <text x="148" y="36.5" text-anchor="middle" class="vg-mini-acc">
        ◎ Canvas Goal grounds every AI action
      </text>
      <rect x="434" y="20" width="224" height="25" rx="6" class="vg-pill" />
      <text x="546" y="36.5" text-anchor="middle" class="vg-mini">
        / Spotlight: instant + AI search
      </text>

      {/* Tier 1: Abstract */}
      <rect x="22" y="58" width="190" height="148" rx="10" class="vg-group-bg" />
      <text x="117" y="77" text-anchor="middle" class="vg-callout">
        Abstract (&lt; 0.7×)
      </text>
      <text x="117" y="92" text-anchor="middle" class="vg-callout-sub">
        Concept titles &amp; groups
      </text>
      <rect x="36" y="105" width="162" height="32" rx="7" class="vg-card-bg" />
      <rect x="36" y="105" width="4" height="32" rx="2" class="vg-fill-blue" />
      <text x="119" y="125" text-anchor="middle" class="vg-title">
        Shelf Story
      </text>
      <rect x="36" y="145" width="162" height="48" rx="8" class="vg-card-bg" />
      <text x="117" y="165" text-anchor="middle" class="vg-callout">
        Retail Channels
      </text>
      <text x="117" y="181" text-anchor="middle" class="vg-callout-sub">
        4 cards · click to zoom in
      </text>

      {/* Arrow 1 -> 2 */}
      <path d="M 216 132 L 236 132" class="vg-arrow" />
      <ArrowHead x={240} y={132} dir="right" />

      {/* Tier 2: Summary */}
      <rect x="244" y="58" width="192" height="148" rx="10" class="vg-group-bg" />
      <text x="340" y="77" text-anchor="middle" class="vg-callout">
        Summary (0.7× – 1.5×)
      </text>
      <text x="340" y="92" text-anchor="middle" class="vg-callout-sub">
        AI 1-sentence summaries
      </text>
      <rect x="256" y="105" width="168" height="88" rx="8" class="vg-card-bg" />
      <rect x="256" y="105" width="4" height="88" rx="2" class="vg-fill-blue" />
      <text x="268" y="125" class="vg-title">
        Shelf Story
      </text>
      <text x="268" y="145" class="vg-mini">
        Crisp citrus drink with 3g
      </text>
      <text x="268" y="160" class="vg-mini">
        sugar that earns repeat
      </text>
      <text x="268" y="175" class="vg-mini">
        pulls in grocery coolers.
      </text>

      {/* Arrow 2 -> 3 */}
      <path d="M 440 132 L 460 132" class="vg-arrow" />
      <ArrowHead x={464} y={132} dir="right" />

      {/* Tier 3: Detail */}
      <rect x="468" y="58" width="190" height="148" rx="10" class="vg-group-bg" />
      <text x="563" y="77" text-anchor="middle" class="vg-callout">
        Detail (≥ 1.5×)
      </text>
      <text x="563" y="92" text-anchor="middle" class="vg-callout-sub">
        Editable Markdown &amp; tasks
      </text>
      <rect x="480" y="105" width="166" height="88" rx="8" class="vg-card-bg" />
      <rect x="480" y="105" width="4" height="88" rx="2" class="vg-fill-blue" />
      <text x="492" y="124" class="vg-title">
        Shelf Story
      </text>
      <text x="492" y="142" class="vg-mini">
        ## Positioning
      </text>
      <text x="492" y="157" class="vg-mini">
        ☑ Test 3 can colorways
      </text>
      <text x="492" y="172" class="vg-mini">
        ☐ Finalize nutrition panel
      </text>
      <text x="492" y="186" class="vg-hint">
        Click to edit inline…
      </text>

      {/* Bottom zoom pill bar: wide container so text has generous breathing room */}
      <rect x="116" y="218" width="448" height="24" rx="12" class="vg-card-bg" />
      <text x="340" y="233.5" text-anchor="middle" class="vg-mini">
        Zoom out ( − )   ·   Abstract   ·   Summary   ·   Detail   ·   Zoom in ( + )
      </text>
    </svg>
  );
}

function ArrangeViewsSvg() {
  return (
    <svg
      class="vg-svg"
      role="img"
      viewBox="0 0 680 256"
      aria-label="Schematic of Arrange Mode scoring cards onto a 2D Quadrant with Saved Views"
    >
      <title>Arrange Mode &amp; Saved Spatial Views</title>
      <rect x="6" y="6" width="668" height="244" rx="12" class="vg-canvas-bg" />

      {/* Saved View tabs bar */}
      <rect x="24" y="20" width="114" height="25" rx="6" class="vg-pill" />
      <text x="81" y="36.5" text-anchor="middle" class="vg-mini">
        Concept Map
      </text>
      <rect x="144" y="20" width="136" height="25" rx="6" class="vg-pill-acc" />
      <text x="212" y="36.5" text-anchor="middle" class="vg-mini-acc">
        ⊞ Effort × Impact
      </text>
      <rect x="286" y="20" width="66" height="25" rx="6" class="vg-pill" />
      <text x="319" y="36.5" text-anchor="middle" class="vg-mini">
        + View
      </text>
      <text x="654" y="36.5" text-anchor="end" class="vg-callout-sub">
        Same card prose · separate layouts per view
      </text>

      {/* 2D Quadrant Grid */}
      <rect x="24" y="56" width="414" height="178" rx="10" class="vg-card-bg" />
      <line x1="231" y1="65" x2="231" y2="225" class="vg-line-dashed" />
      <line x1="34" y1="145" x2="428" y2="145" class="vg-line-dashed" />
      <text x="231" y="76" text-anchor="middle" class="vg-axis-label">
        HIGH IMPACT
      </text>
      <text x="231" y="224" text-anchor="middle" class="vg-axis-label">
        LOW IMPACT
      </text>
      <text x="40" y="140" class="vg-axis-label">
        LOW EFFORT
      </text>
      <text x="422" y="140" text-anchor="end" class="vg-axis-label">
        HIGH EFFORT
      </text>

      {/* Plotted cards */}
      <rect x="48" y="86" width="144" height="40" rx="7" class="vg-canvas-bg" />
      <rect x="48" y="86" width="4" height="40" rx="2" class="vg-fill-teal" />
      <text x="61" y="103" class="vg-callout">
        Counter POS
      </text>
      <text x="61" y="117" class="vg-callout-sub">
        Quick win · High impact
      </text>

      <rect x="260" y="88" width="148" height="40" rx="7" class="vg-canvas-bg" />
      <rect x="260" y="88" width="4" height="40" rx="2" class="vg-fill-rose" />
      <text x="273" y="105" class="vg-callout">
        Install Ovens
      </text>
      <text x="273" y="119" class="vg-callout-sub">
        Major bet · Must-have
      </text>

      <rect x="60" y="164" width="136" height="40" rx="7" class="vg-canvas-bg" />
      <rect x="60" y="164" width="4" height="40" rx="2" class="vg-fill-blue" />
      <text x="73" y="181" class="vg-callout">
        Sidewalk Sign
      </text>
      <text x="73" y="195" class="vg-callout-sub">
        Nice-to-have
      </text>

      <rect x="274" y="166" width="136" height="40" rx="7" class="vg-canvas-bg" />
      <rect x="274" y="166" width="4" height="40" rx="2" class="vg-fill-amber" />
      <text x="287" y="183" class="vg-callout">
        Merchandise
      </text>
      <text x="287" y="197" class="vg-callout-sub">
        Defer for now
      </text>

      {/* Right side explanation */}
      <rect x="454" y="56" width="202" height="178" rx="10" class="vg-group-bg" />
      <text x="468" y="81" class="vg-title">
        Safe Preview Flow
      </text>
      <text x="468" y="104" class="vg-mini">
        1. Switch to Arrange Mode
      </text>
      <text x="468" y="123" class="vg-mini">
        2. Pick 2D Quadrant, 1D Axis,
      </text>
      <text x="480" y="138" class="vg-mini">
        Themes, or Color Accents
      </text>
      <text x="468" y="157" class="vg-mini">
        3. AI scores every card
      </text>
      <text x="468" y="176" class="vg-mini">
        4. Save as New View, Apply,
      </text>
      <text x="480" y="191" class="vg-mini">
        or Discard (0 file diff)
      </text>
      <rect x="468" y="203" width="174" height="22" rx="5" class="vg-pill-acc" />
      <text x="555" y="217.5" text-anchor="middle" class="vg-mini-acc">
        Quiet links on hover · L
      </text>
    </svg>
  );
}

function ImportExportSvg() {
  return (
    <svg
      class="vg-svg"
      role="img"
      viewBox="0 0 680 244"
      aria-label="Schematic of inputs imported into a local .semcanvas board and exported formats"
    >
      <title>Imports, Exports &amp; .semcanvas Format</title>
      <rect x="6" y="6" width="668" height="232" rx="12" class="vg-canvas-bg" />

      {/* Inputs column */}
      <text x="112" y="34" text-anchor="middle" class="vg-callout">
        What Comes In
      </text>
      {[
        { y: 46, label: 'Markdown Checklists', sub: '1 card per item, grouped' },
        { y: 90, label: 'Articles & .md / .txt', sub: 'Distill concepts or outline' },
        { y: 134, label: 'Web URLs & Paste', sub: 'Auto-links source URL' },
        { y: 178, label: 'VS Code Selection', sub: 'Right-click → Add to Canvas' },
      ].map(inp => (
        <g key={inp.label}>
          <rect x="22" y={inp.y} width="180" height="36" rx="7" class="vg-card-bg" />
          <text x="33" y={inp.y + 15.5} class="vg-mini">
            {inp.label}
          </text>
          <text x="33" y={inp.y + 28.5} class="vg-callout-sub">
            {inp.sub}
          </text>
          <path d={`M 202 ${inp.y + 18} L 236 124`} class="vg-curve" />
        </g>
      ))}

      {/* Center .semcanvas hub */}
      <rect x="240" y="52" width="200" height="144" rx="12" class="vg-card-bg" />
      <rect x="240" y="52" width="200" height="6" rx="3" class="vg-fill-blue" />
      <text x="340" y="84" text-anchor="middle" class="vg-title">
        board.semcanvas
      </text>
      <text x="340" y="102" text-anchor="middle" class="vg-mini-acc">
        100% Local · Schema v2 JSON
      </text>
      <text x="340" y="125" text-anchor="middle" class="vg-callout-sub">
        • Sorted IDs &amp; integer coords
      </text>
      <text x="340" y="141" text-anchor="middle" class="vg-callout-sub">
        • Clean Git diffs (no view noise)
      </text>
      <text x="340" y="157" text-anchor="middle" class="vg-callout-sub">
        • Views, lenses &amp; undo history
      </text>
      <text x="340" y="179" text-anchor="middle" class="vg-hint">
        Browser PWA or local file
      </text>

      {/* Outputs column */}
      <text x="568" y="34" text-anchor="middle" class="vg-callout">
        What Comes Out
      </text>
      {[
        { y: 46, label: 'Synthesized Markdown', sub: 'Spec, Brief, or Doc', accent: 'vg-fill-teal' },
        { y: 90, label: 'Interactive HTML File', sub: 'Offline zoomable webpage', accent: 'vg-fill-purple' },
        { y: 134, label: 'Public ?src= Link', sub: 'Read-only viewer + copy', accent: 'vg-fill-blue' },
        { y: 178, label: 'Markdown / .semcanvas', sub: 'Portable files you own', accent: 'vg-fill-amber' },
      ].map(out => (
        <g key={out.label}>
          <path d={`M 440 124 L 474 ${out.y + 18}`} class="vg-curve" />
          <rect x="478" y={out.y} width="180" height="36" rx="7" class="vg-card-bg" />
          <rect x="478" y={out.y} width="4" height="36" rx="2" class={out.accent} />
          <text x="490" y={out.y + 15.5} class="vg-mini">
            {out.label}
          </text>
          <text x="490" y={out.y + 28.5} class="vg-callout-sub">
            {out.sub}
          </text>
        </g>
      ))}
    </svg>
  );
}

function AgentsCoeditSvg() {
  return (
    <svg
      class="vg-svg"
      role="img"
      viewBox="0 0 680 232"
      aria-label="Schematic of humans and AI agents co-editing the same Git-versioned .semcanvas file"
    >
      <title>Two-Way Collaboration with AI Agents</title>
      <rect x="6" y="6" width="668" height="220" rx="12" class="vg-canvas-bg" />

      {/* Human side */}
      <rect x="22" y="38" width="204" height="156" rx="10" class="vg-card-bg" />
      <rect x="22" y="38" width="204" height="5" rx="2" class="vg-fill-teal" />
      <text x="124" y="68" text-anchor="middle" class="vg-title">
        You (Visual Canvas)
      </text>
      <text x="38" y="94" class="vg-mini">
        • Zoom Abstract to Detail
      </text>
      <text x="38" y="114" class="vg-mini">
        • Group, lens &amp; debate ideas
      </text>
      <text x="38" y="134" class="vg-mini">
        • Arrange on 2D quadrants
      </text>
      <text x="38" y="154" class="vg-mini">
        • Review changes visually
      </text>
      <text x="124" y="179" text-anchor="middle" class="vg-callout-sub">
        VS Code · Cursor · semcanvas.com
      </text>

      {/* Center shared board */}
      <rect x="262" y="54" width="156" height="124" rx="12" class="vg-card-bg" />
      <text x="340" y="86" text-anchor="middle" class="vg-title">
        .semcanvas
      </text>
      <text x="340" y="104" text-anchor="middle" class="vg-mini-acc">
        Shared Git File
      </text>
      <rect x="274" y="118" width="132" height="22" rx="5" class="vg-strip" />
      <text x="340" y="132.5" text-anchor="middle" class="vg-mini">
        Live sync + Undo
      </text>
      <text x="340" y="160" text-anchor="middle" class="vg-callout-sub">
        Zero overlaps
      </text>

      {/* Bidirectional arrows with arrowheads */}
      <path d="M 226 98 L 254 98" class="vg-arrow" />
      <ArrowHead x={260} y={98} dir="right" />
      <path d="M 262 134 L 234 134" class="vg-arrow" />
      <ArrowHead x={228} y={134} dir="left" />

      <path d="M 418 98 L 446 98" class="vg-arrow" />
      <ArrowHead x={452} y={98} dir="right" />
      <path d="M 454 134 L 426 134" class="vg-arrow" />
      <ArrowHead x={420} y={134} dir="left" />

      {/* Agent side */}
      <rect x="454" y="38" width="204" height="156" rx="10" class="vg-card-bg" />
      <rect x="454" y="38" width="204" height="5" rx="2" class="vg-fill-purple" />
      <text x="556" y="68" text-anchor="middle" class="vg-title">
        AI Agents &amp; CLI
      </text>
      <text x="470" y="94" class="vg-mini">
        • #semcanvasRead / Edit
      </text>
      <text x="470" y="114" class="vg-mini">
        • semcanvas CLI harness
      </text>
      <text x="470" y="134" class="vg-mini">
        • Map systems &amp; trade-offs
      </text>
      <text x="470" y="154" class="vg-mini">
        • Update cards &amp; 2D views
      </text>
      <text x="556" y="179" text-anchor="middle" class="vg-callout-sub">
        Copilot · Claude · Antigravity · Codex
      </text>
    </svg>
  );
}

const GUIDE_SECTIONS: GuideSection[] = [
  {
    id: 'card',
    num: '01',
    shortLabel: '1. Card',
    title: 'Anatomy of a Card',
    summary:
      'A card is your flexible unit of thought: it can hold a one-line checklist task or an entire multi-paragraph document. AI keeps its short title and one-sentence summary synced to your full Markdown prose.',
    points: [
      'Click prose at Detail zoom to edit Markdown inline (with clickable checkboxes), or open the Card Editor & Reader (Shift+Enter) for Write | Preview | Split.',
      'Flip through 9 grounded In-Place Lenses (Tab) right on the card, or click Ask to open a debate thread anchored to it.',
      'Color-tag cards via More (or multi-select), drag the right edge to resize, and click source chips to jump back to the original file or URL.',
    ],
    tryIt: 'Double-click empty canvas to drop a card, or press Shift+Enter on a selected card.',
    renderSvg: CardAnatomySvg,
  },
  {
    id: 'unfold',
    num: '02',
    shortLabel: '2. Unfold',
    title: 'Unfolding: One Card into Many',
    summary:
      'Break a dense idea open along a specific angle (Parts, Logic, Concepts, Examples, or Stress-Test) without flooding your board.',
    points: [
      'Unfold opens an unchecked-by-default Preview & Pick drawer so you spawn only the sharpest threads.',
      'Placed sibling cards land neatly inside a draggable cluster tray you can move together, fold back up, or promote with Make group.',
    ],
    tryIt: 'Click Unfold → Stress-Test on any card to surface hidden failure modes.',
    renderSvg: UnfoldSvg,
  },
  {
    id: 'merge',
    num: '03',
    shortLabel: '3. Merge',
    title: 'Merging, Grouping & Linking',
    summary:
      'Drag one card onto another (or Shift+Drag to multi-select) to combine ideas semantically, organize clusters, or draw zero-LLM links.',
    points: [
      'Synthesize blends cards into a unified insight; Compare surfaces tensions; Resolve reconciles trade-offs; Bridge generates the missing link between two ideas.',
      'Group keeps cards separate inside a draggable container (drag any card into a group, or Distill Group into one attributed card); Link connects two cards with no AI call.',
      'Every merge, unfold, and distillation is non-destructive. Reverse anytime via Unmerge, Expand group, or Undo.',
    ],
    tryIt: 'Drag one card directly onto another to open the Combine bar.',
    renderSvg: MergeGroupSvg,
  },
  {
    id: 'canvas',
    num: '04',
    shortLabel: '4. Canvas & Zoom',
    title: 'The Zoomable Canvas & Optical Semantic Zoom',
    summary:
      'Move cards freely in space while zooming automatically switches abstraction levels (not just font sizes), so you see structure zoomed out and write prose zoomed in.',
    points: [
      'Abstract (< 0.7×) reveals concept titles and collapsed group nodes; Summary (0.7× - 1.5×) shows one-sentence takeaways; Detail (≥ 1.5×) opens formatted Markdown.',
      'Set an optional Canvas Goal (Goal…) so every Lens, Unfold, Merge, and Ask thread stays aligned with what you are trying to decide.',
      'Press / for Spotlight (instant local filter, or Shift+Enter for AI semantic search) and M for the Minimap.',
    ],
    tryIt: 'Scroll, pinch, press + / −, or click Abstract · Summary · Detail in the bottom zoom pill.',
    renderSvg: CanvasZoomSvg,
  },
  {
    id: 'arrange',
    num: '05',
    shortLabel: '5. Arrange',
    title: 'Arrange Mode, AI Scoring & Saved Spatial Views',
    summary:
      'Switch to Arrange Mode to let AI score every card across themes, 1D axes, 2D quadrants (like Effort × Impact), and color accents, safely separated from your prose.',
    points: [
      'Preview any layout risk-free: Discard leaves zero file diff, Apply updates the current view, and Save as New View adds a persistent View tab.',
      'Switch between Concept Map and 2D Quadrant tabs anytime. Positions and axes change per view while card text stays shared across all views.',
      'On 2D/1D grids, links stay whisper-quiet until you hover or select a card (press L to show or hide all links).',
    ],
    tryIt: 'Click Arrange in the top bar → 2D Quadrant… → Effort × Impact → Save as New View.',
    renderSvg: ArrangeViewsSvg,
  },
  {
    id: 'io',
    num: '06',
    shortLabel: '6. Import & Export',
    title: 'Imports, Exports & the .semcanvas Format',
    summary:
      'Bring messy drafts, checklists, files, and web articles onto your board, store everything locally as a clean .semcanvas file, and export polished docs or shareable web boards.',
    points: [
      'Import Markdown checklists (one card per task, auto-grouped by heading), distill articles into 4-7 concept cards, paste URLs/text (Ctrl/Cmd+V), or drop .md/.txt files.',
      '.semcanvas v2 is deterministic 2-space JSON with sorted IDs and integer coordinates, stored 100% locally in your browser/PWA or Git repository.',
      'Export via Synthesize to Markdown (Spec, Executive Brief, Structured Doc), Interactive Single-File HTML (offline zoomable webpage), or ?src= public share links.',
    ],
    tryIt: 'Paste any Markdown checklist onto the canvas, or open ⋯ → Export Interactive HTML…',
    renderSvg: ImportExportSvg,
  },
  {
    id: 'agents',
    num: '07',
    shortLabel: '7. AI Agents',
    title: 'Two-Way Collaboration with AI Agents',
    summary:
      'Semantic Canvas is a shared visual surface for both humans and coding/research agents, editing the exact same Git-versioned .semcanvas file from either side.',
    points: [
      'In VS Code, Copilot Agent Mode automatically discovers native tools (#semcanvasRead, #semcanvasCreate, #semcanvasEdit, #semcanvasExport) with live editor sync and undo.',
      'Terminal & IDE agents (Claude Code, Antigravity, Cursor, Codex) use the zero-dependency semcanvas CLI harness and bundled SKILL.md to map systems, checklists, and 2D views with zero overlaps.',
    ],
    tryIt: 'Run "Semantic Canvas: Install Agent Skill & Instructions" in VS Code to teach your agent.',
    renderSvg: AgentsCoeditSvg,
  },
];

export function VisualGuideModal({ open, onOpenDemos, onClose }: VisualGuideModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open) {
      if (!dlg.open) dlg.showModal();
    } else if (dlg.open) {
      dlg.close();
    }
  }, [open]);

  // Light-dismiss fallback for browsers without native <dialog closedby="any">
  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg || 'closedBy' in HTMLDialogElement.prototype) return;
    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dlg.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) dlg.close();
      pressedOutside = false;
    };
    dlg.addEventListener('pointerdown', onDown);
    dlg.addEventListener('pointerup', onUp);
    return () => {
      dlg.removeEventListener('pointerdown', onDown);
      dlg.removeEventListener('pointerup', onUp);
    };
  }, []);

  const jumpTo = (id: string) => {
    const el = bodyRef.current?.querySelector<HTMLElement>(`[data-vg-section="${id}"]`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <dialog
      ref={dialogRef}
      id="visual-guide-dialog"
      class="vg-dialog"
      aria-labelledby="vg-title"
      {...({ closedby: 'any' } as Record<string, string>)}
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        if (open) onClose();
      }}
      onPointerDown={e => e.stopPropagation()}
    >
      <div class="vg-inner">
        <div class="vg-hd">
          <div>
            <h1 id="vg-title">Visual Guide to Semantic Canvas</h1>
            <p class="vg-sub">
              How cards, optical zoom, unfolding, merging, 2D arrangements, and AI agents fit
              together in 60 seconds.
            </p>
          </div>
          <button
            type="button"
            class="vg-close"
            data-vg-close="1"
            aria-label="Close Visual Guide"
            onClick={onClose}
          >
            <Icon name="x" size={16} />
          </button>
        </div>

        <nav class="vg-nav" aria-label="Visual Guide sections">
          {GUIDE_SECTIONS.map(sec => (
            <button
              key={sec.id}
              type="button"
              class="vg-nav-pill"
              data-vg-jump={sec.id}
              onClick={() => jumpTo(sec.id)}
            >
              {sec.shortLabel}
            </button>
          ))}
        </nav>

        <div class="vg-body" ref={bodyRef}>
          {GUIDE_SECTIONS.map(sec => (
            <section key={sec.id} class="vg-section" data-vg-section={sec.id}>
              <div class="vg-sec-hd">
                <span class="vg-sec-num">{sec.num}</span>
                <h2>{sec.title}</h2>
              </div>
              <p class="vg-sec-summary">{sec.summary}</p>
              <figure class="vg-figure">
                {sec.renderSvg()}
                <figcaption class="vg-figcaption">{sec.tryIt}</figcaption>
              </figure>
              <ul class="vg-points">
                {sec.points.map(pt => (
                  <li key={pt}>{pt}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <div class="vg-footer">
          <div class="vg-footer-left">
            {onOpenDemos && (
              <button
                type="button"
                class="btn-ghost"
                data-vg-demos="1"
                onClick={() => {
                  onClose();
                  onOpenDemos();
                }}
              >
                <Icon name="play" size={13} /> Try interactive demo…
              </button>
            )}
            <a
              class="btn-ghost"
              href="https://github.com/micstn/semantic-canvas/blob/main/docs/visual-guide.md"
              target="_blank"
              rel="noopener noreferrer"
            >
              Open full docs ↗
            </a>
          </div>
          <button type="button" class="btn-primary" data-vg-ok="1" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </dialog>
  );
}

void h;
