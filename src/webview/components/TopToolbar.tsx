import { Fragment } from 'preact';
import { HostConfigState, QueueJobInfo, WebShellAction } from '../../shared/protocol';
import { THEME_PRESETS, ThemeId, normalizeThemeId } from '../../shared/themes';
import { CanvasMode, EDIT_TIPS } from '../canvasHelpers';
import { Icon } from '../icons';
import { fmtMod } from '../shortcuts';
import { JobQueuePill } from './JobQueuePill';

export type OrganizeQuickAction = 'themes' | 'concrete' | 'horizon' | 'suggest' | 'tidy' | 'undo';

export function formatShortAiLabel(hostConfig: HostConfigState): {
  label: string;
  tone: 'live' | 'demo' | 'warn';
  tooltip: string;
} {
  const isWeb = hostConfig.hostKind === 'web';
  if (!hostConfig.modelAvailable) {
    return {
      label: isWeb ? 'Connect AI' : 'Select AI',
      tone: 'warn',
      tooltip: isWeb
        ? 'No AI model connected - click to connect free Google Gemini, an API key, local Ollama, or Demo mode'
        : 'No language model selected - click to pick GitHub Copilot, an API key / Ollama, or Demo mode',
    };
  }
  if (hostConfig.isDemo || hostConfig.providerId === 'demo') {
    return {
      label: 'Demo AI',
      tone: 'demo',
      tooltip: isWeb
        ? 'Using offline Demo AI - click to connect Google Gemini, OpenAI, Anthropic, OpenRouter, or Ollama'
        : 'Using offline Demo AI - click to switch to GitHub Copilot, an API key, or Ollama',
    };
  }
  const providerShort: Record<string, string> = {
    'vscode-lm': 'Copilot',
    gemini: 'Gemini',
    openai: 'OpenAI',
    anthropic: 'Claude',
    openrouter: 'OpenRouter',
    'openai-compatible': 'Ollama',
  };
  const base =
    (hostConfig.providerId && providerShort[hostConfig.providerId]) ||
    (hostConfig.modelLabel ? hostConfig.modelLabel.split(/[\s(/]/)[0] : 'AI');
  return {
    label: base.slice(0, 14),
    tone: 'live',
    tooltip: `AI engine: ${hostConfig.modelLabel || base} - click to change`,
  };
}

export interface TopToolbarProps {
  logoUrl: string;
  mode: CanvasMode;
  isEmptyCanvas: boolean;
  hideLinks: boolean;
  hasUnsaved: boolean;
  hasLayoutUndo: boolean;
  goalText: string;
  hostConfig: HostConfigState;
  queueState: { running: QueueJobInfo[]; queued: QueueJobInfo[] };
  hintHidden: boolean;
  tipIndex: number;
  orgMenuOpen: boolean;
  moreMenuOpen: boolean;
  goalOpen: boolean;
  paletteOpen: boolean;
  helpOpen: boolean;
  onOpenAbout: () => void;
  onRequestExitArrange: () => void;
  onEnterArrange: () => void;
  onToggleOrgMenu: () => void;
  onFitAll: () => void;
  onToggleHideLinks: () => void;
  onToggleSpotlight: () => void;
  onAddNote: () => void;
  onImport: () => void;
  onNextTip: () => void;
  onHideTips: () => void;
  onCancelJob: (id: number) => void;
  onCancelAllJobs: () => void;
  onToggleGoal: () => void;
  onOpenToolbarThread: () => void;
  onOpenSynthesize: () => void;
  onSaveCanvas: () => void;
  onToggleMoreMenu: () => void;
  onTogglePalette: () => void;
  onToggleHelp: () => void;
  onCopyMarkdown: () => void;
  onExportJson: () => void;
  onExportHtml: () => void;
  onRequestClearCanvas: () => void;
  onRunOrganize: (op: OrganizeQuickAction) => void;
  onRunContradictionScan: () => void;
  onPickModel: () => void;
  onConfigureProvider: () => void;
  onSelectTheme: (theme: ThemeId) => void;
  onWebAction?: (action: WebShellAction) => void;
  hasPresentationStops?: boolean;
  presenting?: boolean;
  onOpenPlaybooks?: () => void;
  onOpenPersonas?: () => void;
  onTogglePresent?: () => void;
  onOpenPro?: () => void;
}

export function TopToolbar({
  logoUrl,
  mode,
  isEmptyCanvas,
  hideLinks,
  hasUnsaved,
  hasLayoutUndo,
  goalText,
  hostConfig,
  queueState,
  hintHidden,
  tipIndex,
  orgMenuOpen,
  moreMenuOpen,
  goalOpen,
  paletteOpen,
  helpOpen,
  onOpenAbout,
  onRequestExitArrange,
  onEnterArrange,
  onToggleOrgMenu,
  onFitAll,
  onToggleHideLinks,
  onToggleSpotlight,
  onAddNote,
  onImport,
  onNextTip,
  onHideTips,
  onCancelJob,
  onCancelAllJobs,
  onToggleGoal,
  onOpenToolbarThread,
  onOpenSynthesize,
  onSaveCanvas,
  onToggleMoreMenu,
  onTogglePalette,
  onToggleHelp,
  onCopyMarkdown,
  onExportJson,
  onExportHtml,
  onRequestClearCanvas,
  onRunOrganize,
  onRunContradictionScan,
  onPickModel,
  onConfigureProvider,
  onSelectTheme,
  onWebAction,
  hasPresentationStops,
  presenting,
  onOpenPlaybooks,
  onOpenPersonas,
  onTogglePresent,
  onOpenPro,
}: TopToolbarProps) {
  const trimmedGoal = goalText.trim();
  const activeTheme = normalizeThemeId(hostConfig.theme);
  const isWeb = hostConfig.hostKind === 'web';
  const isViewer = Boolean(hostConfig.readOnly || hostConfig.hostKind === 'viewer');
  const isRemoteWebViewer = isWeb && isViewer;
  const isStaticHtmlViewer = hostConfig.hostKind === 'viewer';
  const aiPill = formatShortAiLabel(hostConfig);

  return (
    <Fragment>
      {/* Top Toolbar with Brand Logo + Prominent Edit | Arrange Mode Switch */}
      <div id="bar" role="toolbar" aria-label="Canvas toolbar">
        {logoUrl && (
          <button
            id="brand-btn"
            class="brand-btn"
            type="button"
            aria-label="About Semantic Canvas (Beta)"
            title="About Semantic Canvas (Beta - feedback welcome)"
            onClick={onOpenAbout}
          >
            <img src={logoUrl} alt="Semantic Canvas" />
            {isWeb && (
              <span class="brand-beta-pill" data-beta-badge="1">
                Beta
              </span>
            )}
          </button>
        )}
        {isWeb && !isViewer && onWebAction && (
          <button
            id="web-boards-btn"
            class="web-boards-btn"
            type="button"
            title={
              hostConfig.fileBacked
                ? `${hostConfig.boardTitle || 'Board'} (linked to disk file - click to manage boards)`
                : 'Switch boards, create new board, or open local .semcanvas files'
            }
            onClick={() => onWebAction('openBoards')}
          >
            <Icon name="layers" size={13} />
            <span class="web-boards-name">{hostConfig.boardTitle || 'My Workspace'}</span>
            {hostConfig.fileBacked && <span class="web-disk-dot" title="Linked to disk file" />}
          </button>
        )}
        {isViewer && (
          <div class="viewer-title-pill" id="viewer-title-pill">
            <span class="viewer-title-text">{hostConfig.boardTitle || 'Semantic Canvas'}</span>
            <span class="viewer-ro-badge">Read-only</span>
          </div>
        )}
        {isViewer && hasPresentationStops && onTogglePresent && (
          <button
            type="button"
            class={presenting ? 'active-top-btn' : undefined}
            data-viewer-present="1"
            title="Play guided walkthrough"
            onClick={onTogglePresent}
          >
            {presenting ? 'Exit Walkthrough' : 'Play Walkthrough'}
          </button>
        )}
        {!isViewer && (
          <div class="mode-switch" role="tablist" aria-label="Canvas mode">
            <button
              type="button"
              role="tab"
              data-mode="edit"
              aria-selected={mode === 'edit'}
              class={mode === 'edit' ? 'active' : undefined}
              onClick={onRequestExitArrange}
            >
              Edit
            </button>
            <button
              type="button"
              role="tab"
              data-mode="arrange"
              aria-selected={mode === 'arrange'}
              class={mode === 'arrange' ? 'active' : undefined}
              onClick={onEnterArrange}
            >
              Arrange
            </button>
          </div>
        )}

        {!isViewer && mode === 'edit' && !isEmptyCanvas && (
          <button
            id="org"
            type="button"
            aria-label="Discover and Tidy"
            aria-haspopup="menu"
            aria-expanded={orgMenuOpen}
            title="Discover & Tidy (suggest merges, scan contradictions, resolve overlaps)"
            onClick={onToggleOrgMenu}
          >
            <Icon name="org" />
          </button>
        )}
        {!isEmptyCanvas && (
          <button id="fit" type="button" onClick={onFitAll} title="Fit all cards in view (F)">
            Fit
          </button>
        )}
        {!isEmptyCanvas && (
          <button
            id="links-toggle-btn"
            type="button"
            class={hideLinks ? 'active-top-btn' : undefined}
            title={hideLinks ? 'Show all links & bridges (L)' : 'Hide all links & bridges (L)'}
            aria-label={hideLinks ? 'Show all links & bridges' : 'Hide all links & bridges'}
            aria-pressed={hideLinks}
            onClick={onToggleHideLinks}
          >
            <Icon name={hideLinks ? 'eyeOff' : 'eye'} size={14} />
          </button>
        )}
        {!isEmptyCanvas && (
          <button
            id="spot-btn"
            type="button"
            aria-label="Spotlight search"
            title={isViewer ? 'Spotlight local search (/)' : 'Spotlight search - instant filter & AI search (/)'}
            onClick={onToggleSpotlight}
          >
            <Icon name="search" />
          </button>
        )}
        {!isViewer && mode === 'edit' && (
          <button id="add" type="button" onClick={onAddNote} title="Add a new card (N)">
            + Card
          </button>
        )}
        {!isViewer && mode === 'edit' && (
          <button
            id="imb"
            type="button"
            aria-label="Import sources"
            title="Import sources - turn Markdown, checklists, files, URLs, or text into cards"
            onClick={onImport}
          >
            <Icon name="import" />
          </button>
        )}
        <div class="hint" id="hint">
          {!isViewer && !hintHidden && !isEmptyCanvas && (
            <div class="hint-pill">
              <button
                type="button"
                class="hint-text"
                data-hint-next="1"
                title="Click for next tip"
                onClick={onNextTip}
              >
                {mode === 'arrange'
                  ? 'Arrange Mode: preview 2D quadrants & color accents safely - Save as New View, Apply, or Discard.'
                  : EDIT_TIPS[tipIndex % EDIT_TIPS.length]}
              </button>
              <button
                type="button"
                class="hint-dismiss"
                aria-label="Hide tips"
                title="Hide tip bar (press ? anytime for guide & shortcuts)"
                onClick={onHideTips}
              >
                <Icon name="x" size={12} />
              </button>
            </div>
          )}
        </div>
        {!isViewer && (
          <JobQueuePill
            running={queueState.running}
            queued={queueState.queued}
            onCancelJob={onCancelJob}
            onCancelAll={onCancelAllJobs}
          />
        )}
        {!isViewer && (
          <button
            id="goal-btn"
            type="button"
            aria-expanded={goalOpen}
            class={`goal-btn${trimmedGoal ? ' has-goal' : ''}${goalOpen ? ' active-top-btn' : ''}`}
            title={trimmedGoal ? `Canvas Goal: ${trimmedGoal}` : 'Set a Canvas Goal / Context for AI'}
            onClick={onToggleGoal}
          >
            <Icon name="target" size={14} />
            <span>{trimmedGoal ? trimmedGoal : 'Goal…'}</span>
          </button>
        )}
        {!isViewer && mode === 'edit' && !isEmptyCanvas && (
          <button
            id="ask-btn"
            type="button"
            title="Ask & Debate selected cards or the entire canvas"
            onClick={onOpenToolbarThread}
          >
            <Icon name="chat" size={14} />
            <span>Ask</span>
          </button>
        )}
        {!isViewer && !isEmptyCanvas && (
          <button
            id="synth-btn"
            type="button"
            title="Synthesize canvas or selected cards into Markdown"
            onClick={onOpenSynthesize}
          >
            <Icon name="sparkle" size={14} />
            <span>Synthesize</span>
          </button>
        )}
        {!isViewer && (
          <button
            id="ai-status-pill"
            type="button"
            data-ai-tone={aiPill.tone}
            class={`ai-status-pill ai-tone-${aiPill.tone}`}
            title={aiPill.tooltip}
            aria-label={aiPill.tooltip}
            onClick={isWeb ? onConfigureProvider : onPickModel}
          >
            <span class="ai-status-dot" aria-hidden="true" />
            <span class="ai-status-label">{aiPill.label}</span>
          </button>
        )}
        {isRemoteWebViewer && onWebAction && (
          <button
            id="clone-remote-btn"
            type="button"
            class="viewer-clone-btn"
            title="Save an editable copy to your browser workspace"
            onClick={() => onWebAction('cloneRemoteBoard')}
          >
            <Icon name="copy" size={13} /> Open Editable Copy
          </button>
        )}
        {isStaticHtmlViewer && (
          <a
            class="viewer-try-link"
            href="https://semcanvas.com"
            target="_blank"
            rel="noopener noreferrer"
            title="Open Semantic Canvas online"
          >
            Try semcanvas.com ↗
          </a>
        )}
        {isWeb && hostConfig.canInstallPwa && onWebAction && (
          <button
            id="install-app-btn"
            type="button"
            class="install-app-btn"
            aria-label="Install Semantic Canvas app"
            title="Free instant install straight from your browser (no app store) - runs locally offline"
            data-install-app-btn="1"
            onClick={() => onWebAction('installPwa')}
          >
            <Icon name="download" size={14} />
            <span class="install-app-label">Install</span>
          </button>
        )}
        <div class="bar-sep" role="separator" aria-orientation="vertical" />
        {!isViewer && (
          <button
            id="save-btn"
            type="button"
            aria-label="Save canvas"
            title={
              isWeb
                ? hostConfig.fileBacked
                  ? `Save directly to linked .semcanvas file (${fmtMod('S')})`
                  : `Save to local browser storage (${fmtMod('S')})`
                : `Save canvas (${fmtMod('S')})`
            }
            onClick={onSaveCanvas}
          >
            <Icon name="save" />
            {hasUnsaved && <span class="unsaved-dot" title="Unsaved changes" />}
          </button>
        )}
        <button
          id="palette-btn"
          type="button"
          aria-label="Canvas Action Palette"
          aria-expanded={paletteOpen}
          title={`Canvas Action Palette (${fmtMod('K')})`}
          class={paletteOpen ? 'active-top-btn' : undefined}
          onClick={onTogglePalette}
        >
          <Icon name="command" size={14} />
        </button>
        <button
          id="help-btn"
          type="button"
          aria-label="Guide, visual walkthrough, shortcuts and interactive demos"
          aria-expanded={helpOpen}
          title="Guide, visual walkthrough, shortcuts & demos (?)"
          class={helpOpen ? 'active-top-btn' : undefined}
          onClick={onToggleHelp}
        >
          <Icon name="help" />
        </button>
        <button
          id="more-menu-btn"
          type="button"
          aria-label="Canvas menu - export, AI engine, themes & canvas actions"
          aria-haspopup="menu"
          aria-expanded={moreMenuOpen}
          title="Export, AI engine, themes & canvas actions"
          class={moreMenuOpen ? 'active-top-btn' : undefined}
          onClick={onToggleMoreMenu}
        >
          <Icon name="more" />
          {!isViewer && !hostConfig.modelAvailable && (
            <span class="menu-warn-dot" title="No language model selected" aria-hidden="true">
              !
            </span>
          )}
        </button>
      </div>

      {moreMenuOpen && (
        <div
          id="canvas-menu"
          role="menu"
          aria-label="Canvas menu"
          onPointerDown={e => e.stopPropagation()}
        >
          <div class="cm-section-hd cm-section-hd-first">Export</div>
          <div class="cm-list">
            {!isViewer && (
              <button
                type="button"
                role="menuitem"
                class="cm-item"
                data-exp="synthesize"
                disabled={isEmptyCanvas}
                onClick={onOpenSynthesize}
              >
                <Icon name="sparkle" /> Synthesize to Markdown…
              </button>
            )}
            {!isViewer && (
              <button
                type="button"
                role="menuitem"
                class="cm-item"
                data-exp="html"
                disabled={isEmptyCanvas}
                title="Save as an interactive webpage (.html) anyone can open and zoom offline"
                onClick={onExportHtml}
              >
                <Icon name="share" /> Export Interactive HTML…
              </button>
            )}
            <button
              type="button"
              role="menuitem"
              class="cm-item"
              data-exp="copy-md"
              disabled={isEmptyCanvas}
              onClick={onCopyMarkdown}
            >
              <Icon name="copy" /> Copy as Markdown
            </button>
            <button
              type="button"
              role="menuitem"
              class="cm-item"
              data-exp="json"
              onClick={onExportJson}
            >
              <Icon name="doc" /> Export .semcanvas copy…
            </button>
          </div>

          {!isViewer && (onOpenPlaybooks || onOpenPersonas || onTogglePresent) && (
            <>
              <div class="cm-section-hd">Workflows &amp; Present</div>
              <div class="cm-list">
                {onOpenPlaybooks && (
                  <button
                    type="button"
                    role="menuitem"
                    class="cm-item"
                    data-menu-playbooks="1"
                    disabled={isEmptyCanvas}
                    onClick={onOpenPlaybooks}
                  >
                    <Icon name="sparkle" /> Playbooks (Multi-Step AI)...
                  </button>
                )}
                {onOpenPersonas && (
                  <button
                    type="button"
                    role="menuitem"
                    class="cm-item"
                    data-menu-personas="1"
                    onClick={onOpenPersonas}
                  >
                    <Icon name="lens" /> My Personas...
                  </button>
                )}
                {onTogglePresent && (
                  <button
                    type="button"
                    role="menuitem"
                    class="cm-item"
                    data-menu-present="1"
                    disabled={isEmptyCanvas}
                    onClick={onTogglePresent}
                  >
                    <Icon name="quadrant" /> {presenting ? 'Exit Presentation Mode' : 'Present (Walkthrough)...'}
                  </button>
                )}
              </div>
            </>
          )}

          {!isViewer && (
            <>
              <div class="cm-section-hd">AI Engine</div>
              <p id="pn" class="cm-status">
                {hostConfig.modelAvailable
                  ? hostConfig.isDemo
                    ? 'Using Built-in Demo Mode (offline sample AI).'
                    : `AI runs on ${hostConfig.modelLabel}.`
                  : isWeb
                    ? 'Connect a free Google Gemini key, OpenAI, Anthropic, OpenRouter, local Ollama - or use GitHub Copilot in VS Code with no API keys.'
                    : 'No language model found. Sign in to GitHub Copilot, connect an API key or Ollama, or switch to Demo mode.'}
              </p>
              <div class="cm-actions">
                {isWeb ? (
                  <button
                    id="configure-provider-btn"
                    type="button"
                    class="cm-btn-primary"
                    onClick={onConfigureProvider}
                  >
                    Connect AI / API keys…
                  </button>
                ) : (
                  <>
                    <button id="pick" type="button" class="cm-btn-primary" onClick={onPickModel}>
                      Select model…
                    </button>
                    <button
                      id="configure-provider-btn"
                      class="cm-btn-secondary"
                      type="button"
                      onClick={onConfigureProvider}
                      title="Configure OpenRouter, Gemini, OpenAI, Anthropic, or local Ollama"
                    >
                      API keys / Ollama…
                    </button>
                  </>
                )}
              </div>
            </>
          )}

          <div class="cm-section-hd">Theme</div>
          <div class="cm-theme-grid" role="radiogroup" aria-label="Canvas theme">
            {THEME_PRESETS.map(preset => {
              const isSelected = activeTheme === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  data-theme-pick={preset.id}
                  class={`cm-theme-chip${isSelected ? ' active' : ''}`}
                  title={preset.description}
                  onClick={() => onSelectTheme(preset.id)}
                >
                  <span
                    class="cm-theme-swatch"
                    aria-hidden="true"
                    style={{
                      background: `linear-gradient(135deg, ${preset.swatch.bg} 50%, ${preset.swatch.acc} 50%)`,
                    }}
                  />
                  <span class="cm-theme-label">
                    {preset.shortLabel}
                    {isSelected ? ' ✓' : ''}
                  </span>
                </button>
              );
            })}
          </div>

          <div class="cm-section-hd">Canvas</div>
          <div class="cm-list">
            {isWeb && onWebAction && (
              <>
                <button
                  type="button"
                  role="menuitem"
                  class="cm-item"
                  onClick={() => onWebAction('openBoards')}
                >
                  <Icon name="layers" /> Boards &amp; local files…
                </button>
                <button
                  type="button"
                  role="menuitem"
                  class="cm-item"
                  onClick={() => onWebAction('openFile')}
                >
                  <Icon name="import" /> Open .semcanvas from disk…
                </button>
                {hostConfig.canInstallPwa && (
                  <button
                    type="button"
                    role="menuitem"
                    class="cm-item"
                    data-menu-install-pwa="1"
                    onClick={() => onWebAction('installPwa')}
                  >
                    <Icon name="download" /> Install local app…
                  </button>
                )}
              </>
            )}
            {!isViewer && onOpenPro && (
              <button
                type="button"
                role="menuitem"
                class="cm-item"
                data-menu-pro="1"
                onClick={onOpenPro}
              >
                <Icon name="sparkle" />
                <span>Semantic Canvas Pro</span>
                <span class={hostConfig.proLicense ? 'sc-pro-pill-active' : 'sc-pro-tag'}>
                  {hostConfig.proLicense ? 'Active' : 'PRO'}
                </span>
              </button>
            )}
            <button
              id="about-btn"
              type="button"
              role="menuitem"
              class="cm-item"
              onClick={onOpenAbout}
            >
              <Icon name="help" /> About Semantic Canvas…
            </button>
            {!isStaticHtmlViewer && (
              <a
                id="menu-feedback-link"
                role="menuitem"
                class="cm-item cm-ext-link"
                href="https://github.com/micstn/semantic-canvas/issues"
                target="_blank"
                rel="noopener noreferrer"
              >
                <Icon name="chat" />
                <span>Share feedback / Ideas ↗</span>
                <span class="cm-beta-pill">Beta</span>
              </a>
            )}
            {isWeb && (
              <a
                role="menuitem"
                class="cm-item cm-ext-link"
                href="https://marketplace.visualstudio.com/items?itemName=micstn.semantic-canvas"
                target="_blank"
                rel="noopener noreferrer"
              >
                <Icon name="external" /> VS Code &amp; Open VSX Extension ↗
              </a>
            )}
            {!isViewer && mode === 'edit' && !isEmptyCanvas && (
              <button
                type="button"
                role="menuitem"
                id="clear-btn"
                class="cm-item cm-danger"
                data-exp="clear"
                onClick={onRequestClearCanvas}
              >
                <Icon name="trash" /> Clear entire canvas…
              </button>
            )}
          </div>
        </div>
      )}

      {orgMenuOpen && mode === 'edit' && (
        <div id="orgm" role="menu" aria-label="Discover and tidy" onPointerDown={e => e.stopPropagation()}>
          <div class="orgm-section-hd">Discover &amp; Tidy</div>
          <button
            type="button"
            role="menuitem"
            data-o="suggest"
            title="Find pairs of cards worth synthesizing or comparing"
            onClick={() => onRunOrganize('suggest')}
          >
            <Icon name="merge" /> Suggest merges
          </button>
          <button
            type="button"
            role="menuitem"
            data-o="contradictions"
            title="Scan the canvas for conflicting claims or tensions"
            onClick={onRunContradictionScan}
          >
            <Icon name="alert" /> Contradiction scan
          </button>
          <button
            type="button"
            role="menuitem"
            data-o="tidy"
            title="Space out overlapping cards cleanly without changing groups"
            onClick={() => onRunOrganize('tidy')}
          >
            <Icon name="org" /> Resolve overlaps
          </button>
          {hasLayoutUndo && (
            <button type="button" role="menuitem" data-o="undo" onClick={() => onRunOrganize('undo')}>
              <Icon name="back" /> Undo arrangement
            </button>
          )}
          <div class="orgm-section-hd">Spatial Layouts &amp; Views</div>
          <button
            type="button"
            role="menuitem"
            data-o="enter-arrange"
            title="Preview themes, 1D axes, 2D quadrants & color accents safely before applying or saving as a View"
            onClick={onEnterArrange}
          >
            <Icon name="quadrant" /> Arrange layouts &amp; 2D quadrants →
          </button>
        </div>
      )}
    </Fragment>
  );
}
