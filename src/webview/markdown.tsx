import { ComponentChildren, h } from 'preact';

const INLINE_RE =
  /(`[^`\n]+`|\*\*[^*\n]+\*\*|__[^_\n]+__|~~[^~\n]+~~|\*[^*\n]+\*|_[^_\n]+_|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\))/g;

const TASK_LINE_RE = /^(\s*[-*+]\s+)\[([ xX])\](\s+.*)$/;

/**
 * Pure helper: toggles a Markdown task checkbox (`- [ ]` <-> `- [x]`) on the
 * specified 0-based line index, preserving indentation and bullet style.
 */
export function toggleMarkdownTaskLine(text: string, lineIndex: number): string {
  const lines = (text || '').replace(/\r\n/g, '\n').split('\n');
  if (lineIndex < 0 || lineIndex >= lines.length) return text;
  const m = lines[lineIndex].match(TASK_LINE_RE);
  if (!m) return text;
  const nextMark = m[2].toLowerCase() === 'x' ? ' ' : 'x';
  lines[lineIndex] = `${m[1]}[${nextMark}]${m[3]}`;
  return lines.join('\n');
}

export function renderInlineMarkdown(
  text: string,
  onOpenLink?: (url: string) => void
): ComponentChildren[] {
  const out: ComponentChildren[] = [];
  let lastIndex = 0;
  let key = 0;
  INLINE_RE.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = INLINE_RE.exec(text)) !== null) {
    if (match.index > lastIndex) {
      out.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('`') && token.endsWith('`')) {
      out.push(<code key={key++}>{token.slice(1, -1)}</code>);
    } else if (
      (token.startsWith('**') && token.endsWith('**')) ||
      (token.startsWith('__') && token.endsWith('__'))
    ) {
      out.push(<strong key={key++}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith('~~') && token.endsWith('~~')) {
      out.push(<del key={key++}>{token.slice(2, -2)}</del>);
    } else if (
      (token.startsWith('*') && token.endsWith('*')) ||
      (token.startsWith('_') && token.endsWith('_'))
    ) {
      out.push(<em key={key++}>{token.slice(1, -1)}</em>);
    } else if (match[2] && match[3]) {
      const label = match[2];
      const href = match[3];
      out.push(
        <a
          key={key++}
          href={href}
          onClick={e => {
            e.preventDefault();
            e.stopPropagation();
            if (onOpenLink) onOpenLink(href);
          }}
        >
          {label}
        </a>
      );
    } else {
      out.push(token);
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    out.push(text.slice(lastIndex));
  }
  return out;
}

export interface MarkdownViewProps {
  text: string;
  className?: string;
  onOpenLink?: (url: string) => void;
  onToggleTask?: (lineIndex: number) => void;
}

/**
 * Zero-dependency, XSS-safe Markdown renderer (pure Preact VNodes, no innerHTML).
 * Supports headings, fenced code blocks, horizontal rules, interactive task checklists,
 * bullet/numbered lists, blockquotes, bold, italic, strikethrough, inline code, and safe http(s) links.
 */
export function MarkdownView({ text, className, onOpenLink, onToggleTask }: MarkdownViewProps) {
  const lines = (text || '').replace(/\r\n/g, '\n').split('\n');
  const blocks: ComponentChildren[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i += 1;
      continue;
    }

    // Fenced code block
    const fence = line.match(/^\s*```/);
    if (fence) {
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !/^\s*```/.test(lines[i])) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push(
        <pre key={key++} class="md-pre">
          <code>{codeLines.join('\n')}</code>
        </pre>
      );
      continue;
    }

    // Horizontal rule
    if (/^\s*(?:---+|\*\*\*+|___+)\s*$/.test(line)) {
      blocks.push(<hr key={key++} class="md-hr" />);
      i += 1;
      continue;
    }

    // Heading
    const heading = line.match(/^(#{1,4})\s+(.+)$/);
    if (heading) {
      const level = heading[1].length;
      const content = renderInlineMarkdown(heading[2].trim(), onOpenLink);
      if (level === 1) blocks.push(<h3 key={key++} class="md-h">{content}</h3>);
      else if (level === 2) blocks.push(<h4 key={key++} class="md-h">{content}</h4>);
      else blocks.push(<h5 key={key++} class="md-h">{content}</h5>);
      i += 1;
      continue;
    }

    // Blockquote
    if (/^\s*>\s?/.test(line)) {
      const qLines: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        qLines.push(lines[i].replace(/^\s*>\s?/, ''));
        i += 1;
      }
      blocks.push(
        <blockquote key={key++} class="md-quote">
          {renderInlineMarkdown(qLines.join(' '), onOpenLink)}
        </blockquote>
      );
      continue;
    }

    // Unordered list (including Markdown task checklists `- [ ]` / `- [x]`)
    if (/^\s*[-*+]\s+/.test(line)) {
      const items: ComponentChildren[] = [];
      let hasTasks = false;
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        const lineIdx = i;
        const taskMatch = lines[i].match(TASK_LINE_RE);
        if (taskMatch) {
          hasTasks = true;
          const checked = taskMatch[2].toLowerCase() === 'x';
          const itemText = taskMatch[3].trim();
          items.push(
            <li key={items.length} class={`md-task-item${checked ? ' done' : ''}`}>
              <label
                class="md-task-label"
                onPointerDown={e => e.stopPropagation()}
                onClick={e => e.stopPropagation()}
              >
                <input
                  type="checkbox"
                  class="md-task-cb"
                  checked={checked}
                  disabled={!onToggleTask}
                  data-task-line={lineIdx}
                  onChange={() => onToggleTask?.(lineIdx)}
                />
                <span class="md-task-text">{renderInlineMarkdown(itemText, onOpenLink)}</span>
              </label>
            </li>
          );
        } else {
          const itemText = lines[i].replace(/^\s*[-*+]\s+/, '');
          items.push(<li key={items.length}>{renderInlineMarkdown(itemText, onOpenLink)}</li>);
        }
        i += 1;
      }
      blocks.push(
        <ul key={key++} class={hasTasks ? 'md-list md-task-list' : 'md-list'}>
          {items}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: ComponentChildren[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        const itemText = lines[i].replace(/^\s*\d+[.)]\s+/, '');
        items.push(<li key={items.length}>{renderInlineMarkdown(itemText, onOpenLink)}</li>);
        i += 1;
      }
      blocks.push(<ol key={key++} class="md-list">{items}</ol>);
      continue;
    }

    // Paragraph (coalesce consecutive plain lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^\s*(```|#{1,4}\s+|>\s?|[-*+]\s+|\d+[.)]\s+|(?:---+|\*\*\*+|___+)\s*$)/.test(lines[i])
    ) {
      paraLines.push(lines[i]);
      i += 1;
    }
    blocks.push(
      <p key={key++} class="md-p">
        {renderInlineMarkdown(paraLines.join(' '), onOpenLink)}
      </p>
    );
  }

  return <div class={className ? `md-view ${className}` : 'md-view'}>{blocks}</div>;
}

void h;
