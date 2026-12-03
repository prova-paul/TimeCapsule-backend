// Original SVG "photographs" for the prototypes. Usage: <div data-art="sunset"></div>
// Decorative: every scene is aria-hidden; give the container its own label when it stands for real content.
(() => {
  let n = 0;
  const petals = (id, pts) => pts.map(([x, y, r, rot]) =>
    `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${r})"><path d="M0 0c6-10 18-10 20 0-2 10-14 10-20 0z" fill="url(#pt${id})"/></g>`).join('');
  // Cosmos flower: 8 notched petals with a soft gradient and a golden centre.
  const PETAL = 'M0 0C-5-6-7-16-4-24L-1.5-21 0-25 1.5-21 4-24C7-16 5-6 0 0z';
  const flower = (x, y, s, c = '#F3A9C0', rot = 0) =>
    `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s / 1.6})">${[0, 45, 90, 135, 180, 225, 270, 315].map(a =>
      `<path d="${PETAL}" fill="${c}" stroke="#E0527F" stroke-opacity=".18" stroke-width=".8" transform="rotate(${a})"/>`).join('')}
      <circle r="5.5" fill="#F4C66B"/><circle r="3" fill="#E0A24A"/></g>`;
  window.TCflower = flower;

  const scenes = {
    // A couple on a hill at sunset, seen from behind (landing polaroid)
    couple: (id) => `
      <defs>
        <linearGradient id="sk${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8A6AA6"/><stop offset=".42" stop-color="#E592AE"/><stop offset=".7" stop-color="#F8B9A6"/><stop offset="1" stop-color="#FCDCC4"/></linearGradient>
        <radialGradient id="sn${id}" cx=".72" cy=".58" r=".42"><stop offset="0" stop-color="#FFF3D9"/><stop offset=".3" stop-color="#FFD2A8" stop-opacity=".85"/><stop offset="1" stop-color="#FFD2A8" stop-opacity="0"/></radialGradient>
        <linearGradient id="pt${id}"><stop offset="0" stop-color="#F7B6C8"/><stop offset="1" stop-color="#E77E9E"/></linearGradient>
      </defs>
      <rect width="400" height="300" fill="url(#sk${id})"/><rect width="400" height="300" fill="url(#sn${id})"/>
      <circle cx="290" cy="178" r="22" fill="#FFF4DC"/>
      <g fill="#fff" opacity=".35"><ellipse cx="90" cy="60" rx="60" ry="8"/><ellipse cx="250" cy="90" rx="70" ry="7"/></g>
      <path d="M0 196 Q70 176 150 188 T300 180 T400 186 V300 H0z" fill="#C98AA5" opacity=".75"/>
      <path d="M0 220 Q100 198 210 214 T400 206 V300 H0z" fill="#93587A"/>
      <path d="M0 300 V244 Q110 222 220 236 Q320 246 400 240 V300z" fill="#5A3350"/>
      <g fill="#2F1B2E">
        <ellipse cx="172" cy="196" rx="11" ry="12"/><path d="M161 200 q-4 14 -2 26 h26 q2-12-3-26z"/>
        <path d="M150 238 q-2-22 10-34 q14-6 26 0 q10 10 10 34z"/>
        <ellipse cx="203" cy="193" rx="10" ry="11"/>
        <path d="M184 238 q-2-24 8-34 q12-6 24 0 q10 10 10 34z"/>
      </g>
      <path d="M182 186 q8-8 16 0" stroke="#FFD9B8" stroke-width="1.5" fill="none" opacity=".6"/>
      ${flower(36, 262, 1.3)}${flower(78, 280, 1, '#F7C4D3', 20)}${flower(18, 296, .9, '#EE9DB8')}${flower(350, 268, 1.25, '#F3A9C0', -15)}${flower(386, 250, .9, '#FBD3DF')}${flower(318, 292, 1, '#EE9DB8', 30)}
      ${petals(id, [[300, 50, .6, 20], [120, 110, .5, -30], [360, 130, .45, 60], [50, 150, .45, 10]])}`,

    // A woman in a sun hat in a pink flower field, seen from behind (dashboard banner)
    hat: (id) => `
      <defs>
        <linearGradient id="sk${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F6C2D2"/><stop offset=".55" stop-color="#FAD7CF"/><stop offset="1" stop-color="#FCE6DA"/></linearGradient>
        <radialGradient id="sn${id}" cx=".25" cy=".55" r=".5"><stop offset="0" stop-color="#FFF5E3"/><stop offset="1" stop-color="#FFF5E3" stop-opacity="0"/></radialGradient>
        <linearGradient id="hr${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4A2C33"/><stop offset="1" stop-color="#6B3F45"/></linearGradient>
      </defs>
      <rect width="400" height="300" fill="url(#sk${id})"/><rect width="400" height="300" fill="url(#sn${id})"/>
      <path d="M0 190 Q120 170 240 186 T400 180 V300 H0z" fill="#EBA9BF"/>
      <g opacity=".9">${Array.from({ length: 22 }, (_, i) => `<circle cx="${(i * 37) % 400}" cy="${196 + (i * 13) % 24}" r="${3 + i % 3}" fill="${['#F7C4D3', '#E77E9E', '#FBD3DF'][i % 3]}"/>`).join('')}</g>
      <path d="M232 300 q-6-60 8-92 q18-26 50-26 q32 0 50 26 q14 32 8 92z" fill="#E8A9B8"/>
      <path d="M262 212 q-10 40 -4 88 h70 q6-48-4-88 q-30-18-62 0z" fill="url(#hr${id})"/>
      <ellipse cx="292" cy="158" rx="70" ry="17" fill="#C8A07E"/>
      <path d="M258 158 q2-38 34-40 q32 2 34 40z" fill="#B88D6C"/>
      <path d="M259 150 q33 9 66 0 l1 7 q-34 9 -68 0z" fill="#8C5A4A"/>
      ${flower(40, 250, 1.6)}${flower(96, 272, 1.2, '#F7C4D3', 25)}${flower(150, 246, 1, '#EE9DB8', -10)}${flower(196, 284, 1.3, '#F3A9C0')}${flower(376, 262, 1.4, '#F7C4D3', 12)}${flower(16, 290, 1.1, '#E77E9E')}`,
    // Two people on a hill at sunset
    sunset: (id) => `
      <defs>
        <linearGradient id="sk${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7C5C8E"/><stop offset=".45" stop-color="#E99AAE"/><stop offset=".75" stop-color="#F7C59F"/><stop offset="1" stop-color="#FBE1C6"/></linearGradient>
        <radialGradient id="sn${id}" cx=".62" cy=".62" r=".35"><stop offset="0" stop-color="#FFF4D6"/><stop offset=".25" stop-color="#FFD9A0" stop-opacity=".9"/><stop offset="1" stop-color="#FFD9A0" stop-opacity="0"/></radialGradient>
        <linearGradient id="pt${id}"><stop offset="0" stop-color="#F7B6C8"/><stop offset="1" stop-color="#E77E9E"/></linearGradient>
      </defs>
      <rect width="400" height="300" fill="url(#sk${id})"/><rect width="400" height="300" fill="url(#sn${id})"/>
      <circle cx="250" cy="185" r="26" fill="#FFF1D2"/>
      <path d="M0 200 Q80 170 160 190 T330 180 T400 175 V300 H0z" fill="#C9839A" opacity=".8"/>
      <path d="M0 225 Q90 200 190 215 T400 205 V300 H0z" fill="#9C5F7C"/>
      <path d="M40 300 Q120 210 230 228 Q320 240 400 232 V300z" fill="#5E3B58"/>
      <g fill="#2E1E33"><circle cx="196" cy="196" r="7"/><path d="M186 226c0-14 4-22 10-22s10 8 10 22z"/><circle cx="214" cy="194" r="7.5"/><path d="M203 226c0-15 5-24 11-24s11 9 11 24z"/><path d="M207 205 l-6 10" stroke="#2E1E33" stroke-width="3"/></g>
      ${flower(40, 270, 1.1)}${flower(72, 284, .8, '#F7C4D3')}${flower(352, 276, 1, '#F3A9C0')}${flower(380, 260, .7, '#FBD3DF')}
      ${petals(id, [[300, 60, .6, 20], [120, 40, .5, -30], [340, 120, .4, 60], [60, 90, .45, 10]])}`,

    // Mountains and a lake at dusk
    mountains: (id) => `
      <defs>
        <linearGradient id="sk${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5B6FA6"/><stop offset=".55" stop-color="#C9A3C4"/><stop offset="1" stop-color="#F6C9C0"/></linearGradient>
        <linearGradient id="lk${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E8B6C0"/><stop offset="1" stop-color="#6E7FB0"/></linearGradient>
      </defs>
      <rect width="400" height="300" fill="url(#sk${id})"/>
      <circle cx="300" cy="70" r="16" fill="#FFF3E3" opacity=".9"/>
      <path d="M0 190 L70 110 L120 160 L190 70 L260 150 L310 105 L400 185 V200 H0z" fill="#6D6A9A"/>
      <path d="M190 70 L172 92 L182 90 L190 100 L198 88 L208 92z" fill="#F4EEF5"/>
      <path d="M310 105 L297 120 L306 119 L312 126 L318 117z" fill="#F4EEF5"/>
      <path d="M0 200 L60 150 L110 185 L170 140 L240 190 L300 160 L400 200z" fill="#4A4A7C"/>
      <rect y="200" width="400" height="100" fill="url(#lk${id})"/>
      <path d="M0 200 L70 250 L120 222 L190 290 L260 230 L310 262 L400 205z" fill="#6D6A9A" opacity=".35"/>
      <g stroke="#FFF" stroke-opacity=".35" stroke-width="2"><path d="M40 230h60M180 248h80M290 270h50"/></g>`,

    // Letter with pressed flowers
    letter: (id) => `
      <defs><linearGradient id="bg${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FCE8EE"/><stop offset="1" stop-color="#F3CBD8"/></linearGradient>
      <linearGradient id="pt${id}"><stop offset="0" stop-color="#F7B6C8"/><stop offset="1" stop-color="#E77E9E"/></linearGradient></defs>
      <rect width="400" height="300" fill="url(#bg${id})"/>
      <g transform="rotate(-6 200 150)">
        <rect x="95" y="55" width="220" height="190" rx="6" fill="#FFFDF9"/>
        <g stroke="#E3CFD6" stroke-width="2"><path d="M120 110h170M120 132h170M120 154h170M120 176h130M120 198h150"/></g>
        <text x="122" y="94" font-family="Lora, serif" font-style="italic" font-size="20" fill="#8E3456">Dear Future Me,</text>
      </g>
      <g stroke="#7FA36B" stroke-width="3" fill="none"><path d="M300 250 Q290 200 320 150"/><path d="M60 80 Q80 120 70 170"/></g>
      ${flower(320, 150, 1.4)}${flower(305, 195, 1, '#FBD3DF')}${flower(62, 78, 1.2, '#F7C4D3')}${flower(78, 120, .8)}
      ${petals(id, [[350, 60, .7, 30], [40, 230, .6, -20], [250, 30, .5, 80]])}`,

    // Graduation caps in the sky
    grad: (id) => `
      <defs><linearGradient id="sk${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6F8CCF"/><stop offset=".6" stop-color="#B8C7EE"/><stop offset="1" stop-color="#F8D9E2"/></linearGradient></defs>
      <rect width="400" height="300" fill="url(#sk${id})"/>
      <g fill="#FFF" opacity=".75"><ellipse cx="80" cy="70" rx="40" ry="12"/><ellipse cx="310" cy="50" rx="50" ry="14"/><ellipse cx="250" cy="110" rx="30" ry="9"/></g>
      ${[[110, 140, -15, 1], [210, 90, 10, 1.25], [300, 160, 25, .9], [170, 200, -30, .8]].map(([x, y, r, s]) =>
        `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M-34 0 L0 -14 L34 0 L0 14z" fill="#1C2140"/><path d="M-20 6 v12 q20 10 40 0 v-12 L0 14z" fill="#2A2F55"/><path d="M0 0 L26 8 v18" stroke="#E7B98A" stroke-width="2.5" fill="none"/><circle cx="26" cy="27" r="3.5" fill="#E7B98A"/></g>`).join('')}
      <g>${Array.from({ length: 26 }, (_, i) => `<rect x="${(i * 53) % 400}" y="${(i * 37) % 280}" width="5" height="9" rx="1" fill="${['#F3A9C0', '#E7B98A', '#FFF', '#B5476B'][i % 4]}" transform="rotate(${i * 29} ${(i * 53) % 400} ${(i * 37) % 280})"/>`).join('')}</g>
      <path d="M0 270 Q200 240 400 270 V300 H0z" fill="#9CB57F"/>`,

    // Beach at golden hour
    beach: (id) => `
      <defs><linearGradient id="sk${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F2A4B4"/><stop offset=".6" stop-color="#FBD0B5"/><stop offset="1" stop-color="#FDE7D2"/></linearGradient>
      <linearGradient id="se${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7EA7C9"/><stop offset="1" stop-color="#A9C9DC"/></linearGradient></defs>
      <rect width="400" height="300" fill="url(#sk${id})"/>
      <circle cx="200" cy="160" r="40" fill="#FFF0D4"/>
      <rect y="160" width="400" height="70" fill="url(#se${id})"/>
      <g stroke="#FFF" stroke-opacity=".6" stroke-width="2" fill="none"><path d="M150 172h100M120 186h160M80 202h90M230 202h110"/></g>
      <path d="M0 225 Q100 210 200 228 T400 222 V300 H0z" fill="#F3D9BE"/>
      <path d="M0 240 Q120 228 220 244 T400 238" stroke="#FFF" stroke-width="3" fill="none" opacity=".8"/>
      <g fill="#3A2A3E"><path d="M70 250c0-30 5-50 12-50s12 20 12 50z"/><circle cx="82" cy="192" r="8"/></g>
      <path d="M330 230 q6-60-14-110" stroke="#5E4A3A" stroke-width="5" fill="none"/>
      <g fill="#4E7A5A"><path d="M316 120q-40-6-58 18 30-14 58-18z"/><path d="M316 120q40-10 62 10-32-6-62-10z"/><path d="M316 120q-10-30 10-46-4 26-10 46z"/></g>`,

    // Cherry blossom branch
    bloom: (id) => `
      <defs><linearGradient id="bg${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF6F3"/><stop offset="1" stop-color="#F6D3DE"/></linearGradient>
      <linearGradient id="pt${id}"><stop offset="0" stop-color="#F7B6C8"/><stop offset="1" stop-color="#E77E9E"/></linearGradient></defs>
      <rect width="400" height="300" fill="url(#bg${id})"/>
      <path d="M0 60 Q120 90 200 140 T400 180" stroke="#6B4A4F" stroke-width="7" fill="none" stroke-linecap="round"/>
      <path d="M150 112 Q170 70 220 55 M260 160 Q300 220 280 270" stroke="#6B4A4F" stroke-width="4" fill="none" stroke-linecap="round"/>
      ${flower(70, 72, 1.5)}${flower(130, 100, 1.2, '#FBD3DF')}${flower(205, 58, 1.3, '#F7C4D3')}${flower(190, 140, 1.6)}${flower(250, 158, 1.1, '#FBD3DF')}${flower(290, 240, 1.3)}${flower(340, 172, 1.4, '#F7C4D3')}
      ${petals(id, [[90, 200, .8, 30], [160, 250, .6, -40], [330, 80, .7, 10], [380, 260, .5, 70]])}`,
  };

  // Paints every unpainted [data-art]; call again after inserting new ones.
  window.paintArt = () => {
    for (const el of document.querySelectorAll('[data-art]:not([data-painted])')) {
      const id = ++n;
      el.dataset.painted = '';
      el.innerHTML = `<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${scenes[el.dataset.art](id)}</svg>`;
    }
  };
  // Corner sprays of cosmos with stems and buds, as on the board.
  const spray = side => {
    const f = side === 'right' ? -1 : 1;
    return `<svg viewBox="0 0 220 220" aria-hidden="true" focusable="false"><g transform="${f < 0 ? 'translate(220 0) scale(-1 1)' : ''}">
      <g stroke="#8BA672" stroke-width="2.2" fill="none" stroke-linecap="round"><path d="M10 220 Q40 150 90 110"/><path d="M30 220 Q70 180 150 160"/><path d="M0 200 Q20 120 30 60"/><path d="M60 140 q20-10 30-30"/></g>
      <g fill="#9DB884"><path d="M50 170 q-14-14 -6-26 q12 8 6 26z"/><path d="M110 170 q10-16 26-14 q-8 14 -26 14z"/></g>
      ${flower(90, 108, 2.2, '#F3A9C0', 10)}${flower(150, 160, 1.8, '#F7C4D3', -20)}${flower(30, 62, 1.7, '#EE9DB8', 30)}${flower(92, 112 + 60, 1.3, '#FBD3DF')}
      <ellipse cx="62" cy="138" rx="6" ry="9" fill="#E77E9E" transform="rotate(30 62 138)"/><ellipse cx="185" cy="150" rx="5" ry="8" fill="#F3A9C0" transform="rotate(-50 185 150)"/></g></svg>`;
  };
  window.paintFlowers = () => document.querySelectorAll('[data-flowers]:not([data-painted])').forEach(el => { el.dataset.painted = ''; el.innerHTML = spray(el.dataset.flowers); el.setAttribute('aria-hidden', 'true'); });
  window.paintArt();
  window.paintFlowers();
})();
