import { Fragment } from 'preact';
import { HostConfigState, QueueJobInfo } from '../../shared/protocol';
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
  expMenuOpen: boolean;
  cfgOpen: boolean;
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
  onToggleExpMenu: () => void;
  onTogglePalette: () => void;
  onToggleHelp: () => void;
  onToggleCfg: () => void;
  onCopyMarkdown: () => void;
  onExportJson: () => void;
  onRequestClearCanvas: () => void;
  onRunOrganize: (op: OrganizeQuickAction) => void;
  onRunContradictionScan: () => void;
  onOpenCustomAxis: () => void;
  onOpenQuadrant: () => void;
  onPickModel: () => void;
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
  expMenuOpen,
  cfgOpen,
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
  onToggleExpMenu,
  onTogglePalette,
  onToggleHelp,
  onToggleCfg,
  onCopyMarkdown,
  onExportJson,
  onRequestClearCanvas,
  onRunOrganize,
  onRunContradictionScan,
  onOpenCustomAxis,
  onOpenQuadrant,
  onPickModel,
}: TopToolbarProps) {
  const trimmedGoal = goalText.trim();

  return (
    <Fragment>
      {/* Top Toolbar with Brand Logo + Prominent Edit | Arrange Mode Switch */}
      <div id="bar" role="toolbar" aria-label="Canvas toolbar">
        {logoUrl && (
          <button
            id="brand-btn"
            class="brand-btn"
            type="button"
            aria-label="About Semantic Canvas"
            title="About Semantic Canvas"
            onClick={onOpenAbout}
          >
            <img src={logoUrl} alt="Semantic Canvas" />
          </button>
        )}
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

        {mode === 'edit' && !isEmptyCanvas && (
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
            title="Spotlight search — instant filter & AI search (/)"
            onClick={onToggleSpotlight}
          >
            <Icon name="search" />
          </button>
        )}
        {mode === 'edit' && (
          <button id="add" type="button" onClick={onAddNote} title="Create a new note (N)">
            + Note
          </button>
        )}
        {mode === 'edit' && (
          <button
            id="imb"
            type="button"
            aria-label="Import content"
            title="Import Markdown list, file, URL, editor, or clipboard"
            onClick={onImport}
          >
            <Icon name="import" />
          </button>
        )}
        <div class="hint" id="hint">
          {!hintHidden && !isEmptyCanvas && (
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
        <JobQueuePill
          running={queueState.running}
          queued={queueState.queued}
          onCancelJob={onCancelJob}
          onCancelAll={onCancelAllJobs}
        />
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
        {mode === 'edit' && !isEmptyCanvas && (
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
        {!isEmptyCanvas && (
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
        <div class="bar-sep" role="separator" aria-orientation="vertical" />
        <button
          id="save-btn"
          type="button"
          aria-label="Save canvas"
          title="Save canvas (Ctrl+S)"
          onClick={onSaveCanvas}
        >
          <Icon name="save" />
          {hasUnsaved && <span class="unsaved-dot" title="Unsaved changes" />}
        </button>
        <button
          id="exp-btn"
          type="button"
          aria-label="Export, share, or clear canvas"
          aria-haspopup="menu"
          aria-expanded={expMenuOpen}
          title="Export, share, or clear canvas"
          onClick={onToggleExpMenu}
        >
          <Icon name="share" />
        </button>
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
          id="gear"
          type="button"
          aria-label="Model settings"
          aria-expanded={cfgOpen}
          title="Model settings"
          onClick={onToggleCfg}
        >
          <Icon name="gear" />
          {!hostConfig.modelAvailable && '!'}
        </button>
      </div>

      {expMenuOpen && (
        <div id="expm" role="menu" aria-label="Export and canvas actions" onPointerDown={e => e.stopPropagation()}>
          <button
            type="button"
            role="menuitem"
            data-exp="synthesize"
            disabled={isEmptyCanvas}
            onClick={onOpenSynthesize}
          >
            <Icon name="sparkle" /> Synthesize to Markdown…
          </button>
          <button
            type="button"
            role="menuitem"
            data-exp="copy-md"
            disabled={isEmptyCanvas}
            onClick={onCopyMarkdown}
          >
            <Icon name="copy" /> Copy as Markdown
          </button>
          <button type="button" role="menuitem" data-exp="json" onClick={onExportJson}>
            <Icon name="doc" /> Export .semcanvas copy…
          </button>
          {mode === 'edit' && !isEmptyCanvas && (
            <Fragment>
              <div class="expm-sep" role="separator" />
              <button
                type="button"
                role="menuitem"
                id="clear-btn"
                class="expm-danger"
                data-exp="clear"
                onClick={onRequestClearCanvas}
              >
                <Icon name="trash" /> Clear entire canvas…
              </button>
            </Fragment>
          )}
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

      {cfgOpen && (
        <div id="cfg">
          <p id="pn">
            {hostConfig.modelAvailable
              ? hostConfig.isDemo
                ? 'Running in built-in Demo / Offline Mock mode.'
                : `Reasoning runs on ${hostConfig.modelLabel}.`
              : 'No language model found. Sign in to GitHub Copilot or switch to Demo mode.'}
          </p>
          <div class="cfg-actions">
            <button id="pick" type="button" onClick={onPickModel}>
              Select language model…
            </button>
            <button
              id="about-btn"
              class="btn-secondary"
              type="button"
              onClick={onOpenAbout}
            >
              About…
            </button>
          </div>
        </div>
      )}
    </Fragment>
  );
}
