// Tiny DOM helpers. Text always goes in as text, never as HTML.
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'data') Object.assign(el.dataset, v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const c of children.flat(9)) if (c !== null && c !== undefined && c !== false) el.append(c);
  return el;
}

const P = {
  close: 'M6 6l12 12M18 6L6 18', minus: 'M5 12h14', plus: 'M12 5v14M5 12h14', next: 'M5 12h13M13 6l6 6-6 6', prev: 'M19 12H6M11 6l-6 6 6 6',
  map: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', walk: 'M13 4.5a1.4 1.4 0 1 0 .01 0M9 21l2.5-6L9 12l1-5 3 1 2 3h3M10 8l-3 2v3M12 15l3 2 1 4',
  orbit: 'M12 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0M3 12c0-2.5 4-4.5 9-4.500s9 2 9 4.5-4 4.5-9 4.5-9-2-9-4.5',
  search: 'M11 11m-6.5 0a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0-13 0M16 16l5 5', sun: 'M12 12m-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2',
  dusk: 'M3 18h18M6 14a6 6 0 0 1 12 0M12 3v3M4 8l2 1.500M20 8l-2 1.500M7 21h10', moon: 'M20 14.500A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.500z',
  sound: 'M4 10v4h4l5 4V6l-5 4zM16.5 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11', mute: 'M4 10v4h4l5 4V6l-5 4zM17 10l4 4M21 10l-4 4',
  voice: 'M5 5h14v10H11l-4 4v-4H5zM9 9h6M9 12h4', mic: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4', menu: 'M4 7h16M4 12h16M4 17h16',
  eye: 'M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12zM12 12m-2.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0', person: 'M12 7m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0M5.5 21c0-4.5 3-7 6.5-7s6.5 2.5 6.5 7',
  star: 'M12 3l2.7 5.8 6.3.700-4.7 4.3 1.3 6.200L12 16.9 6.4 20l1.3-6.200L3 9.500l6.3-.700z', hint: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.900c.600.5 1 1.2 1 2.100h5c0-.900.4-1.6 1-2.100A6 6 0 0 0 12 3z',
  hand: 'M8 13V5.500a1.500 1.500 0 0 1 3 0V11V4a1.500 1.500 0 0 1 3 0V11V5.500a1.500 1.500 0 0 1 3 0V12.500V9a1.500 1.500 0 0 1 3 0V14.500a6.500 6.500 0 0 1-6.500 6.500H13a6 6 0 0 1-4.700-2.300L4.600 14.200a1.600 1.600 0 0 1 2.300-2.200L8 13',
  gear: 'M4 7h8M18 7h2M15 7m-2.500 0a2.500 2.500 0 1 0 5 0a2.500 2.500 0 1 0-5 0M4 17h2M12 17h8M9 17m-2.500 0a2.500 2.500 0 1 0 5 0a2.500 2.500 0 1 0-5 0',
  target: 'M12 12m-7 0a7 7 0 1 0 14 0a7 7 0 1 0-14 0M12 2v5M12 17v5M2 12h5M17 12h5', labels: 'M4 6h9l4 4-4 4H4zM4 18h12', check: 'M5 12.500l4.5 4.500L19 7.5',
  platform: 'M4 21V9M20 21V9M4 21l16-12M4 9l16 12M3 9h18V5H3zM6 5V3h4v2M15 5l3-3', dive: 'M3 6c2.200 0 2.200-1.800 4.500-1.800S9.800 6 12 6s2.200-1.800 4.500-1.800S18.800 6 21 6M12 10v9M8 15.500l4 4 4-4', surface: 'M3 6c2.200 0 2.200-1.800 4.500-1.800S9.800 6 12 6s2.200-1.800 4.500-1.800S18.800 6 21 6M12 20v-9M8 14.500l4-4 4 4',
  layers: 'M12 3l9 4.800-9 4.800-9-4.800zM3 12.300l9 4.800 9-4.800M3 16.700l9 4.800 9-4.800',
  stop: 'M7 7h10v10H7z',
  mast: 'M8 20L11 4h2l3 16M9.500 12h5M8.800 16h6.400M10.300 8h3.400M3 20h18', jackup: 'M7 3v14M17 3v14M4 11h16l-1.500 4h-13zM10.500 11l1-6h1.500l1 6M2 19.500c2 0 2-1.500 4-1.500s2 1.500 4 1.500 2-1.500 4-1.500 2 1.500 4 1.500 2-1.500 4-1.500',
};
export function icon(name, filled = false) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  s.setAttribute('class', 'ico' + (filled ? ' filled' : ''));
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', P[name]);
  s.append(p);
  return s;
}
