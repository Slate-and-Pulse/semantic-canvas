/**
 * Saved Brand Kits & White-Label Export Configuration for Semantic Canvas Pro.
 *
 * Stored locally (`localStorage` on Web, `globalState` in VS Code) and portable via
 * `.semcanvas-kit.json` files with zero cloud accounts.
 */

export interface ExportBrandConfig {
  accentColor?: string;
  logoDataUri?: string;
  footerText?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  hideAttribution?: boolean;
}

export interface BrandKit extends ExportBrandConfig {
  id: string;
  name: string;
}

export const BRAND_KITS_STORAGE_KEY = 'semcanvas:brand-kits:v1';

const SAFE_HEX_RE = /^#[0-9a-fA-F]{6}$/;
const SAFE_LOGO_DATA_URI_RE = /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/;
const SAFE_CTA_URL_RE = /^(?:https?:\/\/|mailto:)/i;

export function sanitizeHexColor(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  return SAFE_HEX_RE.test(trimmed) ? trimmed.toLowerCase() : undefined;
}

export function sanitizeLogoDataUri(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (trimmed.length > 400_000) return undefined;
  return SAFE_LOGO_DATA_URI_RE.test(trimmed) ? trimmed : undefined;
}

export function sanitizeCtaUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim().slice(0, 400);
  if (!trimmed || !SAFE_CTA_URL_RE.test(trimmed)) return undefined;
  return trimmed;
}

export function sanitizeExportBrand(raw: unknown): ExportBrandConfig | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const r = raw as Record<string, unknown>;
  const accentColor = sanitizeHexColor(r.accentColor);
  const logoDataUri = sanitizeLogoDataUri(r.logoDataUri);
  const footerText =
    typeof r.footerText === 'string' && r.footerText.trim()
      ? r.footerText.trim().slice(0, 140)
      : undefined;
  const ctaLabel =
    typeof r.ctaLabel === 'string' && r.ctaLabel.trim()
      ? r.ctaLabel.trim().slice(0, 48)
      : undefined;
  const ctaUrl = sanitizeCtaUrl(r.ctaUrl);
  const hideAttribution = r.hideAttribution === true ? true : undefined;

  const out: ExportBrandConfig = {
    ...(accentColor ? { accentColor } : {}),
    ...(logoDataUri ? { logoDataUri } : {}),
    ...(footerText ? { footerText } : {}),
    ...(ctaLabel && ctaUrl ? { ctaLabel, ctaUrl } : {}),
    ...(hideAttribution ? { hideAttribution } : {}),
  };
  return Object.keys(out).length > 0 ? out : undefined;
}

export function normalizeBrandKit(raw: unknown): BrandKit | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const name = typeof r.name === 'string' ? r.name.trim().slice(0, 60) : '';
  if (!name) return null;
  const id =
    typeof r.id === 'string' && r.id.trim()
      ? r.id.trim().slice(0, 64)
      : `kit_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const brand = sanitizeExportBrand(r) || {};
  return {
    id,
    name,
    ...brand,
  };
}

export function normalizeBrandKitList(raw: unknown): BrandKit[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: BrandKit[] = [];
  for (const item of raw) {
    const kit = normalizeBrandKit(item);
    if (!kit || seen.has(kit.id)) continue;
    seen.add(kit.id);
    out.push(kit);
  }
  return out;
}

export function serializeBrandKitJson(kit: BrandKit): string {
  const clean = normalizeBrandKit(kit);
  return (
    JSON.stringify(
      {
        kind: 'semantic-canvas-brand-kit',
        version: 1,
        kit: clean,
      },
      null,
      2
    ) + '\n'
  );
}

export function parseBrandKitJson(jsonText: string): BrandKit {
  const parsed = JSON.parse(jsonText) as unknown;
  const candidate =
    parsed && typeof parsed === 'object' && 'kit' in parsed
      ? (parsed as { kit: unknown }).kit
      : parsed;
  const kit = normalizeBrandKit(candidate);
  if (!kit) {
    throw new Error('Invalid Brand Kit JSON. Expected a .semcanvas-kit.json file with a "name".');
  }
  return kit;
}

export function loadStoredBrandKits(): BrandKit[] {
  try {
    const raw = localStorage.getItem(BRAND_KITS_STORAGE_KEY);
    if (!raw) return [];
    return normalizeBrandKitList(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveStoredBrandKits(kits: BrandKit[]): void {
  try {
    localStorage.setItem(BRAND_KITS_STORAGE_KEY, JSON.stringify(normalizeBrandKitList(kits)));
  } catch {
    // Ignore storage restrictions
  }
}
