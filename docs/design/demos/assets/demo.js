// Shared prototype helpers: hourglass logo, icons, countdowns. No network, no storage of user data.
window.TC = (() => {
  const icons = {
    lock: '<path d="M7 10V7a5 5 0 0 1 10 0v3"/><rect x="5" y="10" width="14" height="10" rx="2"/>',
    unlock: '<path d="M7 10V7a5 5 0 0 1 9.6-2"/><rect x="5" y="10" width="14" height="10" rx="2"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>',
    hourglass: '<path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
    list: '<rect x="4" y="5" width="5" height="5" rx="1"/><rect x="4" y="14" width="5" height="5" rx="1"/><path d="M12 7.5h8M12 16.5h8"/>',
    filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
    sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    image: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 8"/>',
    heart: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',
    party: '<path d="M4 20l5-14 9 9z"/><path d="M14 4l1 2M19 6l-2 1M18 10l2 .5"/>',
    person: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>',
    tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.5"/>',
    check: '<path d="M5 12l5 5L20 7"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v4h16v-4"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    chevron: '<path d="M6 9l6 6 6-6"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
    logout: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    star: '<path d="M12 3l2.6 5.6L21 9.5l-4.6 4.3 1.2 6.2L12 17l-5.6 3 1.2-6.2L3 9.5l6.4-.9z"/>',
  };
  const icon = (name, extra = '') =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${icons[name]}</svg>`;

  // Hourglass mark: frame in currentColor, sand in --sand or rose.
  const hourglass = (sand = 'currentColor', cls = '') => `<svg class="${cls}" viewBox="0 0 40 50" aria-hidden="true">
    <path d="M6 3h28M6 47h28" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M9 5c0 12 9 14 9 20S9 33 9 45h22c0-12-9-14-9-20s9-8 9-20z" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/>
    <path class="sand-top" d="M12.5 9h15c-1 6-5.5 9-7.5 12-2-3-6.5-6-7.5-12z" fill="${sand}"/>
    <path class="sand-bottom" d="M11 43c1-6 6-8 9-9 3 1 8 3 9 9z" fill="${sand}"/></svg>`;

  // Fill [data-icon] placeholders and [data-logo] marks.
  const hydrate = (root = document) => {
    root.querySelectorAll('[data-icon]').forEach(el => { el.outerHTML = icon(el.dataset.icon, el.dataset.class ? `class="${el.dataset.class}"` : ''); });
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .15 });
    root.querySelectorAll('[data-reveal]').forEach(el => io.observe(el));
    root.querySelectorAll('[data-logo]').forEach(el => { el.innerHTML = hourglass(el.dataset.logo || 'currentColor'); });
  };

  // Same rule as frontend countdownText: "2d 3h 4m" above a day, else "1h 2m 3s".
  const countdownText = ms => {
    const s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60, sec = s % 60;
    if (d > 0) return `${d}d ${h}h ${m}m`;
    if (h > 0) return `${h}h ${m}m ${sec}s`;
    if (m > 0) return `${m}m ${sec}s`;
    return `${sec}s`;
  };
  const tick = () => document.querySelectorAll('[data-opens-in]').forEach(el => {
    el.textContent = 'Opens in ' + countdownText(Number(el.dataset.target) - Date.now());
  });
  // Targets are relative to now so the prototype always shows a live countdown.
  let timer;
  const arm = () => {
    document.querySelectorAll('[data-opens-in]:not([data-target])').forEach(el => { el.dataset.target = Date.now() + Number(el.dataset.opensIn) * 1000; });
    tick(); timer ??= setInterval(tick, 1000);
  };

  const toast = msg => {
    let t = document.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
    t.innerHTML = icon('check') + msg; t.classList.add('show');
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2400);
  };

  // Dialog with focus kept inside and Escape to close.
  const openDialog = (scrim, onClose) => {
    const last = document.activeElement;
    scrim.classList.add('open');
    const focusables = () => [...scrim.querySelectorAll('button, [href], input, textarea, [tabindex="0"]')];
    focusables()[0]?.focus();
    const key = e => {
      if (e.key === 'Escape') close();
      if (e.key === 'Tab') {
        const f = focusables(), first = f[0], end = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); end.focus(); }
        else if (!e.shiftKey && document.activeElement === end) { e.preventDefault(); first.focus(); }
      }
    };
    const close = () => { scrim.classList.remove('open'); document.removeEventListener('keydown', key); last?.focus(); onClose?.(); };
    document.addEventListener('keydown', key);
    scrim.addEventListener('click', e => { if (e.target === scrim) close(); }, { once: true });
    return close;
  };

  // Large glass hourglass with pink sand, glow and an orbit ring (splash, locked view).
  const bigGlass = () => `<svg class="big-glass" viewBox="0 0 200 260" aria-hidden="true">
    <defs>
      <radialGradient id="bg-glow" cx=".5" cy=".55" r=".5"><stop offset="0" stop-color="#F7A8C4" stop-opacity=".55"/><stop offset="1" stop-color="#F7A8C4" stop-opacity="0"/></radialGradient>
      <linearGradient id="bg-glass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".5" stop-color="#fff" stop-opacity=".05"/><stop offset="1" stop-color="#fff" stop-opacity=".18"/></linearGradient>
      <linearGradient id="bg-sand" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FBC7D7"/><stop offset="1" stop-color="#E0527F"/></linearGradient>
      <linearGradient id="bg-wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E9B9A0"/><stop offset="1" stop-color="#B9826C"/></linearGradient>
    </defs>
    <circle class="glow" cx="100" cy="140" r="110" fill="url(#bg-glow)"/>
    <ellipse class="orbit" cx="100" cy="150" rx="92" ry="24" fill="none" stroke="#F7B6C8" stroke-opacity=".55" stroke-width="1.5" stroke-dasharray="120 300"/>
    <path class="frame-glass" d="M52 36 C52 92 96 106 96 130 C96 154 52 168 52 224 H148 C148 168 104 154 104 130 C104 106 148 92 148 36 Z" fill="url(#bg-glass)" stroke="#FCE3EB" stroke-opacity=".8" stroke-width="2"/>
    <path class="sand-top" d="M60 50 H140 C138 86 108 100 100 122 C92 100 62 86 60 50 Z" fill="url(#bg-sand)"/>
    <path class="sand-bottom" d="M58 220 C64 182 92 170 100 164 C108 170 136 182 142 220 Z" fill="url(#bg-sand)"/>
    <rect class="stream" x="98.8" y="122" width="2.4" height="62" rx="1.2" fill="#FBC7D7"/>
    <g class="petals" fill="#F7B6C8"><path d="M86 206 c3-5 9-5 10 0 c-1 5-7 5-10 0z"/><path d="M108 210 c3-5 9-5 10 0 c-1 5-7 5-10 0z"/><path d="M96 198 c3-5 9-5 10 0 c-1 5-7 5-10 0z"/></g>
    <rect x="38" y="22" width="124" height="16" rx="6" fill="url(#bg-wood)"/><rect x="38" y="222" width="124" height="16" rx="6" fill="url(#bg-wood)"/>
    <rect x="44" y="38" width="5" height="184" rx="2.5" fill="url(#bg-wood)"/><rect x="151" y="38" width="5" height="184" rx="2.5" fill="url(#bg-wood)"/>
  </svg>`;

  return { icon, hourglass, bigGlass, hydrate, countdownText, arm, toast, openDialog };
})();
