// Lightweight on-screen render stats (top-right HUD). Call tick(dt, extra) once
// per frame; it smooths FPS and renders the given key/value lines. No deps.

const HUD_STYLE = [
  'position:fixed', 'top:12px', 'right:12px', 'z-index:10',
  'background:rgba(20,20,24,0.78)', 'color:#9fe6b0',
  'font:11px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace',
  'padding:8px 10px', 'border-radius:8px',
  'border:1px solid #333', 'white-space:pre', 'pointer-events:none',
  'backdrop-filter:blur(6px)', 'text-align:right',
].join(';');

export class Hud {
  readonly el: HTMLDivElement;
  private fps = 0;

  constructor() {
    this.el = document.createElement('div');
    this.el.style.cssText = HUD_STYLE;
    document.body.appendChild(this.el);
  }

  /** Update once per frame. `dt` is seconds since last frame; `extra` are extra rows. */
  tick(dt: number, extra: Array<[string, string]> = []): void {
    if (dt > 0) this.fps = this.fps === 0 ? 1 / dt : this.fps * 0.9 + (1 / dt) * 0.1;
    const rows: Array<[string, string]> = [
      ['fps', this.fps.toFixed(0)],
      ['frame', `${(dt * 1000).toFixed(1)} ms`],
      ...extra,
    ];
    this.el.textContent = rows.map(([k, v]) => `${k}  ${v}`).join('\n');
  }
}
