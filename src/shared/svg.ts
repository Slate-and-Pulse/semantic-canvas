const UNSAFE_SVG_PATTERN =
  /<script|<foreignObject|<image|<use|<style|\son\w+\s*=|href\s*=|javascript:|url\s*\(/i;

export function sanitizeSvg(raw: string): string {
  const match = String(raw || '').match(/<svg[\s\S]*?<\/svg>/i);
  if (!match) {
    throw new Error('No SVG markup returned by model.');
  }
  let svg = match[0];
  if (UNSAFE_SVG_PATTERN.test(svg)) {
    throw new Error('Unsafe SVG rejected.');
  }
  if (!/xmlns\s*=/i.test(svg)) {
    svg = svg.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  return svg;
}

export function svgToDataUri(svg: string): string {
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

export function fallbackGlyphSvg(seed: string): string {
  let h = 0;
  for (const ch of seed || 'idea') {
    h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0;
  }
  const nextRand = (n: number) => {
    h = (Math.imul(h, 1103515245) + 12345) >>> 0;
    return (h >>> 8) % n;
  };
  const colors = ['#2f5bea', '#1b2230', '#f59e0b', '#ffffff'];
  let svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80"><rect width="120" height="80" fill="#e4ebff"/>';
  for (let i = 0; i < 5; i += 1) {
    const c = colors[nextRand(colors.length)];
    const x = 10 + nextRand(90);
    const y = 8 + nextRand(50);
    if (nextRand(2) === 0) {
      svg += `<circle cx="${x + 10}" cy="${y + 10}" r="${8 + nextRand(12)}" fill="${c}" opacity="0.85"/>`;
    } else {
      svg += `<rect x="${x}" y="${y}" width="${10 + nextRand(24)}" height="${10 + nextRand(20)}" rx="3" fill="${c}" opacity="0.85"/>`;
    }
  }
  return svg + '</svg>';
}
