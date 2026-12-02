import { Fragment } from 'preact';
import { HostConfigState, QueueJobInfo, WebShellAction } from '../../shared/protocol';
import { THEME_PRESETS, ThemeId, normalizeThemeId } from '../../shared/themes';
import { CanvasMode, EDIT_TIPS } from '../canvasHelpers';
import { Icon } from '../icons';
import { JobQueuePill } from './JobQueuePill';

export type OrganizeQuickAction = 'themes' | 'concrete' | 'horizon' | 'suggest' | 'tidy' | 'undo';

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
  onOpenCustomAxis: () => void;
  onOpenQuadrant: () => void;
  onPickModel: () => void;
  onConfigureProvider: () => void;
  onSelectTheme: (theme: ThemeId) => void;
  onWebAction?: (action: WebShellAction) => void;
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
  onOpenCustomAxis,
  onOpenQuadrant,
  onPickModel,
  onConfigureProvider,
  onSelectTheme,
  onWebAction,
}: TopToolbarProps) {
  const trimmedGoal = goalText.trim();
  const activeTheme = normalizeThemeId(hostConfig.theme);
  const isWeb = hostConfig.hostKind === 'web';
  const isViewer = Boolean(hostConfig.readOnly || hostConfig.hostKind === 'viewer');
  const isRemoteWebViewer = isWeb && isViewer;
  const isStaticHtmlViewer = hostConfig.hostKind === 'viewer';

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
            title="About Semantic Canvas (Beta — feedback welcome)"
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
                ? `${hostConfig.boardTitle || 'Board'} (linked to disk file — click to manage boards)`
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
            aria-label="Discover & Organize"
            aria-haspopup="menu"
            aria-expanded={orgMenuOpen}
            title="Discover & Organize (suggest merges, scan contradictions, tidy & layouts)"
            onClick={onToggleOrgMenu}
          >
            <Icon name="org" />
          </button>
        )}
        {!isEmptyCanvas && (
          <button id="fit" type="button" onClick={onFitAll} title="Fit all notes in view (F)">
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
            title={isViewer ? 'Spotlight local search (/)' : 'Spotlight search — instant filter & AI search (/)'}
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
            title="Import sources — turn Markdown, lists, files, URLs, or text into cards"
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
                  ? 'Arrange Mode: preview 2D quadrants & color accents safely — Save as New View, Apply, or Discard.'
                  : EDIT_TIPS[tipIndex % EDIT_TIPS.length]}
              </button>
              <button
                type="button"
                class="hint-dismiss"
                aria-label="Hide tips"
                title="Hide tip bar (press ? anytime for shortcuts)"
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
            title="Ask & Debate selected notes or the entire canvas"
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
            title="Synthesize canvas or selected notes into Markdown"
            onClick={onOpenSynthesize}
          >
            <Icon name="sparkle" size={14} />
            <span>Synthesize</span>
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
        <div class="bar-sep" role="separator" aria-orientation="vertical" />
        {!isViewer && (
          <button
            id="save-btn"
            type="button"
            aria-label="Save canvas"
            title={
              isWeb
                ? hostConfig.fileBacked
                  ? 'Save directly to linked .semcanvas file (Ctrl+S)'
                  : 'Save to local browser storage (Ctrl+S)'
                : 'Save canvas (Ctrl+S)'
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
          title="Canvas Action Palette (Ctrl+K / Cmd+K)"
          class={paletteOpen ? 'active-top-btn' : undefined}
          onClick={onTogglePalette}
        >
          <Icon name="command" size={14} />
        </button>
        <button
          id="help-btn"
          type="button"
          aria-label="Guide, shortcuts & interactive demos"
          aria-expanded={helpOpen}
          title="Guide, shortcuts & interactive demos (?)"
          class={helpOpen ? 'active-top-btn' : undefined}
          onClick={onToggleHelp}
        >
          <Icon name="help" />
        </button>
        <button
          id="more-menu-btn"
          type="button"
          aria-label="Canvas menu — export, AI engine, themes & canvas actions"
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

          {!isViewer && (
            <>
              <div class="cm-section-hd">AI Engine</div>
              <p id="pn" class="cm-status">
                {hostConfig.modelAvailable
                  ? hostConfig.isDemo
                    ? 'Using Built-in Demo Mode (offline sample AI).'
                    : `AI runs on ${hostConfig.modelLabel}.`
                  : isWeb
                    ? 'Connect a free Google Gemini key, OpenAI, Anthropic, OpenRouter, local Ollama — or use GitHub Copilot in VS Code with no API keys.'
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
                    <Icon name="save" /> Install local app…
                  </button>
                )}
              </>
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
        <div id="orgm" role="menu" aria-label="Discover and organize" onPointerDown={e => e.stopPropagation()}>
          <div class="orgm-section-hd">Discover &amp; Tidy</div>
          <button
            type="button"
            role="menuitem"
            data-o="suggest"
            title="Find pairs of notes worth synthesizing or comparing"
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
            title="Space out overlapping notes cleanly without changing groups"
            onClick={() => onRunOrganize('tidy')}
          >
            <Icon name="org" /> Resolve overlaps
          </button>
          {hasLayoutUndo && (
            <button type="button" role="menuitem" data-o="undo" onClick={() => onRunOrganize('undo')}>
              <Icon name="back" /> Undo arrangement
            </button>
          )}
          <div class="orgm-section-hd">Quick Layouts (or use Arrange Mode to preview)</div>
          <button
            type="button"
            role="menuitem"
            data-o="themes"
            title="Cluster related notes into labeled theme groups"
            onClick={() => onRunOrganize('themes')}
          >
            <Icon name="themes" /> Group by theme
          </button>
          <button
            type="button"
            role="menuitem"
            data-o="concrete"
            title="Order notes along an Abstract ↔ Concrete spectrum"
            onClick={() => onRunOrganize('concrete')}
          >
            <Icon name="axis" /> <span>Abstract vs Concrete</span>
          </button>
          <button
            type="button"
            role="menuitem"
            data-o="horizon"
            title="Order notes along a Short-term ↔ Long-term spectrum"
            onClick={() => onRunOrganize('horizon')}
          >
            <Icon name="axis" /> <span>Short-term vs Long-term</span>
          </button>
          <button
            type="button"
            role="menuitem"
            data-o="custom-axis"
            title="Order notes along any two custom endpoints"
            onClick={onOpenCustomAxis}
          >
            <Icon name="axis" /> Custom axis…
          </button>
          <button
            type="button"
            role="menuitem"
            data-o="quadrant"
            title="Plot notes across two independent axes (e.g. Effort × Impact)"
            onClick={onOpenQuadrant}
          >
            <Icon name="quadrant" /> 2D Quadrant…
          </button>
        </div>
      )}
    </Fragment>
  );
}
