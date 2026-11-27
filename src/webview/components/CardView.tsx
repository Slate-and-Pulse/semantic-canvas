import { h } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { splitSentences } from '../../shared/parsers';
import { Card, UnfoldMode } from '../../shared/schema';
import { Icon } from '../icons';
import { DEFAULT_CARD_WIDTH } from '../layout';

export interface CardViewProps {
  card: Card;
  level: 0 | 1 | 2;
  scale: number;
  zIndex: number;
  isBusy: boolean;
  isImageBusy: boolean;
  isDragging: boolean;
  isDropTarget: boolean;
  isGliding: boolean;
  isHiddenByGroup: boolean;
  isEditingSummary: boolean;
  activeMenu: false | 'unfold' | 'parts';
  highlightedSentence: number | null;
  hasBackHistory: boolean;
  onMeasureHeight: (cardId: string, height: number) => void;
  onHoverChange: (cardId: string | null) => void;
  onCardPointerDown: (e: PointerEvent, card: Card) => void;
  onOpenSource: (card: Card) => void;
  onToggleSentence: (cardId: string, sentenceIndex: number) => void;
  onStartEditSummary: (cardId: string) => void;
  onCommitEditSummary: (cardId: string, value: string) => void;
  onRegenerate: (cardId: string) => void;
  onDelete: (cardId: string) => void;
  onToggleUnfoldMenu: (cardId: string) => void;
  onSelectUnfoldMode: (cardId: string, mode: UnfoldMode, count?: number) => void;
  onReverse: (cardId: string) => void;
  onGenerateImage: (cardId: string) => void;
  onBack: (cardId: string) => void;
  onOriginals: (cardId: string) => void;
  onPartTextChange: (cardId: string, partIndex: number, text: string) => void;
  onPartTextBlur: (cardId: string) => void;
}

function autoGrow(el: HTMLTextAreaElement | null) {
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight}px`;
}

export function CardView(props: CardViewProps) {
  const { card, level, scale } = props;
  const elRef = useRef<HTMLDivElement | null>(null);
  const summaryTaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = elRef.current;
    if (!el) return;
    props.onMeasureHeight(card.id, el.offsetHeight);
    el.querySelectorAll('textarea').forEach(ta => autoGrow(ta as HTMLTextAreaElement));
  });

  useEffect(() => {
    if (props.isEditingSummary && summaryTaRef.current) {
      const ta = summaryTaRef.current;
      autoGrow(ta);
      ta.focus();
      ta.selectionStart = ta.value.length;
    }
  }, [props.isEditingSummary]);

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
    props.isBusy ? 'busy' : '',
    props.isDragging ? 'drag' : '',
    props.isDropTarget ? 'target' : '',
    props.isGliding ? 'glide' : '',
    props.isHiddenByGroup ? 'gh' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const displayTitle = card.title || '…';
  const displaySummary = props.isBusy ? 'Reasoning…' : card.summary || '';
  const sentences = splitSentences(displaySummary);
  const showSentenceAttributions = !props.isBusy && multi && attributions.length > 0;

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
      : card.kind === 'unfold'
        ? card.unfoldMeta?.itemKind || 'unfold'
        : card.kind !== 'note'
          ? card.kind
          : null;

  return (
    <div
      ref={elRef}
      class={classes}
      data-id={card.id}
      data-l={level}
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
        <div class="lab" style={{ fontSize: `${Math.min(18 / scale, 60).toFixed(1)}px` }}>
          {card.svg && (
            <img
              class="th0"
              alt=""
              src={card.svg}
              style={{ width: `${Math.min(84 / scale, 220).toFixed(0)}px` }}
            />
          )}
          {displayTitle}
        </div>
      ) : (
        <>
          <div class="hd">
            <Icon name="grip" />
            <span class="ttl" title={displayTitle}>
              {displayTitle}
            </span>
            <button
              type="button"
              data-a="edit"
              title="Edit summary"
              onClick={() => props.onStartEditSummary(card.id)}
            >
              <Icon name="edit" />
            </button>
            <button
              type="button"
              data-a="redo"
              title="Regenerate"
              onClick={() => props.onRegenerate(card.id)}
            >
              <Icon name="redo" />
            </button>
            <button
              type="button"
              data-a="del"
              title="Delete"
              onClick={() => props.onDelete(card.id)}
            >
              <Icon name="x" />
            </button>
          </div>

          <div class="act">
            <button
              type="button"
              data-a="unfold"
              onClick={() => props.onToggleUnfoldMenu(card.id)}
            >
              <Icon name="unfold" />
              Unfold
            </button>
            <button
              type="button"
              data-a="reverse"
              onClick={() => props.onReverse(card.id)}
            >
              <Icon name="reverse" />
              Reverse
            </button>
            <button
              type="button"
              data-a="image"
              onClick={() => props.onGenerateImage(card.id)}
            >
              <Icon name="image" />
              Image
            </button>
            {props.hasBackHistory && (
              <button
                type="button"
                data-a="back"
                onClick={() => props.onBack(card.id)}
              >
                <Icon name="back" />
                Back
              </button>
            )}
            {multi && (
              <button
                type="button"
                data-a="orig"
                onClick={() => props.onOriginals(card.id)}
              >
                <Icon name="orig" />
                Originals
              </button>
            )}
          </div>

          {props.activeMenu === 'unfold' && (
            <div class="menu">
              {(['parts', 'logic', 'terms', 'examples'] as const).map(mode => (
                <button
                  key={mode}
                  type="button"
                  data-a={`l:${mode}`}
                  onClick={() => props.onSelectUnfoldMode(card.id, mode)}
                >
                  <Icon name={mode} />
                  {mode[0].toUpperCase() + mode.slice(1)}
                </button>
              ))}
            </div>
          )}

          {props.activeMenu === 'parts' && (
            <div class="menu">
              <Icon name="parts" /> Parts:
              {[2, 3, 4].map(n => (
                <button
                  key={n}
                  type="button"
                  data-a={`p${n}`}
                  onClick={() => props.onSelectUnfoldMode(card.id, 'parts', n)}
                >
                  {n}
                </button>
              ))}
            </div>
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
            {multi && <i>{card.parts.length} notes</i>}
            {kindChip && <i>{kindChip}</i>}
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
            {card.summaryPinned && <i>edited</i>}
            {card.status === 'offline' && <i class="tn">offline</i>}
          </div>

          <p class="syn">
            {props.isEditingSummary ? (
              <textarea
                ref={summaryTaRef}
                class="synta"
                data-s="1"
                rows={3}
                defaultValue={card.summary}
                onInput={e => autoGrow(e.currentTarget)}
                onBlur={e => props.onCommitEditSummary(card.id, e.currentTarget.value)}
              />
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

          {level === 1 && props.highlightedSentence !== null && activePartIds.size > 0 && (
            <div class="from">
              from:{' '}
              {card.parts
                .filter(p => activePartIds.has(p.id))
                .map(p => `\u201c${p.text.slice(0, 42)}\u2026\u201d`)
                .join(', ')}
            </div>
          )}

          {level === 2 &&
            card.parts.map((part, idx) => (
              <textarea
                key={part.id}
                data-i={idx}
                data-card-id={card.id}
                class={activePartIds.has(part.id) ? 'hl' : undefined}
                rows={2}
                placeholder="Write here"
                value={part.text}
                onInput={e => {
                  autoGrow(e.currentTarget);
                  props.onPartTextChange(card.id, idx, e.currentTarget.value);
                }}
                onBlur={() => props.onPartTextBlur(card.id)}
              />
            ))}
        </>
      )}
    </div>
  );
}

void h;
