import { h } from 'preact';
import { useState } from 'preact/hooks';
import { Card } from '../../shared/schema';
import { Icon } from '../icons';
import { MarkdownView } from '../markdown';

export interface ReaderModalProps {
  card: Card;
  activeLensIndex: number;
  readOnly?: boolean;
  onSelectLensIndex: (idx: number) => void;
  onOpenSource: (card: Card) => void;
  onCopyText: (text: string) => void;
  onTitleCommit: (cardId: string, value: string) => void;
  onContinueDraft: (cardId: string) => void;
  onOpenThread: (cardId: string) => void;
  onPartTextChange: (cardId: string, partIndex: number, text: string) => void;
  onPartTextBlur: (cardId: string) => void;
  onClose: () => void;
}

const MIN_FONT = 14;
const MAX_FONT = 26;
const DEFAULT_FONT = 18;

export function ReaderModal({
  card,
  activeLensIndex,
  readOnly,
  onSelectLensIndex,
  onOpenSource,
  onCopyText,
  onTitleCommit,
  onContinueDraft,
  onOpenThread,
  onPartTextChange,
  onPartTextBlur,
  onClose,
}: ReaderModalProps) {
  const [fontSize, setFontSize] = useState<number>(DEFAULT_FONT);
  const [titleDraft, setTitleDraft] = useState<string>(card.title || '');

  const lenses = card.lenses || [];
  const clampedIdx = Math.max(0, Math.min(activeLensIndex, lenses.length));
  const activeLens = clampedIdx > 0 ? lenses[clampedIdx - 1] : null;

  const title = activeLens ? activeLens.title : card.title || 'Note';
  const summary = activeLens ? activeLens.summary : card.summary;

  const fullCopyText = activeLens
    ? [
        `# ${activeLens.title} (${activeLens.label})`,
        activeLens.summary,
        activeLens.body,
        ...(activeLens.keyPoints?.length
          ? ['', ...activeLens.keyPoints.map(k => `- ${k}`)]
          : []),
      ]
        .filter(Boolean)
        .join('\n\n')
    : [
        `# ${card.title}`,
        card.summary ? `> ${card.summary}` : '',
        ...card.parts.map(p => p.text),
      ]
        .filter(Boolean)
        .join('\n\n');

  return (
    <div
      class="sheet-backdrop"
      id="reader-backdrop"
      onPointerDown={e => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        class="reader-sheet"
        id="reader-sheet"
        role="dialog"
        aria-label="Comfortable reader"
        style={{ '--reader-fs': `${fontSize}px` } as Record<string, string>}
      >
        <div class="reader-hd">
          <div class="reader-title-wrap">
            {activeLens || readOnly ? (
              <h2>{title}</h2>
            ) : (
              <input
                class="reader-title-input"
                data-reader-title="1"
                value={titleDraft}
                placeholder="Card title"
                onInput={e => setTitleDraft(e.currentTarget.value)}
                onBlur={() => onTitleCommit(card.id, titleDraft)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    if (e.isComposing || e.keyCode === 229) return;
                    e.preventDefault();
                    e.currentTarget.blur();
                  }
                }}
              />
            )}
            {card.source && (
              <a
                class="reader-source"
                href={card.source.type === 'url' ? card.source.uri : undefined}
                onClick={e => {
                  e.preventDefault();
                  onOpenSource(card);
                }}
              >
                {card.source.title || card.source.uri}
              </a>
            )}
          </div>
          <div class="reader-hd-actions">
            <div class="reader-font-ctl" aria-label="Reading text size">
              <button
                type="button"
                data-reader-fs-dec="1"
                title="Decrease text size"
                disabled={fontSize <= MIN_FONT}
                onClick={() => setFontSize(s => Math.max(MIN_FONT, s - 2))}
              >
                A&minus;
              </button>
              <span class="reader-fs-val">{fontSize}px</span>
              <button
                type="button"
                data-reader-fs-inc="1"
                title="Increase text size"
                disabled={fontSize >= MAX_FONT}
                onClick={() => setFontSize(s => Math.min(MAX_FONT, s + 2))}
              >
                A+
              </button>
            </div>
            {!activeLens && !readOnly && (
              <>
                <button
                  type="button"
                  data-reader-continue="1"
                  title="Continue writing from here"
                  onClick={() => {
                    onClose();
                    onContinueDraft(card.id);
                  }}
                >
                  <Icon name="continue" size={14} /> Continue
                </button>
                <button
                  type="button"
                  data-reader-thread="1"
                  title="Ask or debate this note"
                  onClick={() => {
                    onClose();
                    onOpenThread(card.id);
                  }}
                >
                  <Icon name="chat" size={14} /> Ask
                </button>
              </>
            )}
            <button
              type="button"
              data-reader-copy="1"
              title="Copy text"
              onClick={() => onCopyText(fullCopyText)}
            >
              <Icon name="copy" size={14} /> Copy
            </button>
            <button
              type="button"
              class="reader-close"
              data-reader-close="1"
              aria-label="Close reader (Esc)"
              onClick={onClose}
            >
              <Icon name="x" size={16} />
            </button>
          </div>
        </div>

        {lenses.length > 0 && (
          <div class="reader-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={clampedIdx === 0}
              class={clampedIdx === 0 ? 'active' : undefined}
              onClick={() => onSelectLensIndex(0)}
            >
              Original
            </button>
            {lenses.map((ln, idx) => (
              <button
                key={ln.id}
                type="button"
                role="tab"
                aria-selected={clampedIdx === idx + 1}
                class={clampedIdx === idx + 1 ? 'active' : undefined}
                onClick={() => onSelectLensIndex(idx + 1)}
              >
                {ln.label}
              </button>
            ))}
          </div>
        )}

        <div class="reader-body">
          {summary && <blockquote class="reader-summary">{summary}</blockquote>}

          {activeLens ? (
            <div class="reader-prose">
              <MarkdownView text={activeLens.body} />
              {activeLens.keyPoints && activeLens.keyPoints.length > 0 && (
                <ul class="reader-points">
                  {activeLens.keyPoints.map((pt, i) => (
                    <li key={i}>{pt}</li>
                  ))}
                </ul>
              )}
            </div>
          ) : readOnly ? (
            <div class="reader-prose">
              {card.parts.map(part => (
                <MarkdownView key={part.id} text={part.text} />
              ))}
            </div>
          ) : (
            <div class="reader-parts">
              {card.parts.map((part, idx) => (
                <textarea
                  key={part.id}
                  class="reader-textarea"
                  data-reader-part={idx}
                  placeholder="Write your idea…"
                  rows={Math.max(4, Math.min(18, Math.ceil(part.text.length / 64) + 1))}
                  value={part.text}
                  onInput={e => onPartTextChange(card.id, idx, e.currentTarget.value)}
                  onBlur={() => onPartTextBlur(card.id)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

void h;
