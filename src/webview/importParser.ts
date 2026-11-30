export interface ParsedSection {
  level: number;
  title: string;
  text: string;
  wordCount: number;
}

export interface ParsedListItem {
  title: string;
  text: string;
  groupLabel?: string;
  checked?: boolean;
  wordCount: number;
}

export interface ParsedImportDoc {
  title: string;
  sections: ParsedSection[];
  listItems: ParsedListItem[];
  isPrimarilyList: boolean;
  totalWords: number;
  rawText: string;
}

const MAX_OUTLINE_SECTIONS = 16;
const MAX_LIST_ITEMS = 60;

function countWords(text: string): number {
  return (text.trim().match(/\S+/g) || []).length;
}

function stripInlineMarkdown(s: string): string {
  return s
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractListItemTitleAndText(firstLine: string, extraLines: string[]): { title: string; text: string } {
  const cleanFirst = firstLine.trim();
  const bodyLines = extraLines.map(l => l.trimEnd()).filter(l => l.trim().length > 0);
  const fullText = [cleanFirst, ...bodyLines].join('\n').trim();

  // 1. Bold lead-in: **Title**: rest  or  **Title** — rest  or  **Title** rest
  const boldLead = cleanFirst.match(/^\*\*([^*]{2,72})\*\*\s*(?:[:—–-]\s*)?(.*)$/);
  if (boldLead) {
    const title = stripInlineMarkdown(boldLead[1]).slice(0, 68);
    const rest = boldLead[2].trim();
    const cleanedBody = [rest, ...bodyLines].filter(Boolean).join('\n').trim();
    return { title: title || stripInlineMarkdown(cleanFirst).slice(0, 60), text: cleanedBody || fullText };
  }

  const plainFirst = stripInlineMarkdown(cleanFirst);

  // 2. Short "Title: details" or "Title — details" or "Title - details" prefix
  const sepMatch = plainFirst.match(/^([^:—–\n]{3,56}?)(?:\s*:\s+|\s+[—–-]\s+)(.+)$/);
  if (sepMatch) {
    return {
      title: sepMatch[1].trim(),
      text: [plainFirst, ...bodyLines].join('\n').trim(),
    };
  }

  // 3. Fallback: first sentence/clause truncated gracefully at a word boundary
  let title = plainFirst;
  if (title.length > 60) {
    const cut = title.slice(0, 60);
    const lastSpace = cut.lastIndexOf(' ');
    title = (lastSpace > 24 ? cut.slice(0, lastSpace) : cut).trim() + '…';
  }
  return { title: title || 'List Item', text: fullText };
}

function parseMarkdownListItems(trimmed: string): ParsedListItem[] {
  const items: ParsedListItem[] = [];
  let inFence = false;
  let currentHeading: string | undefined;
  let blockBaseIndent: number | null = null;
  let active: {
    indent: number;
    firstLine: string;
    extraLines: string[];
    groupLabel?: string;
    checked?: boolean;
  } | null = null;

  const flush = () => {
    if (!active) return;
    const { title, text } = extractListItemTitleAndText(active.firstLine, active.extraLines);
    if (text.trim()) {
      items.push({
        title,
        text,
        ...(active.groupLabel ? { groupLabel: active.groupLabel } : {}),
        ...(typeof active.checked === 'boolean' ? { checked: active.checked } : {}),
        wordCount: countWords(text),
      });
    }
    active = null;
  };

  for (const rawLine of trimmed.split(/\r?\n/)) {
    if (/^\s*```/.test(rawLine)) {
      inFence = !inFence;
      if (active) active.extraLines.push(rawLine);
      continue;
    }
    if (inFence) {
      if (active) active.extraLines.push(rawLine);
      continue;
    }

    const headingMatch = rawLine.match(/^(#{1,6})\s+(.*)/);
    if (headingMatch) {
      flush();
      blockBaseIndent = null;
      const lvl = headingMatch[1].length;
      const hTitle = stripInlineMarkdown(headingMatch[2]).slice(0, 60);
      // Treat H2..H6 as item group headings (and H1 only if there are no deeper headings yet)
      if (lvl >= 2 || !currentHeading) {
        currentHeading = hTitle || undefined;
      }
      continue;
    }

    if (!rawLine.trim()) {
      // Blank line ends list block only if next non-blank line isn't indented; keep active until we see next line
      if (active) active.extraLines.push('');
      continue;
    }

    const listMatch = rawLine.match(/^(\s*)(?:[-*+]|\d+[.)])\s+(?:\[([ xX])\]\s+)?(.+)$/);
    if (listMatch) {
      const indent = listMatch[1].replace(/\t/g, '  ').length;
      const checkChar = listMatch[2];
      const content = listMatch[3].trim();

      if (blockBaseIndent === null) {
        blockBaseIndent = indent;
      }

      if (indent <= blockBaseIndent + 1) {
        // Top-level list item in this block
        flush();
        if (items.length >= MAX_LIST_ITEMS) break;
        active = {
          indent,
          firstLine: content,
          extraLines: [],
          groupLabel: currentHeading,
          checked: typeof checkChar === 'string' ? checkChar.toLowerCase() === 'x' : undefined,
        };
      } else if (active) {
        // Nested sub-bullet belongs to active parent item
        active.extraLines.push(rawLine.trimStart());
      }
      continue;
    }

    // Non-list line: continuation if indented under active item, otherwise flush active item
    const lineIndent = (rawLine.match(/^(\s*)/)?.[1] || '').replace(/\t/g, '  ').length;
    if (active && lineIndent > active.indent) {
      active.extraLines.push(rawLine.trim());
    } else {
      flush();
      blockBaseIndent = null;
    }
  }

  flush();
  return items;
}

/**
 * Parses Markdown, HTML, or plain text into clean, navigable top-level sections.
 * Avoids shattering articles into 30–80 "(2)/(3)" micro-chunks:
 * - Groups subheadings/paragraphs under major headings (h1/h2 or lowest present heading level)
 * - Falls back to balanced chapter blocks (4–8 sections) for heading-less essays
 */
export function parseDocumentIntoSections(raw: string, fallbackName: string): ParsedImportDoc {
  const trimmed = (raw || '').trim();
  let title = '';
  const rawSections: { level: number; title: string; text: string }[] = [];
  const openSection = (level: number, heading: string) => {
    const sec = { level, title: heading, text: '' };
    rawSections.push(sec);
    return sec;
  };

  const isHtml =
    /<\s*(html|body|article|main|h[1-6]|p|div|ul|ol|li)\b/i.test(trimmed) &&
    typeof DOMParser !== 'undefined';
  const htmlListItems: ParsedListItem[] = [];

  if (isHtml) {
    const doc = new DOMParser().parseFromString(trimmed, 'text/html');
    doc
      .querySelectorAll('script,style,noscript,nav,footer,aside,header,form,svg,iframe')
      .forEach(node => node.remove());
    title = (doc.querySelector('title')?.textContent || '').trim();
    const root = doc.querySelector('article') || doc.querySelector('main') || doc.body;
    let cur = openSection(1, title || 'Overview');
    let curHtmlGroup: string | undefined;
    root?.querySelectorAll('h1,h2,h3,h4,h5,h6,p,li,pre,blockquote').forEach(node => {
      const text = (node.textContent || '').replace(/\s+/g, ' ').trim();
      if (!text) return;
      if (/^H[1-6]$/.test(node.tagName)) {
        cur = openSection(Number(node.tagName[1]), text.slice(0, 80));
        if (Number(node.tagName[1]) >= 2 || !curHtmlGroup) {
          curHtmlGroup = text.slice(0, 60);
        }
        return;
      }
      if (node.parentElement?.closest('li,blockquote,pre')) return;
      if (node.tagName === 'LI') {
        if (!node.parentElement?.closest('li') && htmlListItems.length < MAX_LIST_ITEMS) {
          const extracted = extractListItemTitleAndText(text, []);
          htmlListItems.push({
            title: extracted.title,
            text: extracted.text,
            ...(curHtmlGroup ? { groupLabel: curHtmlGroup } : {}),
            wordCount: countWords(extracted.text),
          });
        }
        if (node.querySelector('li')) return;
      }
      cur.text += (cur.text ? '\n\n' : '') + text;
    });
  } else {
    let cur = openSection(1, 'Overview');
    let inFence = false;
    for (const line of trimmed.split(/\r?\n/)) {
      if (/^\s*```/.test(line)) inFence = !inFence;
      const headingMatch = !inFence ? line.match(/^(#{1,6})\s+(.*)/) : null;
      if (headingMatch) {
        cur = openSection(
          headingMatch[1].length,
          headingMatch[2].replace(/[*_`]/g, '').trim().slice(0, 80)
        );
      } else {
        cur.text += line + '\n';
      }
    }
  }

  // Extract document title from first H1 if not already found
  if (!title) {
    title =
      rawSections.find(s => s.level === 1 && s.title && s.title !== 'Overview')?.title ||
      fallbackName ||
      trimmed.split('\n')[0].replace(/[#<>]/g, '').trim().slice(0, 60) ||
      'Imported Document';
  }

  // Drop empty sections and fold tiny stubs into previous section
  const nonEmpty: { level: number; title: string; text: string }[] = [];
  for (const s of rawSections) {
    const cleanText = s.text.trim();
    if (!cleanText) continue;
    if (cleanText.length < 40 && nonEmpty.length > 0) {
      nonEmpty[nonEmpty.length - 1].text += `\n\n${s.title}: ${cleanText}`;
      continue;
    }
    nonEmpty.push({ level: s.level, title: s.title, text: cleanText });
  }

  // Roll deep subheadings (h3..h6) up into their parent major heading (h1/h2) when there are many sections
  let consolidated = nonEmpty;
  if (nonEmpty.length > 10) {
    const rolled: { level: number; title: string; text: string }[] = [];
    for (const s of nonEmpty) {
      if (s.level >= 3 && rolled.length > 0) {
        rolled[rolled.length - 1].text += `\n\n### ${s.title}\n${s.text}`;
      } else {
        rolled.push({ ...s });
      }
    }
    if (rolled.length >= 2) {
      consolidated = rolled;
    }
  }

  // If still > MAX_OUTLINE_SECTIONS, merge adjacent sections evenly to keep outline navigable
  if (consolidated.length > MAX_OUTLINE_SECTIONS) {
    const groupSize = Math.ceil(consolidated.length / MAX_OUTLINE_SECTIONS);
    const merged: { level: number; title: string; text: string }[] = [];
    for (let i = 0; i < consolidated.length; i += groupSize) {
      const slice = consolidated.slice(i, i + groupSize);
      merged.push({
        level: slice[0].level,
        title: slice[0].title,
        text: slice.map((x, idx) => (idx === 0 ? x.text : `## ${x.title}\n${x.text}`)).join('\n\n'),
      });
    }
    consolidated = merged;
  }

  // If there is only 1 long heading-less block (> 1600 chars), split by paragraphs into 4–6 balanced chapters
  if (consolidated.length === 1 && consolidated[0].text.length > 1600) {
    const paras = consolidated[0].text
      .split(/\n{2,}/)
      .map(p => p.trim())
      .filter(Boolean);
    if (paras.length >= 4) {
      const targetBuckets = Math.min(6, Math.max(3, Math.ceil(consolidated[0].text.length / 1800)));
      const perBucket = Math.ceil(paras.length / targetBuckets);
      consolidated = [];
      for (let i = 0; i < paras.length; i += perBucket) {
        const chunk = paras.slice(i, i + perBucket).join('\n\n');
        const firstLine = chunk.split(/[.!?\n]/)[0].trim().slice(0, 48);
        consolidated.push({
          level: 2,
          title: firstLine || `${title} — Part ${consolidated.length + 1}`,
          text: chunk,
        });
      }
    }
  }

  const sections: ParsedSection[] = consolidated.map(s => ({
    level: s.level,
    title: s.title || title,
    text: s.text,
    wordCount: countWords(s.text),
  }));

  const rawText = sections.map(s => `## ${s.title}\n\n${s.text}`).join('\n\n');
  const totalWords = sections.reduce((sum, s) => sum + s.wordCount, 0);
  const listItems = isHtml ? htmlListItems : parseMarkdownListItems(trimmed);
  const listWords = listItems.reduce((sum, item) => sum + item.wordCount, 0);
  const isPrimarilyList =
    listItems.length >= 2 &&
    (listWords / Math.max(1, totalWords) >= 0.45 || (sections.length <= 2 && listItems.length >= 3));

  return {
    title,
    sections,
    listItems,
    isPrimarilyList,
    totalWords,
    rawText,
  };
}
