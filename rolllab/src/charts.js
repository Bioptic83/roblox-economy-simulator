/* Interactive SVG charts, rendered locally without charting dependencies. */
(function (root) {
  'use strict';

  const { escape: esc, number, percent } = root.RollFormat;
  // Drop identity is independent of rarity. Adjacent hues stay distinct in the legend.
  const palette = ['#7956f5', '#4389fc', '#20c5ac', '#ffb338', '#ff745e', '#e455b6',
    '#4bb2ef', '#a568e6', '#7bb757', '#e8903e', '#db6284', '#5675cb'];
  const color = i => palette[i] || `hsl(${Math.round((i * 137.51) % 360)} 65% 52%)`;

  function wedge(start, fraction) {
    const end = start + fraction;
    const gap = Math.min(0.0034, fraction * 0.21);
    const a = start + gap / 2;
    const b = end - gap / 2;
    const large = b - a > 0.5 ? 1 : 0;
    const point = (f, r) => `${110 + r * Math.sin(2 * Math.PI * f)} ${110 - r * Math.cos(2 * Math.PI * f)}`;
    return `M${point(a, 104)}A104 104 0 ${large} 1 ${point(b, 104)}L${point(b, 72)}A72 72 0 ${large} 0 ${point(a, 72)}Z`;
  }

  function distribution(host, { drops, chances, result, mode }) {
    const shown = result ? result.counts.map(n => n / result.rolls) : chances;
    const header = '<div class="legend-row legend-head"><span>Drop</span><span>Expected</span><span>Simulated</span></div>';
    const label = i => `${esc(drops[i].name)} · ${percent(chances[i], true)} expected` +
      (result ? ` · ${number(result.counts[i])} of ${number(result.rolls)} rolls` : '');
    function row(i, bar = false) {
      const name = `<span class="text-with-dot"><span class="dot"></span><span class="truncated">${esc(drops[i].name)}</span></span>`;
      return `<button class="legend-row" data-index="${i}" style="--dot:${color(i)}" title="${label(i)}" aria-pressed="false">
        ${name}<span>${percent(chances[i], true)}</span><span>${result ? percent(shown[i], true) : '—'}</span>
        ${bar ? `<span class="tracks">
          <span style="width:${chances[i] * 100}%"></span>
          ${result ? `<span style="width:${shown[i] * 100}%"></span>` : ''}
        </span>` : ''}
      </button>`;
    }
    const center = (i = -1) => {
      const value = i < 0 ? (result ? number(result.rolls) : '100%')
        : (result ? number(result.counts[i]) : percent(shown[i]));
      const label = i < 0 ? (result ? 'Total rolls' : 'Expected') : esc(drops[i].name);
      return `<strong class="${value.length > 7 ? 'wide-number' : ''}">${value}</strong><span class="truncated">${label}</span>`;
    };
    if (mode === 'donut') {
      let position = 0;
      const segments = shown.map((p, i) => {
        if (!p) return '';
        const attrs = `data-index="${i}" class="sector"`;
        const sector = p === 1
          ? `<circle ${attrs} cx="110" cy="110" r="88" fill="none" stroke="${color(i)}" stroke-width="32"/>`
          : `<path ${attrs} d="${wedge(position, p)}" fill="${color(i)}"/>`;
        position += p;
        return sector;
      }).join('');
      host.innerHTML = `<div class="donut-layout">
        <div class="donut-wrap">
          <svg class="donut" viewBox="0 0 220 220" aria-hidden="true">${segments}</svg>
          <div class="donut-center" aria-hidden="true">${center()}</div>
        </div>
        <div class="legend">${header}${drops.map((_, i) => row(i)).join('')}</div>
      </div>`;
    } else {
      host.innerHTML = `<div class="legend bar-legend">${header}${drops.map((_, i) => row(i, true)).join('')}</div>`;
    }

    const nodes = [...host.querySelectorAll('[data-index]')];
    const middle = host.querySelector('.donut-center');
    let pinned = -1;
    function highlight(i) {
      if (middle) middle.innerHTML = center(i);
      for (const node of nodes) {
        const index = Number(node.dataset.index);
        node.classList.toggle('dim', i >= 0 && index !== i);
        node.classList.toggle('lit', i === index);
        if (node.tagName === 'BUTTON') node.setAttribute('aria-pressed', String(pinned === index));
      }
    }
    for (const node of nodes) {
      const index = Number(node.dataset.index);
      node.onpointerenter = () => highlight(index);
      node.onpointerleave = () => highlight(pinned);
      node.onfocus = () => highlight(index);
      node.onblur = () => highlight(pinned);
      node.onclick = () => {
        pinned = pinned === index ? -1 : index;
        highlight(pinned);
      };
    }
    host.onkeydown = event => {
      if (event.key === 'Escape') {
        pinned = -1;
        highlight(pinned);
      }
    };
  }

  // Keep a single resize observer per chart. Redrawing must not change its outer size.
  const observers = new WeakMap();
  function release(host) {
    observers.get(host)?.();
    observers.delete(host);
  }

  let gradientId = 0;
  function xTicks(points, available) {
    const count = Math.max(1, Math.min(8, Math.floor(available / 54)));
    if (points.length <= count + 1) return points.map((_, i) => i);
    const first = points[0].x;
    const last = points.at(-1).x;
    const range = last - first;
    const sizes = first === 0 ? [1, 2, 5, 10, 20, 25, 50, 100] : [1, 2, 2.5, 5, 10];
    const step = sizes.find(value => range / value <= count) || range;
    const result = [0];
    const spacing = range * 39 / available;
    for (let i = 1; i < points.length - 1; i++) {
      const x = points[i].x;
      if (x % step === 0 && x - first >= spacing && last - x >= spacing) result.push(i);
    }
    result.push(points.length - 1);
    return result;
  }

  function lineChart(host, options) {
    const { points, name, xText, yText, detail, active = points.length - 1, ceiling } = options;
    const id = `area-${++gradientId}`;
    let current = active;
    let inspecting = false;
    let width = 0;
    let height = 0;
    host.tabIndex = 0;
    host.setAttribute('role', 'slider');
    host.setAttribute('aria-label', name);
    host.setAttribute('aria-valuemin', points[0].x);
    host.setAttribute('aria-valuemax', points.at(-1).x);

    function draw() {
      if (!host.clientWidth || (width === host.clientWidth && height === host.clientHeight)) return;
      width = host.clientWidth;
      height = host.clientHeight;
      const maximum = Math.max(...points.map(p => p.y)) || 1;
      const unit = 10 ** Math.floor(Math.log10(maximum / 4));
      const step = [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 7.5, 8, 10].find(s => s * unit * 4 >= maximum) || 10;
      const top = Math.min(ceiling ?? Infinity, 4 * step * unit);
      const ticks = Array.from({ length: 5 }, (_, i) => top * i / 4);
      const left = Math.max(40, ...ticks.map(t => yText(t).length * 7.1 + 13));
      const right = width - Math.max(16, xText(points.at(-1).x).length * 3.6);
      const floor = height - 31;
      const y = v => floor - (floor - 15) * (v / top);
      const x = i => points.length === 1 ? (left + right) / 2 :
        left + (right - left) * (points[i].x - points[0].x) / (points.at(-1).x - points[0].x);
      const xy = i => `${x(i)} ${y(points[i].y)}`;
      const grid = ticks.map(t => `<line x1="${left}" y1="${y(t)}" x2="${right}" y2="${y(t)}" class="grid-line"/>
        <text x="${left - 12}" y="${y(t) + 4}" text-anchor="end">${esc(yText(t))}</text>`).join('');
      const labels = xTicks(points, right - left).map(i =>
        `<text x="${x(i)}" y="${height - 6}" text-anchor="middle">${esc(xText(points[i].x))}</text>`).join('');
      const path = 'M' + points.map((_, i) => xy(i)).join('L');
      const last = points.length - 1;
      host.innerHTML = `<svg viewBox="0 0 ${width} ${height}" aria-hidden="true">
        <defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stop-color="#7651ff" stop-opacity=".22"/>
          <stop offset="100%" stop-color="#7651ff" stop-opacity=".015"/>
        </linearGradient></defs>
        ${grid}${labels}
        <path d="${path}L${x(last)} ${floor}H${x(0)}Z" fill="url(#${id})"/>
        <path d="${path}" class="trend-line"/>
        ${points.length <= 16 ? points.map((p, i) => `<circle class="point" cx="${x(i)}" cy="${y(p.y)}" r="3.5"/>`).join('') : ''}
        <line class="guide-line" y2="${floor}"/>
        <circle class="point cursor-dot" r="5.5"/>
      </svg><div class="plot-value" hidden></div>`;
      const dot = host.querySelector('.cursor-dot');
      const guide = host.querySelector('.guide-line');
      const tip = host.querySelector('.plot-value');
      function inspect(i, show = true) {
        current = i;
        inspecting = show;
        const px = x(i);
        const py = y(points[i].y);
        const text = detail(points[i]);
        host.setAttribute('aria-valuenow', points[i].x);
        host.setAttribute('aria-valuetext', text);
        dot.setAttribute('cx', px);
        dot.setAttribute('cy', py);
        guide.setAttribute('x1', px);
        guide.setAttribute('x2', px);
        guide.setAttribute('y1', py);
        tip.hidden = !show;
        if (show) {
          tip.textContent = text;
          tip.style.left = Math.max(0, Math.min(width - tip.offsetWidth, px - tip.offsetWidth / 2)) + 'px';
          tip.style.top = (py > tip.offsetHeight + 12 ? py - tip.offsetHeight - 12 : py + 12) + 'px';
        }
      }
      inspect(current, inspecting);
      host.onpointerdown = host.onpointermove = event => {
        const pos = event.clientX - host.getBoundingClientRect().left;
        let i = 0;
        while (i < last && pos > (x(i) + x(i + 1)) / 2) i++;
        inspect(i);
      };
      host.onpointerleave = () => inspect(active, false);
      host.onfocus = () => inspect(current);
      host.onblur = () => inspect(active, false);
      host.onkeydown = event => {
        const actions = {
          ArrowRight: Math.min(current + 1, last), ArrowUp: Math.min(current + 1, last),
          ArrowLeft: Math.max(0, current - 1), ArrowDown: Math.max(0, current - 1),
          Home: 0, End: last, Escape: active,
        };
        if (Object.hasOwn(actions, event.key)) {
          event.preventDefault();
          inspect(actions[event.key], event.key !== 'Escape');
        }
      };
    }

    release(host);
    draw();
    let pending;
    const observer = new ResizeObserver(() => {
      // Painting an SVG inside a resize callback can cause a resize loop on WebKit.
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(draw);
    });
    observer.observe(host);
    observers.set(host, () => {
      cancelAnimationFrame(pending);
      observer.disconnect();
    });
  }

  root.RollCharts = { color, distribution, lineChart, release };
})(globalThis);
