export interface ParsedSection {
  level: number;
  title: string;
  text: string;
}

export interface ParsedImportDoc {
  title: string;
  sections: ParsedSection[];
  total: number;
}

const MAX_IMPORT_SECTIONS = 30;

export function parseDocumentIntoSections(raw: string, fallbackName: string): ParsedImportDoc {
  const trimmed = (raw || '').trim();
  let title = '';
  const sections: ParsedSection[] = [];
  const openSection = (level: number, heading: string): ParsedSection => {
    const sec: ParsedSection = { level, title: heading, text: '' };
    sections.push(sec);
    return sec;
  };

  if (/<\s*(html|body|article|main|h[1-6]|p|div)\b/i.test(trimmed) && typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(trimmed, 'text/html');
    doc
      .querySelectorAll('script,style,noscript,nav,footer,aside,header,form,svg,iframe')
      .forEach(node => node.remove());
    title = (doc.querySelector('title')?.textContent || '').trim();
    const root = doc.querySelector('article') || doc.querySelector('main') || doc.body;
    let cur = openSection(1, title || 'Intro');
    root?.querySelectorAll('h1,h2,h3,h4,h5,h6,p,li,pre,blockquote').forEach(node => {
      const text = (node.textContent || '').replace(/\s+/g, ' ').trim();
      if (!text) return;
      if (/^H[1-6]$/.test(node.tagName)) {
        cur = openSection(Number(node.tagName[1]), text.slice(0, 80));
        return;
      }
      if (node.parentElement?.closest('li,blockquote,pre')) return;
      if (node.tagName === 'LI' && node.querySelector('li')) return;
      cur.text += (cur.text ? '\n' : '') + text;
    });
  } else {
    let cur = openSection(1, 'Intro');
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

  const cleaned: ParsedSection[] = [];
  for (const s of sections) {
    s.text = s.text.trim();
    if (!s.text) continue;
    if (s.text.length < 40 && cleaned.length > 0) {
      cleaned[cleaned.length - 1].text += `\n${s.title}: ${s.text}`;
      continue;
    }
    cleaned.push(s);
  }

  if (!title) {
    title =
      sections.find(s => s.level === 1 && s.title && s.title !== 'Intro')?.title ||
      fallbackName ||
      trimmed.split('\n')[0].replace(/[#<>]/g, '').slice(0, 60);
  }

  const chunked: ParsedSection[] = [];
  for (const s of cleaned) {
    if (s.text.length <= 1000) {
      chunked.push(s);
      continue;
    }
    const chunks: string[] = [''];
    for (const para of s.text.split(/\n+/)) {
      const lastIdx = chunks.length - 1;
      if (chunks[lastIdx] && (chunks[lastIdx] + para).length > 900) {
        chunks.push(para);
      } else {
        chunks[lastIdx] += (chunks[lastIdx] ? '\n' : '') + para;
      }
    }
    chunks.forEach((chunk, idx) => {
      chunked.push({
        level: s.level + (idx > 0 ? 1 : 0),
        title: s.title + (idx > 0 ? ` (${idx + 1})` : ''),
        text: chunk,
      });
    });
  }

  return {
    title: title || 'Imported document',
    sections: chunked.slice(0, MAX_IMPORT_SECTIONS),
    total: chunked.length,
  };
}
