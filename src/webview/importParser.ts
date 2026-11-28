export interface ParsedSection {
  level: number;
  title: string;
  text: string;
  wordCount: number;
}

export interface ParsedImportDoc {
  title: string;
  sections: ParsedSection[];
  totalWords: number;
  rawText: string;
}

const MAX_OUTLINE_SECTIONS = 16;

function countWords(text: string): number {
  return (text.trim().match(/\S+/g) || []).length;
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

  if (
    /<\s*(html|body|article|main|h[1-6]|p|div)\b/i.test(trimmed) &&
    typeof DOMParser !== 'undefined'
  ) {
    const doc = new DOMParser().parseFromString(trimmed, 'text/html');
    doc
      .querySelectorAll('script,style,noscript,nav,footer,aside,header,form,svg,iframe')
      .forEach(node => node.remove());
    title = (doc.querySelector('title')?.textContent || '').trim();
    const root = doc.querySelector('article') || doc.querySelector('main') || doc.body;
    let cur = openSection(1, title || 'Overview');
    root?.querySelectorAll('h1,h2,h3,h4,h5,h6,p,li,pre,blockquote').forEach(node => {
      const text = (node.textContent || '').replace(/\s+/g, ' ').trim();
      if (!text) return;
      if (/^H[1-6]$/.test(node.tagName)) {
        cur = openSection(Number(node.tagName[1]), text.slice(0, 80));
        return;
      }
      if (node.parentElement?.closest('li,blockquote,pre')) return;
      if (node.tagName === 'LI' && node.querySelector('li')) return;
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

  return {
    title,
    sections,
    totalWords: sections.reduce((sum, s) => sum + s.wordCount, 0),
    rawText,
  };
}
