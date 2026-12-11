import { h } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import {
  BrandKit,
  ExportBrandConfig,
  parseBrandKitJson,
  sanitizeCtaUrl,
  sanitizeHexColor,
  serializeBrandKitJson,
} from '../../shared/brandKits';
import { THEME_PRESETS, ThemeId, normalizeThemeId } from '../../shared/themes';
import { useModalDialog } from './modalDialog';

export interface HtmlExportRequest {
  title: string;
  theme: ThemeId;
  brand?: ExportBrandConfig;
  password?: string;
  watermarkPreview?: boolean;
}

export interface HtmlExportModalProps {
  open: boolean;
  defaultTitle: string;
  defaultTheme: ThemeId;
  isPro: boolean;
  brandKits: BrandKit[];
  onSaveBrandKits: (kits: BrandKit[]) => void;
  onExport: (req: HtmlExportRequest) => void;
  onOpenPro: (featureName: string) => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

export function HtmlExportModal({
  open,
  defaultTitle,
  defaultTheme,
  isPro,
  brandKits,
  onSaveBrandKits,
  onExport,
  onOpenPro,
  onNotify,
  onClose,
}: HtmlExportModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const kitInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState(defaultTitle);
  const [theme, setTheme] = useState<ThemeId>(normalizeThemeId(defaultTheme));
  const [selectedKitId, setSelectedKitId] = useState<string>('');
  const [kitName, setKitName] = useState('');
  const [accentColor, setAccentColor] = useState('');
  const [logoDataUri, setLogoDataUri] = useState('');
  const [footerText, setFooterText] = useState('');
  const [ctaLabel, setCtaLabel] = useState('');
  const [ctaUrl, setCtaUrl] = useState('');
  const [hideAttribution, setHideAttribution] = useState(false);
  const [password, setPassword] = useState('');
  const [proPreview, setProPreview] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useModalDialog(dialogRef, open, onClose);

  useEffect(() => {
    if (open) {
      setTitle(defaultTitle || 'Semantic Canvas');
      setTheme(normalizeThemeId(defaultTheme));
      setErrorMsg(null);
    }
  }, [open, defaultTitle, defaultTheme]);

  const proControlsEnabled = isPro || proPreview;

  const applyKit = (kit: BrandKit | null) => {
    if (!kit) {
      setSelectedKitId('');
      setAccentColor('');
      setLogoDataUri('');
      setFooterText('');
      setCtaLabel('');
      setCtaUrl('');
      setHideAttribution(false);
      return;
    }
    setSelectedKitId(kit.id);
    setKitName(kit.name);
    setAccentColor(kit.accentColor || '');
    setLogoDataUri(kit.logoDataUri || '');
    setFooterText(kit.footerText || '');
    setCtaLabel(kit.ctaLabel || '');
    setCtaUrl(kit.ctaUrl || '');
    setHideAttribution(Boolean(kit.hideAttribution));
  };

  const handleLogoUpload = (e: Event) => {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) {
      setErrorMsg('Upload a PNG, JPEG, WebP, or GIF logo image.');
      return;
    }
    if (file.size > 260_000) {
      setErrorMsg('Logo image must be smaller than 260 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLogoDataUri(reader.result);
        setErrorMsg(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveKit = () => {
    if (!isPro) {
      onOpenPro('Saved Brand Kits');
      return;
    }
    const cleanName = kitName.trim() || 'My Brand Kit';
    const kit: BrandKit = {
      id: selectedKitId || `kit_${Date.now().toString(36)}`,
      name: cleanName.slice(0, 60),
      ...(sanitizeHexColor(accentColor) ? { accentColor: sanitizeHexColor(accentColor) } : {}),
      ...(logoDataUri ? { logoDataUri } : {}),
      ...(footerText.trim() ? { footerText: footerText.trim().slice(0, 140) } : {}),
      ...(ctaLabel.trim() && sanitizeCtaUrl(ctaUrl)
        ? { ctaLabel: ctaLabel.trim().slice(0, 48), ctaUrl: sanitizeCtaUrl(ctaUrl) }
        : {}),
      ...(hideAttribution ? { hideAttribution: true } : {}),
    };
    const next = [...brandKits.filter(k => k.id !== kit.id), kit];
    onSaveBrandKits(next);
    setSelectedKitId(kit.id);
    onNotify(`Saved Brand Kit "${kit.name}"`);
  };

  const handleExportKitJson = () => {
    const kit: BrandKit = {
      id: selectedKitId || `kit_${Date.now().toString(36)}`,
      name: kitName.trim() || 'Brand Kit',
      ...(sanitizeHexColor(accentColor) ? { accentColor: sanitizeHexColor(accentColor) } : {}),
      ...(logoDataUri ? { logoDataUri } : {}),
      ...(footerText.trim() ? { footerText: footerText.trim() } : {}),
      ...(ctaLabel.trim() && sanitizeCtaUrl(ctaUrl)
        ? { ctaLabel: ctaLabel.trim(), ctaUrl: sanitizeCtaUrl(ctaUrl) }
        : {}),
      ...(hideAttribution ? { hideAttribution: true } : {}),
    };
    const blob = new Blob([serializeBrandKitJson(kit)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${kit.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'brand'}.semcanvas-kit.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleImportKitJson = async (e: Event) => {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const kit = parseBrandKitJson(await file.text());
      if (isPro) {
        onSaveBrandKits([...brandKits.filter(k => k.id !== kit.id), kit]);
      }
      applyKit(kit);
      onNotify(`Loaded Brand Kit "${kit.name}"`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid Brand Kit file.');
    }
  };

  const handleSubmit = (e: Event) => {
    e.preventDefault();
    setErrorMsg(null);
    const cleanPass = password.trim();
    if (cleanPass && cleanPass.length < 4) {
      setErrorMsg('Password must be at least 4 characters long (or leave blank for open HTML).');
      return;
    }
    if (ctaLabel.trim() && ctaUrl.trim() && !sanitizeCtaUrl(ctaUrl)) {
      setErrorMsg('CTA URL must start with https://, http://, or mailto:.');
      return;
    }

    const brand: ExportBrandConfig | undefined = proControlsEnabled
      ? {
          ...(sanitizeHexColor(accentColor) ? { accentColor: sanitizeHexColor(accentColor) } : {}),
          ...(logoDataUri ? { logoDataUri } : {}),
          ...(footerText.trim() ? { footerText: footerText.trim().slice(0, 140) } : {}),
          ...(ctaLabel.trim() && sanitizeCtaUrl(ctaUrl)
            ? { ctaLabel: ctaLabel.trim().slice(0, 48), ctaUrl: sanitizeCtaUrl(ctaUrl) }
            : {}),
          ...(hideAttribution && isPro ? { hideAttribution: true } : {}),
        }
      : undefined;

    const hasBrandFields = Boolean(brand && Object.keys(brand).length > 0);
    const usesProFeatures = Boolean(hasBrandFields || cleanPass);

    if (usesProFeatures && !isPro && !proPreview) {
      onOpenPro('Branded & Password-Protected HTML Export');
      return;
    }

    onExport({
      title: title.trim() || defaultTitle || 'Semantic Canvas',
      theme,
      ...(hasBrandFields ? { brand } : {}),
      ...(cleanPass && proControlsEnabled ? { password: cleanPass } : {}),
      ...(usesProFeatures && !isPro && proPreview ? { watermarkPreview: true } : {}),
    });
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      id="html-export-dialog"
      class="sc-pro-dialog sc-html-export-dialog"
      aria-labelledby="sc-html-export-title"
      onPointerDown={e => e.stopPropagation()}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div class="sc-pro-hd">
        <div>
          <span class="sc-pro-kicker">Self-Contained Offline Deliverable</span>
          <h1 id="sc-html-export-title" class="sc-pro-title">
            Export Interactive HTML
          </h1>
        </div>
        <button
          type="button"
          class="sc-pro-close"
          aria-label="Close Export Interactive HTML dialog"
          onClick={onClose}
        >
          ×
        </button>
      </div>

      <form class="sc-pro-body sc-html-export-form" onSubmit={handleSubmit}>
        <p class="sc-pro-lead">
          Generates one offline <code>.html</code> file with Optical Semantic Zoom, Saved Views,
          cached Lenses, Presentation Walkthrough playback, and zero external network requests.
        </p>

        <div class="sc-form-row">
          <label class="sc-field">
            <span class="sc-field-label">Document Title</span>
            <input
              type="text"
              class="sc-input"
              data-html-title="1"
              value={title}
              onInput={e => setTitle(e.currentTarget.value)}
            />
          </label>
          <label class="sc-field">
            <span class="sc-field-label">Initial Theme</span>
            <select
              class="sc-input"
              data-html-theme="1"
              value={theme}
              onChange={e => setTheme(normalizeThemeId(e.currentTarget.value))}
            >
              {THEME_PRESETS.map(t => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {!isPro && (
          <label class="sc-pro-preview-toggle" data-html-pro-preview="1">
            <input
              type="checkbox"
              checked={proPreview}
              onChange={e => setProPreview(e.currentTarget.checked)}
            />
            <span>
              <strong>Try Pro Preview (watermarked)</strong> - test Brand Kits &amp; AES-GCM
              password lock on this board before upgrading.
            </span>
          </label>
        )}

        <fieldset class="sc-fieldset" disabled={!proControlsEnabled}>
          <legend>
            White-Label &amp; Brand Kit {!isPro && <span class="sc-pro-tag">PRO</span>}
          </legend>

          <div class="sc-form-row">
            <label class="sc-field">
              <span class="sc-field-label">Saved Brand Kit</span>
              <select
                class="sc-input"
                value={selectedKitId}
                onChange={e => {
                  const id = e.currentTarget.value;
                  applyKit(brandKits.find(k => k.id === id) || null);
                }}
              >
                <option value="">None (Default Semantic Canvas)</option>
                {brandKits.map(k => (
                  <option key={k.id} value={k.id}>
                    {k.name}
                  </option>
                ))}
              </select>
            </label>
            <label class="sc-field">
              <span class="sc-field-label">Kit Name</span>
              <div class="sc-inline-input">
                <input
                  type="text"
                  class="sc-input"
                  placeholder="Acme Client Kit"
                  value={kitName}
                  onInput={e => setKitName(e.currentTarget.value)}
                />
                <button
                  type="button"
                  class="sc-btn-secondary sc-btn-xs"
                  onClick={handleSaveKit}
                >
                  Save Kit
                </button>
              </div>
            </label>
          </div>

          <div class="sc-form-row">
            <label class="sc-field">
              <span class="sc-field-label">Custom Accent Color</span>
              <div class="sc-inline-input">
                <input
                  type="color"
                  class="sc-color-input"
                  value={sanitizeHexColor(accentColor) || '#0b63ce'}
                  onInput={e => setAccentColor(e.currentTarget.value)}
                />
                <input
                  type="text"
                  class="sc-input sc-mono"
                  placeholder="#0b63ce"
                  value={accentColor}
                  onInput={e => setAccentColor(e.currentTarget.value)}
                />
                {accentColor && (
                  <button
                    type="button"
                    class="sc-btn-secondary sc-btn-xs"
                    onClick={() => setAccentColor('')}
                  >
                    Reset
                  </button>
                )}
              </div>
            </label>

            <div class="sc-field">
              <span class="sc-field-label">Custom Logo (PNG / WebP)</span>
              <div class="sc-inline-input">
                <button
                  type="button"
                  class="sc-btn-secondary sc-btn-xs"
                  onClick={() => logoInputRef.current?.click()}
                >
                  {logoDataUri ? 'Change Logo...' : 'Upload Logo...'}
                </button>
                {logoDataUri && (
                  <button
                    type="button"
                    class="sc-btn-secondary sc-btn-xs"
                    onClick={() => setLogoDataUri('')}
                  >
                    Clear
                  </button>
                )}
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  style={{ display: 'none' }}
                  onChange={handleLogoUpload}
                />
              </div>
            </div>
          </div>

          <div class="sc-form-row">
            <label class="sc-field">
              <span class="sc-field-label">Custom Footer Note</span>
              <input
                type="text"
                class="sc-input"
                placeholder="Confidential - Q3 Architecture Review"
                value={footerText}
                onInput={e => setFooterText(e.currentTarget.value)}
              />
            </label>
            <label class="sc-field">
              <span class="sc-field-label">Optional CTA Button &amp; Link</span>
              <div class="sc-inline-input">
                <input
                  type="text"
                  class="sc-input"
                  placeholder="Book Review"
                  value={ctaLabel}
                  onInput={e => setCtaLabel(e.currentTarget.value)}
                />
                <input
                  type="url"
                  class="sc-input"
                  placeholder="https://..."
                  value={ctaUrl}
                  onInput={e => setCtaUrl(e.currentTarget.value)}
                />
              </div>
            </label>
          </div>

          <div class="sc-kit-footer-row">
            <label class="sc-checkbox">
              <input
                type="checkbox"
                checked={hideAttribution}
                disabled={!isPro}
                onChange={e => setHideAttribution(e.currentTarget.checked)}
              />
              <span>Remove "Made with Semantic Canvas" badge (White-Label)</span>
            </label>
            <div class="sc-persona-io">
              <button
                type="button"
                class="sc-btn-secondary sc-btn-xs"
                onClick={handleExportKitJson}
              >
                Export .kit.json
              </button>
              <button
                type="button"
                class="sc-btn-secondary sc-btn-xs"
                onClick={() => kitInputRef.current?.click()}
              >
                Import .kit.json
              </button>
              <input
                ref={kitInputRef}
                type="file"
                accept=".json,application/json"
                style={{ display: 'none' }}
                onChange={e => void handleImportKitJson(e)}
              />
            </div>
          </div>
        </fieldset>

        <fieldset class="sc-fieldset" disabled={!proControlsEnabled}>
          <legend>
            Password-Protected Offline HTML (AES-GCM-256){' '}
            {!isPro && <span class="sc-pro-tag">PRO</span>}
          </legend>
          <label class="sc-field">
            <span class="sc-field-label">
              Optional Passphrase (encrypts the board 100% locally in the browser)
            </span>
            <input
              type="password"
              class="sc-input"
              data-html-password="1"
              autoComplete="new-password"
              placeholder="Leave blank for open HTML, or enter 4+ characters to encrypt..."
              value={password}
              onInput={e => setPassword(e.currentTarget.value)}
            />
          </label>
        </fieldset>

        {errorMsg && (
          <div class="sc-pro-error" role="alert">
            {errorMsg}
          </div>
        )}

        <div class="sc-html-export-actions">
          {!isPro && (
            <button
              type="button"
              class="sc-btn-secondary"
              onClick={() => {
                onClose();
                onOpenPro('White-Label & Password-Protected HTML Export');
              }}
            >
              Unlock Pro
            </button>
          )}
          <div style={{ flex: 1 }} />
          <button type="button" class="sc-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" class="sc-btn-primary" data-html-export-go="1">
            {password.trim() && proControlsEnabled
              ? 'Export Encrypted HTML'
              : 'Export Interactive HTML'}
          </button>
        </div>
      </form>
    </dialog>
  );
}

void h;
