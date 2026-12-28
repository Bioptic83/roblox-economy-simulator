/* Original line icons. All keys and paths are fixed application data. */
(function (root) {
  'use strict';

  const paths = {
    dice: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 8h.01M16 16h.01M12 12h.01" stroke-width="3"/>',
    shuffle: '<path d="M3 6h2c6 0 7 12 13 12h3M17.5 14.5 21 18l-3.5 3.5M3 18h2q2.6 0 5-3m4-6q2.1-3 4-3h3m-3.5-3.5L21 6l-3.5 3.5"/>',
    currency: '<ellipse cx="9" cy="6" rx="7" ry="3"/><path d="M2 6v8c0 1.7 3.2 3 6 3m-6-7c0 1.7 3.1 3 6.5 3M16 6v2"/><circle cx="16" cy="15.5" r="6"/><path d="M16 13v5"/>',
    rebirth: '<path d="M20.5 10a8.5 8.5 0 0 0-14-4.5L3 9m0-5v5h5m-4.5 5a8.5 8.5 0 0 0 14 4.5L21 15m0 5v-5h-5"/>',
    upload: '<path d="M12 15V3m-5 5 5-5 5 5M3 14v4a2.5 2.5 0 0 0 2.5 2.5h13A2.5 2.5 0 0 0 21 18v-4"/>',
    download: '<path d="M12 3v12m-5-5 5 5 5-5M3 14v4a2.5 2.5 0 0 0 2.5 2.5h13A2.5 2.5 0 0 0 21 18v-4"/>',
    help: '<circle cx="12" cy="12" r="9.3"/><path d="M9.2 9a2.9 2.9 0 0 1 5.7.3c0 2.4-2.9 2.3-2.9 4.2M12 17h.01"/>',
    info: '<circle cx="12" cy="12" r="9.3"/><path d="M12 11v5m0-9h.01"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    right: '<path d="m9 6 6 6-6 6"/>',
    reset: '<path d="M3.5 4v5.7H9M3.9 9.4a8.6 8.6 0 1 1 .5 6.3"/>',
    layers: '<path d="m12 2.5 10 5-10 5-10-5zM2 12l10 5 10-5M2 16.5l10 5 10-5"/>',
    plus: '<path d="M5 12h14M12 5v14"/>',
    sliders: '<path d="M3 6h3m4 0h11M3 12h11m4 0h3M3 18h5m4 0h9"/><circle cx="8" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="10" cy="18" r="2"/>',
    more: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.6"/>',
    play: '<path d="M5.5 4.3a1.6 1.6 0 0 1 2.4-1.4l12.4 7.7a1.6 1.6 0 0 1 0 2.8L7.9 21.1a1.6 1.6 0 0 1-2.4-1.4z" fill="currentColor" stroke="none"/>',
    donut: '<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="4.1"/><path d="M12 2.5v5.4m4.1 4.1h5.4"/>',
    pie: '<path d="M10 3a9 9 0 1 0 11 11H10ZM14 2v8h8a9.2 9.2 0 0 0-8-8Z"/>',
    bars: '<path d="M5 20v-7m7 7V4m7 16V9" stroke-width="2.8"/>',
    chart: '<path d="M3 3v17h18M7 14l4-5 4 3 6-8"/>',
    table: '<rect x="2.5" y="4" width="19" height="16" rx="2"/><path d="M2.5 9h19m-19 5.5h19M9 9v11"/>',
    check: '<path d="m4 12 5 5L20 6"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    edit: '<path d="m4.5 15.4-1 5.1 5.1-1L20 8a2.1 2.1 0 0 0 0-3l-1-1a2.1 2.1 0 0 0-3 0ZM14 6l4 4"/>',
    duplicate: '<rect x="8.5" y="8.5" width="13" height="13" rx="2"/><path d="M15 5V4a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h1"/>',
    trash: '<path d="M3 6h18m-13 0V3h8v3M5 6l1 14a1.5 1.5 0 0 0 1.5 1.3h9A1.5 1.5 0 0 0 18 20l1-14M10 10v7m4-7v7"/>',
    sparkles: '<path d="M10.1 4.3C11.9 12 12 12 19 14c-7 1.6-7 1.8-8.9 8-1.6-6.2-1.7-6.4-8.1-8 6.4-2 6.5-2 8.1-9.7ZM19 2v6m-3-3h6"/>',
    clock: '<circle cx="12" cy="12" r="9.4"/><path d="M12 6.5V12l3.7 2.4"/>',
    arrow: '<path d="M4 12h16m-7-7 7 7-7 7"/>',
    file: '<path d="M14 2.5H6a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-11zM14 3v6h6M8 13h8m-8 4h6"/>',
    target: '<circle cx="12" cy="12" r="9.3"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  };

  root.icon = (name, size = 18) =>
    `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths[name]}</svg>`;
})(globalThis);
