import { h } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { ParsedUnfoldItem, splitSentences } from '../../shared/parsers';
import { CustomPersona } from '../../shared/personas';
import { Card, LensPreset, SemanticAccent, UnfoldMode } from '../../shared/schema';
import { Icon } from '../icons';
import { DEFAULT_CARD_WIDTH } from '../layout';
import { MarkdownView, toggleMarkdownTaskLine } from '../markdown';
import { fmtMod } from '../shortcuts';
import { LensPicker } from './LensPicker';
import { PreviewDrawer } from './PreviewDrawer';

const CARD_SWATCHES: { id: SemanticAccent; label: string }[] = [
  { id: 'blue', label: 'Blue' },
  { id: 'teal', label: 'Teal' },
  { id: 'amber', label: 'Amber' },
  { id: 'rose', label: 'Rose' },
  { id: 'purple', label: 'Purple' },
  { id: 'neutral', label: 'Neutral' },
];

export interface PendingPreview {
  mode: UnfoldMode;
  items: ParsedUnfoldItem[];
}

export interface PendingContinuation {
  continuation: string;
  rationale: string;
}

export interface CardViewProps {
  card: Card;
  level: 0 | 1 | 2;
  scale: number;
  zIndex: number;
  isArrangeMode: boolean;
  readOnly?: boolean;
  isSelected: boolean;
  isBusy: boolean;
  isImageBusy: boolean;
  isDragging: boolean;
  isDropTarget: boolean;
  isGliding: boolean;
  isHidden: boolean;
  isDimmed: boolean;
  isSpotlightHit: boolean;
  spotlightReason?: string;
  isEditingTitle: boolean;
  isEditingSummary: boolean;
  activeMenu: false | 'unfold' | 'parts' | 'lens' | 'more';
  activeLensIndex: number; // 0 = Original, 1..N = card.lenses[i - 1]
  lensPresets: LensPreset[];
  pendingPreview: PendingPreview | null;
  pendingContinuation: PendingContinuation | null;
  branchChildCount: number;
  groupLabel: string | null;
  hideGroupChip?: boolean;
  hasSemanticLinks: boolean;
  highlightedSentence: number | null;
  backLabel: string | null;
  onMeasureHeight: (cardId: string, height: number) => void;
  onHoverChange: (cardId: string | null) => void;
  onCardPointerDown: (e: PointerEvent, card: Card) => void;
  onResizePointerDown: (e: PointerEvent, card: Card) => void;
  onOpenReader: (cardId: string) => void;
  onCopyText: (text: string) => void;
  onOpenSource: (card: Card) => void;
  onRemoveFromGroup: (cardId: string) => void;
  onUnlinkCard: (cardId: string) => void;
  onToggleSentence: (cardId: string, sentenceIndex: number) => void;
  onStartEditTitle: (cardId: string) => void;
  onCommitEditTitle: (cardId: string, value: string) => void;
  onCancelEditTitle: () => void;
  onStartEditSummary: (cardId: string) => void;
  onCommitEditSummary: (cardId: string, value: string) => void;
  onCancelEditSummary: () => void;
  onRegenerate: (cardId: string) => void;
  onDelete: (cardId: string) => void;
  onToggleMenu: (cardId: string, menu: 'unfold' | 'lens' | 'more') => void;
  onSelectUnfoldMode: (cardId: string, mode: UnfoldMode, count?: number) => void;
  onPlacePreviewItems: (cardId: string, mode: UnfoldMode, items: ParsedUnfoldItem[]) => void;
  onDismissPreview: (cardId: string) => void;
  onContinueDraft: (cardId: string) => void;
  onAcceptContinuation: (cardId: string, mode: 'append' | 'replace') => void;
  onDismissContinuation: (cardId: string) => void;
  onOpenThread: (cardId: string) => void;
  onApplyLens: (cardId: string, presetId: string | null, label: string, prompt: string) => void;
  customPersonas?: CustomPersona[];
  onApplyCustomPersona?: (cardId: string, persona: CustomPersona) => void;
  onManagePersonas?: () => void;
  onSetActiveLensIndex: (cardId: string, idx: number) => void;
  onDetachLens: (cardId: string, lensIdx: number) => void;
  onToggleBranchCollapse: (cardId: string) => void;
  onGenerateImage: (cardId: string) => void;
  onSetAccent: (cardId: string, accent: SemanticAccent | null) => void;
  onBack: (cardId: string) => void;
  onOriginals: (cardId: string) => void;
  onFlattenToCleanNote: (cardId: string, activeLensIndex: number) => void;
  onPartTextChange: (cardId: string, partIndex: number, text: string) => void;
  onPartTextBlur: (cardId: string) => void;
}

export function CardView(props: CardViewProps) {
  const { card, level, scale } = props;
  const elRef = useRef<HTMLDivElement | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const titleCancelledRef = useRef(false);
  const summaryTaRef = useRef<HTMLTextAreaElement | null>(null);
  const summaryCancelledRef = useRef(false);
  const [editingPartIdx, setEditingPartIdx] = useState<number | null>(null);

  const abstractScaleBucket = level === 0 ? Math.round(scale * 20) : 0;

  useEffect(() => {
    const el = elRef.current;
    if (!el || props.isHidden) return;
    props.onMeasureHeight(card.id, el.offsetHeight);
  }, [
    abstractScaleBucket,
    card.attributes?.role,
    card.id,
    card.lenses,
    card.parts,
    card.summary,
    card.svg,
    card.title,
    card.width,
    level,
    props.activeLensIndex,
    props.activeMenu,
    props.branchChildCount,
    props.groupLabel,
    props.isEditingSummary,
    props.isEditingTitle,
    props.isHidden,
    props.onMeasureHeight,
    props.pendingContinuation,
    props.pendingPreview,
    props.spotlightReason,
  ]);

  const prevEditingTitleRef = useRef(props.isEditingTitle);
  if (props.isEditingTitle && !prevEditingTitleRef.current) {
    titleCancelledRef.current = false;
  }
  prevEditingTitleRef.current = props.isEditingTitle;

  const prevEditingSummaryRef = useRef(props.isEditingSummary);
  if (props.isEditingSummary && !prevEditingSummaryRef.current) {
    summaryCancelledRef.current = false;
  }
  prevEditingSummaryRef.current = props.isEditingSummary;

  useEffect(() => {
    if (props.isEditingTitle && titleInputRef.current && !titleCancelledRef.current) {
      const inp = titleInputRef.current;
      inp.focus();
      inp.select();
    }
  }, [props.isEditingTitle]);

  useEffect(() => {
    if (props.isEditingSummary && summaryTaRef.current && !summaryCancelledRef.current) {
      const ta = summaryTaRef.current;
      ta.focus();
      ta.selectionStart = ta.value.length;
    }
  }, [props.isEditingSummary]);

  const lenses = card.lenses || [];
  const totalSlides = 1 + lenses.length;
  const clampedLensIdx = Math.max(0, Math.min(props.activeLensIndex, totalSlides - 1));
  const activeLens = clampedLensIdx > 0 ? lenses[clampedLensIdx - 1] : null;

  const multi = card.parts.length > 1;
  const width = card.width || DEFAULT_CARD_WIDTH;
  const attributions = card.mergeMeta?.attributions || card.distillMeta?.attributions || [];
  const activePartIds = new Set<string>(
    props.highlightedSentence !== null
      ? attributions.find(a => a.sentenceIndex === props.highlightedSentence)?.partIds || []
      : []
  );

  const classes = [
    'card',
    multi || card.kind === 'merged' || card.kind === 'distilled' ? 'merged' : '',
    card.kind === 'bridge' ? 'bridge' : '',
    props.isSelected ? 'selected' : '',
    activeLens ? 'lens-active' : '',
    props.isDimmed ? 'dimmed' : '',
    props.isSpotlightHit ? 'spotlight-hit' : '',
    props.isBusy ? 'busy' : '',
    props.isDragging ? 'drag' : '',
    props.isDropTarget ? 'target' : '',
    props.isGliding ? 'glide' : '',
    props.isHidden ? 'gh' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const displayTitle = activeLens ? activeLens.title : card.title || '…';
  const displaySummary = props.isBusy
    ? 'Reasoning…'
    : activeLens
      ? activeLens.summary
      : card.summary || '';
  const sentences = splitSentences(displaySummary);
  const showSentenceAttributions = !props.isBusy && !activeLens && multi && attributions.length > 0;

  const themes = card.mergeMeta?.themes || card.distillMeta?.themes || [];
  const agreements = card.mergeMeta?.agreements || [];
  const divergences = card.mergeMeta?.divergences || [];
  const unresolved = card.mergeMeta?.unresolved || card.distillMeta?.unresolved || [];
  const kindChip =
    card.kind === 'merged' && card.mergeMeta
      ? card.mergeMeta.intent === 'compare'
        ? 'comparison'
        : card.mergeMeta.intent === 'resolve'
          ? 'resolution'
          : 'synthesis'
      : card.kind === 'unfold' || card.kind === 'stress_test'
        ? (card.unfoldMeta?.itemKind || card.kind).replace(/_/g, ' ')
        : card.kind !== 'note'
          ? card.kind
          : null;

  const copyActiveLens = () => {
    if (!activeLens) return;
    const text = [
      activeLens.title,
      activeLens.summary,
      activeLens.body,
      ...(activeLens.keyPoints?.map(k => `- ${k}`) || []),
    ]
      .filter(Boolean)
      .join('\n\n');
    props.onCopyText(text);
  };

  return (
    <div
      ref={elRef}
      class={classes}
      data-id={card.id}
      data-l={level}
      data-accent={card.attributes?.accent || undefined}
      style={{
        left: `${card.x}px`,
        top: `${card.y}px`,
        width: `${width}px`,
        zIndex: props.zIndex,
      }}
      onPointerDown={e => props.onCardPointerDown(e as unknown as PointerEvent, card)}
      onPointerEnter={() => props.onHoverChange(card.id)}
      onPointerLeave={() => props.onHoverChange(null)}
    >
      {level === 0 ? (
        <div
          class="lab"
          style={{ fontSize: `${Math.min(18 / scale, 60).toFixed(1)}px` }}
          onDblClick={e => {
            if (props.readOnly || props.isArrangeMode || activeLens) return;
            e.stopPropagation();
            props.onStartEditTitle(card.id);
          }}
        >
          {!props.readOnly && !props.isArrangeMode && !activeLens && !props.isEditingTitle && (
            <button
              type="button"
              class="lab-edit"
              data-a="edit-title"
              title="Edit title"
              style={{ transform: `scale(${Math.min(1 / scale, 2.4).toFixed(3)})` }}
              onPointerDown={e => e.stopPropagation()}
              onClick={e => {
                e.stopPropagation();
                props.onStartEditTitle(card.id);
              }}
            >
              <Icon name="edit" size={13} />
            </button>
          )}
          {card.svg && (
            <img
              class="th0"
              alt=""
              src={card.svg}
              style={{ width: `${Math.min(84 / scale, 220).toFixed(0)}px` }}
            />
          )}
          {props.isEditingTitle && !activeLens ? (
            <div class="lab-edit-wrap" onPointerDown={e => e.stopPropagation()}>
              <input
                ref={titleInputRef}
                class="title-inp title-inp-abs"
                data-t="1"
                defaultValue={card.title}
                placeholder="Card title"
                style={{ fontSize: `${Math.min(16 / scale, 40).toFixed(1)}px` }}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    if (e.isComposing || e.keyCode === 229) return;
                    e.preventDefault();
                    e.currentTarget.blur();
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    titleCancelledRef.current = true;
                    props.onCancelEditTitle();
                  }
                }}
                onBlur={e => {
                  if (titleCancelledRef.current) {
                    titleCancelledRef.current = false;
                    return;
                  }
                  props.onCommitEditTitle(card.id, e.currentTarget.value);
                }}
              />
              <button
                type="button"
                class="edit-done-btn"
                data-edit-done="title"
                style={{ fontSize: `${Math.min(12 / scale, 24).toFixed(1)}px` }}
                onPointerDown={e => {
                  e.preventDefault();
                  titleInputRef.current?.blur();
                }}
              >
                <Icon name="check" size={13} /> Done
              </button>
            </div>
          ) : (
            displayTitle
          )}
        </div>
      ) : (
        <>
          <div
            class="hd"
            title={
              props.readOnly
                ? displayTitle
                : props.isArrangeMode
                  ? 'Drag to reposition card'
                  : 'Drag to move · Drop onto another card to Merge or Group'
            }
          >
            {!props.readOnly && <Icon name="grip" />}
            {props.isEditingTitle && !activeLens ? (
              <div class="title-edit-inline" onPointerDown={e => e.stopPropagation()}>
                <input
                  ref={titleInputRef}
                  class="title-inp"
                  data-t="1"
                  defaultValue={card.title}
                  placeholder="Card title"
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                      if (e.isComposing || e.keyCode === 229) return;
                      e.preventDefault();
                      e.currentTarget.blur();
                    } else if (e.key === 'Escape') {
                      e.preventDefault();
                      titleCancelledRef.current = true;
                      props.onCancelEditTitle();
                    }
                  }}
                  onBlur={e => {
                    if (titleCancelledRef.current) {
                      titleCancelledRef.current = false;
                      return;
                    }
                    props.onCommitEditTitle(card.id, e.currentTarget.value);
                  }}
                />
                <button
                  type="button"
                  class="title-done-btn"
                  data-edit-done="title"
                  title="Save title (Enter)"
                  onPointerDown={e => {
                    e.preventDefault();
                    titleInputRef.current?.blur();
                  }}
                >
                  <Icon name="check" size={13} />
                </button>
              </div>
            ) : (
              <span
                class="ttl"
                title={
                  !props.readOnly && !props.isArrangeMode && !activeLens
                    ? `${displayTitle} (double-click to edit title)`
                    : displayTitle
                }
                onDblClick={e => {
                  if (props.readOnly || props.isArrangeMode || activeLens) return;
                  e.stopPropagation();
                  props.onStartEditTitle(card.id);
                }}
              >
                {displayTitle}
              </span>
            )}
            <button
              type="button"
              data-a="read"
              title="Open Card Editor & Reader (Shift+Enter)"
              onClick={() => props.onOpenReader(card.id)}
            >
              <Icon name="read" size={14} />
            </button>
            {!props.readOnly && !props.isArrangeMode && (
              <>
                <button
                  type="button"
                  data-a="edit"
                  title="Edit summary inline"
                  onClick={() => props.onStartEditSummary(card.id)}
                >
                  <Icon name="edit" size={14} />
                </button>
                <button
                  type="button"
                  data-a="redo"
                  title="Refresh AI title & summary (keeps your full card text)"
                  onClick={() => props.onRegenerate(card.id)}
                >
                  <Icon name="redo" size={14} />
                </button>
                <button
                  type="button"
                  data-a="del"
                  title="Delete card"
                  onClick={() => props.onDelete(card.id)}
                >
                  <Icon name="x" size={14} />
                </button>
              </>
            )}
          </div>

          {!props.readOnly && !props.isArrangeMode && (
            <div class="act">
              <button
                type="button"
                data-a="lens"
                class={props.activeMenu === 'lens' || activeLens ? 'active' : undefined}
                title="Reframe this card in place through an analytical lens (Tab to cycle)"
                onClick={() => props.onToggleMenu(card.id, 'lens')}
              >
                <Icon name="lens" size={14} />
                Lenses{lenses.length > 0 ? ` (${lenses.length})` : ''}
              </button>
              <button
                type="button"
                data-a="unfold"
                class={
                  props.activeMenu === 'unfold' ||
                  props.activeMenu === 'parts' ||
                  Boolean(props.pendingPreview)
                    ? 'active'
                    : undefined
                }
                title="Break this card into parts, logic, concepts, examples, or stress-tests"
                onClick={() => props.onToggleMenu(card.id, 'unfold')}
              >
                <Icon name="unfold" size={14} />
                Unfold
              </button>
              <button
                type="button"
                data-a="thread"
                title="Open an Ask & Debate thread grounded in this card"
                onClick={() => props.onOpenThread(card.id)}
              >
                <Icon name="chat" size={14} />
                Ask
              </button>
              <button
                type="button"
                data-a="more"
                class={
                  props.activeMenu === 'more' || Boolean(props.pendingContinuation)
                    ? 'active'
                    : undefined
                }
                title="More actions: Stress-Test, Continue writing, visual, color, lineage & unlink"
                onClick={() => props.onToggleMenu(card.id, 'more')}
              >
                <Icon name="more" size={14} />
                More
              </button>
              {/* Hide Back while a PreviewDrawer is open to avoid accidental card undo */}
              {props.backLabel && !props.pendingPreview && (
                <button
                  type="button"
                  data-a="back"
                  title={`${props.backLabel} (non-destructive)`}
                  onClick={() => props.onBack(card.id)}
                >
                  <Icon name="back" size={14} />
                  {props.backLabel}
                </button>
              )}
            </div>
          )}

          {props.activeMenu === 'lens' && (
            <LensPicker
              presets={props.lensPresets}
              customPersonas={props.customPersonas}
              onPick={(presetId, label, prompt) =>
                props.onApplyLens(card.id, presetId, label, prompt)
              }
              onPickCustomPersona={
                props.onApplyCustomPersona
                  ? p => props.onApplyCustomPersona!(card.id, p)
                  : undefined
              }
              onManagePersonas={props.onManagePersonas}
              onClose={() => props.onToggleMenu(card.id, 'lens')}
            />
          )}

          {props.activeMenu === 'unfold' && (
            <div class="submenu" data-submenu="unfold" onPointerDown={e => e.stopPropagation()}>
              <div class="submenu-hd">
                <span>Unfold into linked cards…</span>
                <button
                  type="button"
                  aria-label="Close unfold menu"
                  onClick={() => props.onToggleMenu(card.id, 'unfold')}
                >
                  <Icon name="x" size={12} />
                </button>
              </div>
              <div class="submenu-list">
                {([
                  ['parts', 'Parts', 'Split into 2–4 atomic sub-cards', 'parts'],
                  ['logic', 'Logic', 'Extract claims, assumptions & implications', 'logic'],
                  ['terms', 'Concepts', 'Pull out key terms & open questions', 'terms'],
                  ['examples', 'Examples', 'Generate concrete real-world examples', 'examples'],
                  ['stress_test', 'Stress-Test', 'Find failure modes & counter-examples', 'stress'],
                ] as const).map(([mode, label, desc, icon]) => (
                  <button
                    key={mode}
                    type="button"
                    class="submenu-row"
                    data-a={mode === 'stress_test' ? 'stress' : `l:${mode}`}
                    onClick={() => props.onSelectUnfoldMode(card.id, mode)}
                  >
                    <Icon name={icon} size={14} />
                    <span class="submenu-row-text">
                      <strong>{label}</strong>
                      <small>{desc}</small>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {props.activeMenu === 'more' && (
            <div class="submenu" data-submenu="more" onPointerDown={e => e.stopPropagation()}>
              <div class="submenu-hd">
                <span>More card actions</span>
                <button
                  type="button"
                  aria-label="Close more actions"
                  onClick={() => props.onToggleMenu(card.id, 'more')}
                >
                  <Icon name="x" size={12} />
                </button>
              </div>
              <div class="submenu-list">
                <button
                  type="button"
                  class="submenu-row"
                  data-a="stress"
                  onClick={() => props.onSelectUnfoldMode(card.id, 'stress_test')}
                >
                  <Icon name="stress" size={14} />
                  <span class="submenu-row-text">
                    <strong>Stress-Test</strong>
                    <small>Surface failure modes, edge cases &amp; counter-examples</small>
                  </span>
                </button>
                <button
                  type="button"
                  class="submenu-row"
                  data-a="continue"
                  onClick={() => props.onContinueDraft(card.id)}
                >
                  <Icon name="continue" size={14} />
                  <span class="submenu-row-text">
                    <strong>Continue writing</strong>
                    <small>Extend or finish your draft in place</small>
                  </span>
                </button>
                <button
                  type="button"
                  class="submenu-row"
                  data-a="image"
                  onClick={() => {
                    props.onToggleMenu(card.id, 'more');
                    props.onGenerateImage(card.id);
                  }}
                >
                  <Icon name="image" size={14} />
                  <span class="submenu-row-text">
                    <strong>Generate visual</strong>
                    <small>Create a minimal SVG illustration for this card</small>
                  </span>
                </button>
                {multi && !props.pendingPreview && (
                  <button
                    type="button"
                    class="submenu-row"
                    data-a="orig"
                    onClick={() => {
                      props.onToggleMenu(card.id, 'more');
                      props.onOriginals(card.id);
                    }}
                  >
                    <Icon name="orig" size={14} />
                    <span class="submenu-row-text">
                      <strong>Split into originals</strong>
                      <small>Restore the separate source cards from this merge</small>
                    </span>
                  </button>
                )}
                {(props.backLabel || multi || card.kind !== 'note' || Boolean(activeLens)) &&
                  !props.pendingPreview && (
                    <button
                      type="button"
                      class="submenu-row"
                      data-a="flatten"
                      onClick={() => {
                        props.onToggleMenu(card.id, 'more');
                        props.onFlattenToCleanNote(card.id, clampedLensIdx);
                      }}
                    >
                      <Icon name="doc" size={14} />
                      <span class="submenu-row-text">
                        <strong>Detach as plain card</strong>
                        <small>Save a standalone copy without history or links</small>
                      </span>
                    </button>
                  )}
                {props.hasSemanticLinks && (
                  <button
                    type="button"
                    class="submenu-row"
                    data-unlink-card="1"
                    onClick={() => {
                      props.onToggleMenu(card.id, 'more');
                      props.onUnlinkCard(card.id);
                    }}
                  >
                    <Icon name="cut" size={14} />
                    <span class="submenu-row-text">
                      <strong>Unlink connections</strong>
                      <small>Cut links connecting this card to other cards</small>
                    </span>
                  </button>
                )}
                <div class="submenu-swatches" data-card-swatches="1">
                  <span class="submenu-swatch-label">Color</span>
                  <div class="swatch-row">
                    {CARD_SWATCHES.map(sw => (
                      <button
                        key={sw.id}
                        type="button"
                        class={`swatch-dot swatch-${sw.id}${card.attributes?.accent === sw.id ? ' on' : ''}`}
                        data-card-swatch={sw.id}
                        title={`Set color: ${sw.label}`}
                        aria-label={`Set color ${sw.label}`}
                        onClick={() => {
                          props.onSetAccent(card.id, sw.id);
                          props.onToggleMenu(card.id, 'more');
                        }}
                      />
                    ))}
                    {card.attributes?.accent && (
                      <button
                        type="button"
                        class="swatch-dot swatch-clear"
                        data-card-swatch="clear"
                        title="Clear color"
                        aria-label="Clear color"
                        onClick={() => {
                          props.onSetAccent(card.id, null);
                          props.onToggleMenu(card.id, 'more');
                        }}
                      >
                        ×
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {props.activeMenu === 'parts' && (
            <div class="submenu" data-submenu="parts" onPointerDown={e => e.stopPropagation()}>
              <div class="submenu-hd">
                <span>Split into how many parts?</span>
                <button
                  type="button"
                  aria-label="Close parts menu"
                  onClick={() => props.onToggleMenu(card.id, 'unfold')}
                >
                  <Icon name="x" size={12} />
                </button>
              </div>
              <div class="submenu-items">
                {[2, 3, 4].map(n => (
                  <button
                    key={n}
                    type="button"
                    data-a={`p${n}`}
                    onClick={() => props.onSelectUnfoldMode(card.id, 'parts', n)}
                  >
                    {n} parts
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* In-Place Lens Carousel Bar */}
          {lenses.length > 0 && (
            <>
              <div class="lens-bar" data-lens-carousel="1">
                <button
                  type="button"
                  data-lens-prev="1"
                  title="Previous lens"
                  onClick={() =>
                    props.onSetActiveLensIndex(
                      card.id,
                      (clampedLensIdx - 1 + totalSlides) % totalSlides
                    )
                  }
                >
                  <Icon name="chevLeft" size={14} />
                </button>
                <span class="lens-name" title={activeLens ? activeLens.label : 'Original'}>
                  {activeLens ? activeLens.label : 'Original'}
                </span>
                {activeLens && (
                  <button
                    type="button"
                    data-lens-copy="1"
                    title="Copy lens text"
                    onClick={copyActiveLens}
                  >
                    <Icon name="copy" size={12} />
                  </button>
                )}
                {activeLens && !props.readOnly && !props.isArrangeMode && (
                  <button
                    type="button"
                    data-lens-detach="1"
                    title="Save this lens view as its own linked card"
                    onClick={() => props.onDetachLens(card.id, clampedLensIdx - 1)}
                  >
                    <Icon name="detach" size={12} /> Save as card
                  </button>
                )}
                <button
                  type="button"
                  data-lens-next="1"
                  title="Next lens"
                  onClick={() =>
                    props.onSetActiveLensIndex(card.id, (clampedLensIdx + 1) % totalSlides)
                  }
                >
                  <Icon name="chevRight" size={14} />
                </button>
              </div>
              <div class="lens-dots">
                {Array.from({ length: totalSlides }, (_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    class={idx === clampedLensIdx ? 'on' : undefined}
                    title={idx === 0 ? 'Original' : lenses[idx - 1].label}
                    onClick={() => props.onSetActiveLensIndex(card.id, idx)}
                  />
                ))}
              </div>
            </>
          )}

          {props.pendingPreview && (
            <PreviewDrawer
              mode={props.pendingPreview.mode}
              items={props.pendingPreview.items}
              onPlace={selected =>
                props.onPlacePreviewItems(card.id, props.pendingPreview!.mode, selected)
              }
              onDismiss={() => props.onDismissPreview(card.id)}
            />
          )}

          {props.pendingContinuation && (
            <div
              class="preview-drawer continue-drawer"
              data-continue-drawer="1"
              onPointerDown={e => e.stopPropagation()}
            >
              <div class="preview-hd">
                <span class="preview-hd-title">Continue from here</span>
                <div class="preview-hd-actions">
                  <button
                    type="button"
                    aria-label="Dismiss continuation"
                    onClick={() => props.onDismissContinuation(card.id)}
                  >
                    <Icon name="x" size={13} />
                  </button>
                </div>
              </div>
              {props.pendingContinuation.rationale && (
                <div class="continue-rationale">{props.pendingContinuation.rationale}</div>
              )}
              <div class="continue-text selectable">{props.pendingContinuation.continuation}</div>
              <div class="preview-actions">
                <button
                  type="button"
                  class="btn-ghost"
                  onClick={() => props.onDismissContinuation(card.id)}
                >
                  Dismiss
                </button>
                <button
                  type="button"
                  class="btn-ghost"
                  data-continue-replace="1"
                  onClick={() => props.onAcceptContinuation(card.id, 'replace')}
                >
                  Replace
                </button>
                <button
                  type="button"
                  class="btn-primary"
                  data-continue-append="1"
                  onClick={() => props.onAcceptContinuation(card.id, 'append')}
                >
                  Append
                </button>
              </div>
            </div>
          )}

          {props.spotlightReason && (
            <div class="spotlight-reason">{props.spotlightReason}</div>
          )}

          {props.isImageBusy ? (
            <div class="th ph" />
          ) : card.svg ? (
            <img class="th" alt="" src={card.svg} />
          ) : null}

          <div class="chips">
            {card.source && (
              <i>
                {card.source.type === 'url' ? (
                  <a
                    class="srcl"
                    href={card.source.uri}
                    onClick={e => {
                      e.preventDefault();
                      props.onOpenSource(card);
                    }}
                  >
                    {card.source.title || 'source'}
                  </a>
                ) : (
                  <a
                    class="srcl"
                    data-open="1"
                    onClick={e => {
                      e.preventDefault();
                      props.onOpenSource(card);
                    }}
                  >
                    {card.source.title || 'source'}
                  </a>
                )}
              </i>
            )}
            {multi && <i>{card.parts.length} parts</i>}
            {kindChip && <i>{kindChip}</i>}
            {card.attributes?.role && (
              <i class="acc-tag" data-accent-tag="1">
                {card.attributes.role}
              </i>
            )}
            {props.groupLabel && !props.hideGroupChip && !props.isArrangeMode && (
              <i class="chip-action">
                <span>{props.groupLabel}</span>
                {!props.readOnly && (
                  <button
                    type="button"
                    class="chip-x"
                    data-remove-group="1"
                    title={`Remove from group “${props.groupLabel}”`}
                    aria-label="Remove from group"
                    onClick={() => props.onRemoveFromGroup(card.id)}
                  >
                    ×
                  </button>
                )}
              </i>
            )}
            {themes.map(w => (
              <i key={`t:${w}`} class="sh">
                {w}
              </i>
            ))}
            {agreements.map(w => (
              <i key={`a:${w}`} class="sh">
                {w}
              </i>
            ))}
            {divergences.map(w => (
              <i key={`d:${w}`} class="tn">
                {w}
              </i>
            ))}
            {unresolved.map(w => (
              <i key={`u:${w}`} class="tn">
                {w}
              </i>
            ))}
            {card.summaryPinned && !activeLens && <i>edited</i>}
            {card.status === 'offline' && !activeLens && <i class="tn">offline</i>}
          </div>

          <p
            class="syn selectable"
            onDblClick={e => {
              if (props.readOnly || props.isArrangeMode || activeLens || props.isEditingSummary) return;
              e.stopPropagation();
              props.onStartEditSummary(card.id);
            }}
          >
            {props.isEditingSummary && !activeLens ? (
              <div class="edit-ta-wrap">
                <textarea
                  ref={summaryTaRef}
                  class="synta"
                  data-s="1"
                  rows={3}
                  defaultValue={card.summary}
                  onKeyDown={e => {
                    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                      if (e.isComposing || e.keyCode === 229) return;
                      e.preventDefault();
                      e.currentTarget.blur();
                    } else if (e.key === 'Escape') {
                      e.preventDefault();
                      e.stopPropagation();
                      summaryCancelledRef.current = true;
                      props.onCancelEditSummary();
                    }
                  }}
                  onBlur={e => {
                    if (summaryCancelledRef.current) {
                      summaryCancelledRef.current = false;
                      return;
                    }
                    props.onCommitEditSummary(card.id, e.currentTarget.value);
                  }}
                />
                <div class="edit-done-row">
                  <button
                    type="button"
                    class="edit-done-btn"
                    data-edit-done="summary"
                    title={`Done editing summary (${fmtMod('Enter')})`}
                    onPointerDown={e => {
                      e.preventDefault();
                      summaryTaRef.current?.blur();
                    }}
                  >
                    <Icon name="check" size={13} /> Done
                  </button>
                </div>
              </div>
            ) : showSentenceAttributions ? (
              sentences.map((sent, idx) => (
                <span key={idx}>
                  <span
                    class={`ss${props.highlightedSentence === idx ? ' on' : ''}`}
                    data-k={idx}
                    onClick={() => props.onToggleSentence(card.id, idx)}
                  >
                    {sent}
                  </span>{' '}
                </span>
              ))
            ) : (
              displaySummary
            )}
          </p>

          {activeLens && (
            <div class="lens-body selectable">
              {level === 2 && <MarkdownView text={activeLens.body} className="lens-prose" />}
              {activeLens.keyPoints && activeLens.keyPoints.length > 0 && (
                <ul class="lens-points">
                  {activeLens.keyPoints.map((pt, i) => (
                    <li key={i}>{pt}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {level === 1 && props.highlightedSentence !== null && activePartIds.size > 0 && (
            <div class="from">
              from:{' '}
              {card.parts
                .filter(p => activePartIds.has(p.id))
                .map(p => `\u201c${p.text.slice(0, 42)}\u2026\u201d`)
                .join(', ')}
            </div>
          )}

          {!activeLens &&
            level === 2 &&
            card.parts.map((part, idx) => {
              const showEditor =
                !props.readOnly &&
                !props.isArrangeMode &&
                (editingPartIdx === idx || !part.text.trim());
              if (!showEditor) {
                return (
                  <div
                    key={part.id}
                    class={`viewer-part-prose card-md-preview selectable${activePartIds.has(part.id) ? ' hl' : ''}`}
                    data-card-prose={card.id}
                    data-part-idx={idx}
                    title={props.readOnly || props.isArrangeMode ? undefined : 'Click to edit card'}
                    onPointerDown={e => {
                      if (!props.readOnly && !props.isArrangeMode) e.stopPropagation();
                    }}
                    onClick={e => {
                      if (props.readOnly || props.isArrangeMode) return;
                      const target = e.target as HTMLElement | null;
                      if (target?.closest('a, input, label.md-task-label, button')) return;
                      const sel = window.getSelection()?.toString();
                      if (sel && sel.length > 0) return;
                      e.stopPropagation();
                      setEditingPartIdx(idx);
                      window.setTimeout(() => {
                        const ta = elRef.current?.querySelector<HTMLTextAreaElement>(
                          `textarea[data-card-id="${card.id}"][data-i="${idx}"]`
                        );
                        if (ta) {
                          ta.focus();
                          ta.selectionStart = ta.selectionEnd = ta.value.length;
                        }
                      }, 0);
                    }}
                  >
                    {!props.readOnly && !props.isArrangeMode && (
                      <span class="card-md-edit-hint" aria-hidden="true">
                        <Icon name="edit" size={11} /> Edit
                      </span>
                    )}
                    <MarkdownView
                      text={part.text}
                      onToggleTask={
                        props.readOnly || props.isArrangeMode
                          ? undefined
                          : lineIdx => {
                              const next = toggleMarkdownTaskLine(part.text, lineIdx);
                              if (next !== part.text) {
                                props.onPartTextChange(card.id, idx, next);
                                props.onPartTextBlur(card.id);
                              }
                            }
                      }
                    />
                  </div>
                );
              }
              return (
                <div key={part.id} class="edit-ta-wrap">
                  <textarea
                    data-i={idx}
                    data-card-id={card.id}
                    placeholder="Write your idea…"
                    class={activePartIds.has(part.id) ? 'hl' : undefined}
                    rows={2}
                    readOnly={props.isArrangeMode}
                    value={part.text}
                    onFocus={() => setEditingPartIdx(idx)}
                    onInput={e => {
                      props.onPartTextChange(card.id, idx, e.currentTarget.value);
                    }}
                    onKeyDown={e => {
                      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                        if (e.isComposing || e.keyCode === 229) return;
                        e.preventDefault();
                        e.currentTarget.blur();
                      }
                    }}
                    onBlur={() => {
                      setEditingPartIdx(cur => (cur === idx ? null : cur));
                      props.onPartTextBlur(card.id);
                    }}
                  />
                  {!props.isArrangeMode && editingPartIdx === idx && (
                    <div class="edit-done-row">
                      <span class="edit-md-hint">Markdown · {fmtMod('Enter')}</span>
                      <button
                        type="button"
                        class="edit-done-btn"
                        data-edit-done="part"
                        title={`Finish editing and abstract (${fmtMod('Enter')})`}
                        onPointerDown={e => {
                          e.preventDefault();
                          if (document.activeElement instanceof HTMLElement) {
                            document.activeElement.blur();
                          }
                        }}
                      >
                        <Icon name="check" size={13} /> Done
                      </button>
                    </div>
                  )}
                </div>
              );
            })}

          {/* Persisted Collapsible Child Branch toggle */}
          {props.branchChildCount > 0 && (
            <button
              type="button"
              class="branch-pill"
              data-branch-toggle="1"
              onClick={() => props.onToggleBranchCollapse(card.id)}
            >
              {card.branchCollapsed
                ? `↳ ${props.branchChildCount} folded (expand)`
                : `Hide ${props.branchChildCount} ${props.branchChildCount === 1 ? 'branch' : 'branches'}`}
            </button>
          )}

          {/* Subtle right-edge resize handle */}
          {!props.readOnly && !props.isArrangeMode && (
            <div
              class="resize-edge"
              data-resize-handle="1"
              title="Drag to resize card width"
              onPointerDown={e => props.onResizePointerDown(e as unknown as PointerEvent, card)}
            />
          )}
        </>
      )}
    </div>
  );
}

void h;
