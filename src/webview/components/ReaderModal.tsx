import { h } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Card } from '../../shared/schema';
import { Icon } from '../icons';
import { MarkdownView, toggleMarkdownTaskLine } from '../markdown';
import { fmtMod } from '../shortcuts';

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

type EditorViewMode = 'write' | 'preview' | 'split';
type FormatKind = 'heading' | 'bold' | 'italic' | 'bullet' | 'task' | 'quote' | 'code';

const MIN_FONT = 14;
const MAX_FONT = 26;
const DEFAULT_FONT = 18;

function applyMarkdownFormatToText(
  text: string,
  start: number,
  end: number,
  kind: FormatKind
): { next: string; selStart: number; selEnd: number } {
  const before = text.slice(0, start);
  const selected = text.slice(start, end);
  const after = text.slice(end);

  if (kind === 'bold' || kind === 'italic' || kind === 'code') {
    const marker = kind === 'bold' ? '**' : kind === 'italic' ? '*' : '`';
    const placeholder = kind === 'bold' ? 'bold text' : kind === 'italic' ? 'italic text' : 'code';
    const body = selected || placeholder;
    const next = `${before}${marker}${body}${marker}${after}`;
    return {
      next,
      selStart: start + marker.length,
      selEnd: start + marker.length + body.length,
    };
  }

  const prefix =
    kind === 'heading'
      ? '## '
      : kind === 'bullet'
        ? '- '
        : kind === 'task'
          ? '- [ ] '
          : '> ';

  const lineStart = before.lastIndexOf('\n') + 1;
  const linePrefix = text.slice(lineStart, start);
  const blockEndOffset = after.indexOf('\n');
  const blockEnd = blockEndOffset === -1 ? text.length : end + blockEndOffset;
  const block = text.slice(lineStart, blockEnd);
  const lines = block.split('\n');
  const formatted = lines
    .map(line => (line.startsWith(prefix) ? line.slice(prefix.length) : `${prefix}${line}`))
    .join('\n');
  const next = `${text.slice(0, lineStart)}${formatted}${text.slice(blockEnd)}`;
  const delta = formatted.length - block.length;
  return {
    next,
    selStart: Math.max(lineStart, start + (linePrefix.length === 0 ? prefix.length : 0)),
    selEnd: Math.max(lineStart, end + delta),
  };
}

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
  const isBlankCard = !card.parts.some(p => p.text.trim().length > 0);
  const [fontSize, setFontSize] = useState<number>(DEFAULT_FONT);
  const [titleDraft, setTitleDraft] = useState<string>(card.title || '');
  const [viewMode, setViewMode] = useState<EditorViewMode>(() =>
    readOnly ? 'preview' : isBlankCard ? 'write' : 'preview'
  );
  const [activePartIdx, setActivePartIdx] = useState<number>(0);
  const textareaRefs = useRef<Array<HTMLTextAreaElement | null>>([]);
  const titleDraftRef = useRef(titleDraft);
  titleDraftRef.current = titleDraft;
  const committedTitleRef = useRef(card.title || '');
  const partDirtyRef = useRef(false);
  const closedCleanlyRef = useRef(false);

  useEffect(() => {
    setTitleDraft(card.title || '');
    committedTitleRef.current = card.title || '';
  }, [card.id, card.title]);

  const lenses = card.lenses || [];
  const clampedIdx = Math.max(0, Math.min(activeLensIndex, lenses.length));
  const activeLens = clampedIdx > 0 ? lenses[clampedIdx - 1] : null;
  const canEdit = !readOnly && !activeLens;
  const canEditRef = useRef(canEdit);
  canEditRef.current = canEdit;
  const effectiveMode: EditorViewMode = canEdit ? viewMode : 'preview';

  const commitPendingEdits = () => {
    if (!canEditRef.current) return;
    if (titleDraftRef.current !== committedTitleRef.current) {
      committedTitleRef.current = titleDraftRef.current;
      onTitleCommit(card.id, titleDraftRef.current);
    }
    if (partDirtyRef.current) {
      partDirtyRef.current = false;
      onPartTextBlur(card.id);
    }
  };

  // Ensure Esc or external unmounts never silently drop dirty title or prose edits
  useEffect(() => {
    return () => {
      if (!closedCleanlyRef.current) {
        commitPendingEdits();
      }
    };
  }, [card.id]);

  const handleClose = () => {
    closedCleanlyRef.current = true;
    commitPendingEdits();
    onClose();
  };

  const title = activeLens ? activeLens.title : card.title || 'Card';
  const summary = activeLens ? activeLens.summary : card.summary;

  const combinedBody = activeLens
    ? activeLens.body || ''
    : card.parts.map(p => p.text).join('\n\n');
  const wordCount = combinedBody.trim() ? combinedBody.trim().split(/\s+/).length : 0;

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

  const handleFormat = (kind: FormatKind) => {
    if (!canEdit) return;
    const idx = Math.min(activePartIdx, Math.max(0, card.parts.length - 1));
    const part = card.parts[idx];
    if (!part) return;
    const ta = textareaRefs.current[idx];
    const start = ta ? ta.selectionStart : part.text.length;
    const end = ta ? ta.selectionEnd : part.text.length;
    const { next, selStart, selEnd } = applyMarkdownFormatToText(part.text, start, end, kind);
    partDirtyRef.current = true;
    onPartTextChange(card.id, idx, next);
    window.setTimeout(() => {
      const target = textareaRefs.current[idx];
      if (target) {
        target.focus();
        target.setSelectionRange(selStart, selEnd);
      }
    }, 0);
  };

  const handleTextareaKeyDown = (e: KeyboardEvent, idx: number) => {
    setActivePartIdx(idx);
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      if (e.isComposing || e.keyCode === 229) return;
      e.preventDefault();
      handleClose();
      return;
    }
    if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey) {
      const lower = e.key.toLowerCase();
      if (lower === 'b') {
        e.preventDefault();
        handleFormat('bold');
      } else if (lower === 'i') {
        e.preventDefault();
        handleFormat('italic');
      }
    }
  };

  const enterWriteMode = () => {
    if (!canEdit) return;
    setViewMode('write');
    window.setTimeout(() => {
      const ta = textareaRefs.current[activePartIdx] || textareaRefs.current[0];
      if (ta) {
        ta.focus();
        ta.selectionStart = ta.selectionEnd = ta.value.length;
      }
    }, 0);
  };

  return (
    <div
      class="sheet-backdrop"
      id="reader-backdrop"
      onPointerDown={e => {
        e.stopPropagation();
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        class={`reader-sheet${effectiveMode === 'split' ? ' reader-split' : ''}`}
        id="reader-sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Card Editor and Reader"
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
                placeholder="Card title…"
                aria-label="Card title"
                onInput={e => setTitleDraft(e.currentTarget.value)}
                onBlur={() => {
                  if (titleDraftRef.current !== committedTitleRef.current) {
                    committedTitleRef.current = titleDraftRef.current;
                    onTitleCommit(card.id, titleDraftRef.current);
                  }
                }}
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
            {canEdit && (
              <div class="reader-mode-switch" role="tablist" aria-label="Editor view mode">
                <button
                  type="button"
                  role="tab"
                  aria-selected={effectiveMode === 'write'}
                  data-reader-mode="write"
                  class={effectiveMode === 'write' ? 'active' : undefined}
                  onPointerDown={e => e.preventDefault()}
                  onClick={enterWriteMode}
                >
                  Write
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={effectiveMode === 'preview'}
                  data-reader-mode="preview"
                  class={effectiveMode === 'preview' ? 'active' : undefined}
                  onPointerDown={e => e.preventDefault()}
                  onClick={() => {
                    if (partDirtyRef.current) {
                      partDirtyRef.current = false;
                      onPartTextBlur(card.id);
                    }
                    setViewMode('preview');
                  }}
                >
                  Preview
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={effectiveMode === 'split'}
                  data-reader-mode="split"
                  class={`reader-split-btn${effectiveMode === 'split' ? ' active' : ''}`}
                  onPointerDown={e => e.preventDefault()}
                  onClick={() => setViewMode('split')}
                >
                  Split
                </button>
              </div>
            )}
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
            {canEdit && (
              <>
                <button
                  type="button"
                  data-reader-continue="1"
                  title="Continue writing from here"
                  onClick={() => {
                    handleClose();
                    onContinueDraft(card.id);
                  }}
                >
                  <Icon name="continue" size={14} /> Continue
                </button>
                <button
                  type="button"
                  data-reader-thread="1"
                  title="Ask or debate this card"
                  onClick={() => {
                    handleClose();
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
              aria-label="Close Card Editor (Esc)"
              onPointerDown={e => e.preventDefault()}
              onClick={handleClose}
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

        {canEdit && (effectiveMode === 'write' || effectiveMode === 'split') && (
          <div class="reader-fmt-bar" role="toolbar" aria-label="Markdown formatting">
            <button
              type="button"
              data-md-fmt="heading"
              title="Heading (## )"
              onPointerDown={e => e.preventDefault()}
              onClick={() => handleFormat('heading')}
            >
              H2
            </button>
            <button
              type="button"
              data-md-fmt="bold"
              title={`Bold (${fmtMod('B')})`}
              onPointerDown={e => e.preventDefault()}
              onClick={() => handleFormat('bold')}
            >
              <strong>B</strong>
            </button>
            <button
              type="button"
              data-md-fmt="italic"
              title={`Italic (${fmtMod('I')})`}
              onPointerDown={e => e.preventDefault()}
              onClick={() => handleFormat('italic')}
            >
              <em>I</em>
            </button>
            <button
              type="button"
              data-md-fmt="bullet"
              title="Bullet list (- )"
              onPointerDown={e => e.preventDefault()}
              onClick={() => handleFormat('bullet')}
            >
              • List
            </button>
            <button
              type="button"
              data-md-fmt="task"
              title="Checklist item (- [ ] )"
              onPointerDown={e => e.preventDefault()}
              onClick={() => handleFormat('task')}
            >
              ☑ Task
            </button>
            <button
              type="button"
              data-md-fmt="quote"
              title="Quote (> )"
              onPointerDown={e => e.preventDefault()}
              onClick={() => handleFormat('quote')}
            >
              “ Quote
            </button>
            <button
              type="button"
              data-md-fmt="code"
              title="Inline code (`code`)"
              onPointerDown={e => e.preventDefault()}
              onClick={() => handleFormat('code')}
            >
              {'</>'}
            </button>
          </div>
        )}

        <div class={`reader-body${effectiveMode === 'split' ? ' reader-body-split' : ''}`}>
          {activeLens ? (
            <div class="reader-prose-col">
              {summary && <blockquote class="reader-summary">{summary}</blockquote>}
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
            </div>
          ) : effectiveMode === 'preview' ? (
            <div class="reader-prose-col">
              {summary && <blockquote class="reader-summary">{summary}</blockquote>}
              {card.parts.some(p => p.text.trim()) ? (
                <div
                  class="reader-prose"
                  data-reader-preview="1"
                  title={canEdit ? 'Double-click to edit Markdown' : undefined}
                  onDblClick={e => {
                    if (!canEdit) return;
                    const target = e.target as HTMLElement | null;
                    if (target?.closest('a, input, label.md-task-label, button')) return;
                    enterWriteMode();
                  }}
                >
                  {card.parts.map((part, idx) => (
                    <MarkdownView
                      key={part.id}
                      text={part.text}
                      onToggleTask={
                        canEdit
                          ? lineIdx => {
                              const next = toggleMarkdownTaskLine(part.text, lineIdx);
                              if (next !== part.text) {
                                onPartTextChange(card.id, idx, next);
                                onPartTextBlur(card.id);
                              }
                            }
                          : undefined
                      }
                    />
                  ))}
                </div>
              ) : (
                <div class="reader-empty-preview">
                  <p>This card is empty.</p>
                  {canEdit && (
                    <button type="button" class="btn-primary" onClick={enterWriteMode}>
                      Start writing
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : effectiveMode === 'split' ? (
            <>
              <div class="reader-split-pane reader-split-write">
                <div class="reader-parts">
                  {card.parts.map((part, idx) => (
                    <textarea
                      key={part.id}
                      ref={el => {
                        textareaRefs.current[idx] = el;
                      }}
                      class="reader-textarea"
                      data-reader-part={idx}
                      placeholder="Write your idea… Markdown supported (**bold**, - [ ] checklist)"
                      rows={Math.max(8, Math.min(24, Math.ceil(part.text.length / 56) + 2))}
                      value={part.text}
                      onFocus={() => setActivePartIdx(idx)}
                      onInput={e => {
                        partDirtyRef.current = true;
                        onPartTextChange(card.id, idx, e.currentTarget.value);
                      }}
                      onKeyDown={e => handleTextareaKeyDown(e as unknown as KeyboardEvent, idx)}
                      onBlur={() => {
                        if (partDirtyRef.current) {
                          partDirtyRef.current = false;
                          onPartTextBlur(card.id);
                        }
                      }}
                    />
                  ))}
                </div>
              </div>
              <div class="reader-split-pane reader-split-preview" data-reader-preview="1">
                {summary && <blockquote class="reader-summary">{summary}</blockquote>}
                <div class="reader-prose">
                  {card.parts.map((part, idx) =>
                    part.text.trim() ? (
                      <MarkdownView
                        key={part.id}
                        text={part.text}
                        onToggleTask={lineIdx => {
                          const next = toggleMarkdownTaskLine(part.text, lineIdx);
                          if (next !== part.text) {
                            onPartTextChange(card.id, idx, next);
                            onPartTextBlur(card.id);
                          }
                        }}
                      />
                    ) : (
                      <p key={part.id} class="reader-preview-placeholder">
                        Live preview appears here as you write…
                      </p>
                    )
                  )}
                </div>
              </div>
            </>
          ) : (
            <div class="reader-prose-col">
              {summary && <blockquote class="reader-summary">{summary}</blockquote>}
              <div class="reader-parts">
                {card.parts.map((part, idx) => (
                  <textarea
                    key={part.id}
                    ref={el => {
                      textareaRefs.current[idx] = el;
                    }}
                    class="reader-textarea"
                    data-reader-part={idx}
                    placeholder="Write your idea… Markdown supported (**bold**, - [ ] checklist)"
                    rows={Math.max(6, Math.min(20, Math.ceil(part.text.length / 64) + 2))}
                    value={part.text}
                    onFocus={() => setActivePartIdx(idx)}
                    onInput={e => {
                      partDirtyRef.current = true;
                      onPartTextChange(card.id, idx, e.currentTarget.value);
                    }}
                    onKeyDown={e => handleTextareaKeyDown(e as unknown as KeyboardEvent, idx)}
                    onBlur={() => {
                      if (partDirtyRef.current) {
                        partDirtyRef.current = false;
                        onPartTextBlur(card.id);
                      }
                    }}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        <div class="reader-footer">
          <span class="reader-wc">
            {wordCount} {wordCount === 1 ? 'word' : 'words'}
          </span>
          <span class="reader-footer-hint">
            {canEdit
              ? effectiveMode === 'preview'
                ? 'Double-click prose to edit · Esc to close'
                : `Markdown · ${fmtMod('B')} Bold · ${fmtMod('I')} Italic · ${fmtMod('Enter')} or Esc when done`
              : 'Esc to close'}
          </span>
        </div>
      </div>
    </div>
  );
}

void h;
