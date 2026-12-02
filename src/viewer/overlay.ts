// DOM overlay helpers: createPanel + addSlider/addDropdown/addCheckbox/addButton/addInfo.

const PANEL_STYLE = [
  'position:fixed', 'top:12px', 'left:12px', 'z-index:10',
  'background:rgba(20,20,24,0.78)', 'color:#e8e8ec',
  'font:13px/1.6 -apple-system,system-ui,sans-serif',
  'padding:10px 14px', 'border-radius:8px',
  'border:1px solid #333', 'min-width:200px',
  'backdrop-filter:blur(6px)',
].join(';');

const SELECT_STYLE = [
  'width:100%', 'background:#1a1a1f', 'color:#e8e8ec',
  'border:1px solid #444', 'border-radius:4px',
  'padding:5px 6px', 'font:inherit', 'font-size:12px',
].join(';');

const BTN_STYLE = [
  'background:#2a2a35', 'color:#e8e8ec',
  'border:1px solid #444', 'border-radius:4px',
  'padding:5px 10px', 'font:inherit', 'cursor:pointer',
].join(';');

export interface SliderOptions {
  min: number;
  max: number;
  step?: number;
  initial: number;
  format?: (v: number) => string;
}

export class Panel {
  root: HTMLDivElement;
  body: HTMLDivElement;

  constructor(opts: { title?: string; collapsed?: boolean } = {}) {
    this.root = document.createElement('div');
    this.root.style.cssText = PANEL_STYLE;

    if (opts.title) {
      const header = document.createElement('div');
      header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;cursor:pointer';
      const title = document.createElement('span');
      title.style.cssText = 'font-size:12px';
      title.textContent = opts.title;
      const toggle = document.createElement('span');
      toggle.style.cssText = 'font-size:11px;color:#8c8c95';

      this.body = document.createElement('div');
      const collapsed = opts.collapsed ?? false;
      this.body.style.display = collapsed ? 'none' : 'block';
      toggle.textContent = collapsed ? '▶' : '▼';

      header.append(title, toggle);
      header.addEventListener('click', () => {
        const open = this.body.style.display !== 'none';
        this.body.style.display = open ? 'none' : 'block';
        toggle.textContent = open ? '▶' : '▼';
      });
      this.root.append(header, this.body);
    } else {
      this.body = this.root;
    }

    document.body.appendChild(this.root);
  }

  addInfo(text: string): HTMLDivElement {
    const el = document.createElement('div');
    el.style.cssText = 'font-size:11px;color:#8c8c95;margin:4px 0';
    el.textContent = text;
    this.body.appendChild(el);
    return el;
  }

  addLabel(text: string): void {
    const el = document.createElement('div');
    el.textContent = text;
    el.style.cssText = 'font-size:11px;text-transform:uppercase;letter-spacing:0.06em;color:#8c8c95;margin:8px 0 3px';
    this.body.appendChild(el);
  }

  addDropdown<T extends string | number>(
    options: Array<{ value: T; label: string }>,
    initial: T,
    onChange: (v: T) => void,
  ): HTMLSelectElement {
    const sel = document.createElement('select');
    sel.style.cssText = SELECT_STYLE;
    for (const o of options) {
      const opt = document.createElement('option');
      opt.value = String(o.value);
      opt.textContent = o.label;
      sel.appendChild(opt);
    }
    sel.value = String(initial);
    sel.addEventListener('change', () => {
      const v = typeof initial === 'number' ? Number(sel.value) as T : sel.value as T;
      onChange(v);
    });
    this.body.appendChild(sel);
    return sel;
  }

  addSlider(
    label: string,
    opts: SliderOptions,
    onChange: (v: number) => void,
    onInput?: (v: number) => void,
  ): HTMLInputElement {
    const fmt = opts.format ?? ((v: number) => v.toFixed(2));
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;align-items:center;gap:8px;margin:4px 0';
    const lbl = document.createElement('span');
    lbl.style.cssText = 'font-size:11px;color:#8c8c95;min-width:70px';
    lbl.textContent = label;
    const sl = document.createElement('input');
    sl.type = 'range';
    sl.min = String(opts.min);
    sl.max = String(opts.max);
    sl.step = String(opts.step ?? 0.01);
    sl.value = String(opts.initial);
    sl.style.cssText = 'flex:1';
    const val = document.createElement('span');
    val.style.cssText = 'font-size:11px;color:#8c8c95;min-width:50px;text-align:right';
    val.textContent = fmt(opts.initial);
    sl.addEventListener('input', () => {
      const v = parseFloat(sl.value);
      val.textContent = fmt(v);
      if (onInput) onInput(v);
    });
    sl.addEventListener('change', () => onChange(parseFloat(sl.value)));
    row.append(lbl, sl, val);
    this.body.appendChild(row);
    return sl;
  }

  addCheckbox(label: string, initial: boolean, onChange: (v: boolean) => void): HTMLInputElement {
    const row = document.createElement('label');
    row.style.cssText = 'display:flex;align-items:center;gap:6px;cursor:pointer;margin:4px 0';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = initial;
    cb.addEventListener('change', () => onChange(cb.checked));
    const sp = document.createElement('span');
    sp.style.cssText = 'font-size:12px';
    sp.textContent = label;
    row.append(cb, sp);
    this.body.appendChild(row);
    return cb;
  }

  addButton(label: string, onClick: () => void): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.textContent = label;
    btn.style.cssText = BTN_STYLE;
    btn.addEventListener('click', onClick);
    this.body.appendChild(btn);
    return btn;
  }

  /**
   * A nested collapsible section. Returns a Panel-like whose `add*` methods
   * append into the group's body, so controls can be organized into folders.
   */
  addGroup(title: string, opts: { collapsed?: boolean } = {}): Panel {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'margin:8px 0 4px;border-left:2px solid #333;padding-left:8px';

    const header = document.createElement('div');
    header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;cursor:pointer;margin-bottom:2px';
    const titleEl = document.createElement('span');
    titleEl.style.cssText = 'font-size:11px;text-transform:uppercase;letter-spacing:0.06em;color:#9aa0aa';
    titleEl.textContent = title;
    const toggle = document.createElement('span');
    toggle.style.cssText = 'font-size:11px;color:#8c8c95';

    const body = document.createElement('div');
    const collapsed = opts.collapsed ?? false;
    body.style.display = collapsed ? 'none' : 'block';
    toggle.textContent = collapsed ? '▶' : '▼';

    header.append(titleEl, toggle);
    header.addEventListener('click', () => {
      const open = body.style.display !== 'none';
      body.style.display = open ? 'none' : 'block';
      toggle.textContent = open ? '▶' : '▼';
    });
    wrap.append(header, body);
    this.body.appendChild(wrap);

    const child: Panel = Object.create(Panel.prototype);
    child.root = wrap;
    child.body = body;
    return child;
  }
}

export function createPanel(opts?: { title?: string; collapsed?: boolean }): Panel {
  return new Panel(opts);
}
