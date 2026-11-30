import { clamp, isGroupCollapsed, nextGroupCollapsed, nextZoomLevel, zoomLevel } from './layout';

export interface CameraState {
  S: number;
  PX: number;
  PY: number;
}

export interface WorldBounds {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface CameraCallbacks {
  onTierChange: (level: 0 | 1 | 2, collapsed: boolean, state: CameraState) => void;
  onViewportMove: (bounds: WorldBounds, state: CameraState) => void;
  onSettle: (state: CameraState) => void;
}

/**
 * Imperative rAF camera controller: drives `#world` GPU transform and `#view` dot-grid
 * directly on the DOM at 60 FPS without triggering Preact virtual DOM reconciliation on
 * every wheel/pointermove frame.
 */
export class CameraController {
  private state: CameraState;
  private level: 0 | 1 | 2;
  private collapsed: boolean;
  private worldEl: HTMLElement | null = null;
  private viewEl: HTMLElement | null = null;
  private zoomPctEl: HTMLElement | null = null;
  private rafId: number | null = null;
  private settleTimer: number | null = null;
  private lastEmittedState: CameraState;

  constructor(
    initial: CameraState,
    private readonly callbacks: CameraCallbacks
  ) {
    this.state = { ...initial };
    this.level = zoomLevel(initial.S);
    this.collapsed = isGroupCollapsed(initial.S);
    this.lastEmittedState = { ...initial };
  }

  attach(els: {
    worldEl: HTMLElement | null;
    viewEl: HTMLElement | null;
    zoomPctEl?: HTMLElement | null;
  }): void {
    this.worldEl = els.worldEl;
    this.viewEl = els.viewEl;
    this.zoomPctEl = els.zoomPctEl ?? null;
    this.applyDomNow();
  }

  getState(): CameraState {
    return this.state;
  }

  getLevel(): 0 | 1 | 2 {
    return this.level;
  }

  isCollapsed(): boolean {
    return this.collapsed;
  }

  getWorldBounds(viewportW?: number, viewportH?: number): WorldBounds {
    const w = viewportW ?? (typeof window !== 'undefined' ? window.innerWidth : 1280);
    const h = viewportH ?? (typeof window !== 'undefined' ? window.innerHeight : 800);
    const { S, PX, PY } = this.state;
    const safeS = Math.max(0.05, S);
    return {
      x0: -PX / safeS,
      y0: -PY / safeS,
      x1: (w - PX) / safeS,
      y1: (h - PY) / safeS,
    };
  }

  setState(next: CameraState, options?: { immediate?: boolean }): void {
    const clamped: CameraState = {
      S: clamp(next.S, 0.15, 4),
      PX: next.PX,
      PY: next.PY,
    };
    this.state = clamped;

    const nextLevel = nextZoomLevel(clamped.S, this.level);
    const nextCollapsed = nextGroupCollapsed(clamped.S, this.collapsed);
    const tierChanged = nextLevel !== this.level || nextCollapsed !== this.collapsed;
    this.level = nextLevel;
    this.collapsed = nextCollapsed;

    if (options?.immediate) {
      if (this.rafId !== null && typeof window !== 'undefined') {
        window.cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      this.applyDomNow();
      this.lastEmittedState = { ...clamped };
      if (tierChanged) {
        this.callbacks.onTierChange(this.level, this.collapsed, { ...clamped });
      }
      this.callbacks.onViewportMove(this.getWorldBounds(), { ...clamped });
      this.callbacks.onSettle({ ...clamped });
      return;
    }

    if (tierChanged) {
      this.applyDomNow();
      this.lastEmittedState = { ...clamped };
      this.callbacks.onTierChange(this.level, this.collapsed, { ...clamped });
    } else {
      this.scheduleFrame();
    }
    this.scheduleSettle();
  }

  panTo(px: number, py: number): void {
    this.setState({ S: this.state.S, PX: px, PY: py });
  }

  zoomAt(factor: number, sx: number, sy: number): void {
    const v = this.state;
    const nextS = clamp(v.S * factor, 0.15, 4);
    const wx = (sx - v.PX) / v.S;
    const wy = (sy - v.PY) / v.S;
    this.setState({ S: nextS, PX: sx - wx * nextS, PY: sy - wy * nextS });
  }

  private scheduleFrame(): void {
    if (this.rafId !== null || typeof window === 'undefined') return;
    this.rafId = window.requestAnimationFrame(() => {
      this.rafId = null;
      this.applyDomNow();
      const s = this.state;
      const last = this.lastEmittedState;
      const dx = Math.abs(s.PX - last.PX);
      const dy = Math.abs(s.PY - last.PY);
      const ds = Math.abs(s.S - last.S) / Math.max(0.1, last.S);
      if (dx >= 72 || dy >= 72 || ds >= 0.08) {
        this.lastEmittedState = { ...s };
        this.callbacks.onViewportMove(this.getWorldBounds(), { ...s });
      }
    });
  }

  private scheduleSettle(): void {
    if (typeof window === 'undefined') return;
    if (this.settleTimer !== null) {
      window.clearTimeout(this.settleTimer);
    }
    this.settleTimer = window.setTimeout(() => {
      this.settleTimer = null;
      const snapshot = { ...this.state };
      this.lastEmittedState = snapshot;
      this.callbacks.onViewportMove(this.getWorldBounds(), snapshot);
      this.callbacks.onSettle(snapshot);
    }, 120);
  }

  private applyDomNow(): void {
    const { S, PX, PY } = this.state;
    if (this.worldEl) {
      this.worldEl.style.transform = `translate3d(${PX}px, ${PY}px, 0) scale(${S})`;
    }
    if (this.viewEl) {
      const dotStep = Math.max(14, 28 * S);
      this.viewEl.style.backgroundSize = `${dotStep}px ${dotStep}px`;
      this.viewEl.style.backgroundPosition = `${PX}px ${PY}px`;
      this.viewEl.style.setProperty('--dot-step', `${dotStep}px`);
      this.viewEl.style.setProperty('--dot-x', `${PX}px`);
      this.viewEl.style.setProperty('--dot-y', `${PY}px`);
      this.viewEl.classList.toggle('dots-hidden', S < 0.35);
    }
    if (this.zoomPctEl) {
      this.zoomPctEl.textContent = `${Math.round(S * 100)}%`;
    }
  }

  dispose(): void {
    if (typeof window === 'undefined') return;
    if (this.rafId !== null) window.cancelAnimationFrame(this.rafId);
    if (this.settleTimer !== null) window.clearTimeout(this.settleTimer);
    this.rafId = null;
    this.settleTimer = null;
  }
}
