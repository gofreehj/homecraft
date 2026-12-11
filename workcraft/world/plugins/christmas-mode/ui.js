// Minimal native top-right HUD for the Christmas plugin:
// - One compact square button in `#corner`: pixel Christmas tree + micro countdown badge (`21天` / `21d`)
// - Clicking toggles full Christmas Mode; reveals only 2 clean icon buttons (`❄` Snowball & `♫` Music)
// - Integrates a pure pixel Christmas-tree camera icon directly into Homecraft's Photo Studio
// - Static minimap tree markers (shown only while Christmas Mode is active)

const TREE_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">
  <rect x="7" y="1" width="2" height="2" fill="#ffe169"/>
  <rect x="6" y="3" width="4" height="2" fill="#328a4f"/>
  <rect x="5" y="5" width="6" height="2" fill="#277341"/>
  <rect x="4" y="7" width="8" height="2" fill="#328a4f"/>
  <rect x="3" y="9" width="10" height="2" fill="#216337"/>
  <rect x="2" y="11" width="12" height="2" fill="#277341"/>
  <rect x="7" y="13" width="2" height="2" fill="#825635"/>
  <rect x="7" y="5" width="1" height="1" fill="#ff5a5a"/>
  <rect x="9" y="7" width="1" height="1" fill="#ffe169"/>
  <rect x="5" y="9" width="1" height="1" fill="#ffe169"/>
  <rect x="10" y="11" width="1" height="1" fill="#ff5a5a"/>
  <rect x="4" y="11" width="1" height="1" fill="#ffe169"/>
</svg>`;

const SNOWBALL_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">
  <rect x="5" y="2" width="6" height="2" fill="#ffffff"/>
  <rect x="3" y="4" width="10" height="2" fill="#ffffff"/>
  <rect x="2" y="6" width="12" height="4" fill="#eaf5ff"/>
  <rect x="3" y="10" width="10" height="2" fill="#cde4f7"/>
  <rect x="5" y="12" width="6" height="2" fill="#b4d4ee"/>
  <rect x="4" y="5" width="2" height="2" fill="#ffffff"/>
  <rect x="10" y="9" width="2" height="2" fill="#9bc3e4"/>
</svg>`;

const svgUri = svg => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
const TREE_URI = svgUri(TREE_ICON_SVG);
const SNOWBALL_URI = svgUri(SNOWBALL_ICON_SVG);

function countdownBadge(t, date = new Date()) {
  const m = date.getMonth() + 1;
  const d = date.getDate();
  if (m === 12 && d < 24) {
    const left = 25 - d;
    return t(`${left}天`, `${left}d`);
  }
  if (m === 12 && (d === 24 || d === 25)) {
    return '12/25';
  }
  return '';
}

function countdownTitle(t, active, date = new Date()) {
  const m = date.getMonth() + 1;
  const d = date.getDate();
  if (active) return t('退出圣诞模式', 'Exit Christmas mode');
  if (m === 12 && d < 24) {
    const left = 25 - d;
    return t(`距圣诞 ${left} 天 · 开启圣诞雪景`, `${left}d to Christmas · Snow mode`);
  }
  return t('开启圣诞模式', 'Christmas mode');
}

const buildCss = id => `
  #corner button[data-plugin="${id}"][data-plugin-control="toggle"] {
    position: relative;
    isolation: isolate;
    overflow: visible;
    background: transparent;
    box-shadow: none;
  }
  /* Festive Christmas red face framed by a 5-hue flowing iridescent border */
  #corner button[data-plugin="${id}"][data-plugin-control="toggle"]::before {
    content: "";
    position: absolute;
    inset: 0;
    z-index: 2;
    background: linear-gradient(180deg, #c7343a 0%, #9f2228 100%);
    box-shadow:
      inset 2px 2px 0 rgba(255, 255, 255, .34),
      inset -2px -3px 0 rgba(0, 0, 0, .40);
    pointer-events: none;
    transition: filter .16s ease, background .2s ease;
  }
  #corner button[data-plugin="${id}"][data-plugin-control="toggle"]:hover::before {
    filter: brightness(1.08);
  }
  #corner button[data-plugin="${id}"][data-plugin-control="toggle"][aria-pressed="false"]::before {
    background: linear-gradient(180deg, #982b31 0%, #741d23 100%);
  }
  #corner button[data-plugin="${id}"][data-plugin-control="toggle"] .hc-xmas-halo,
  #corner button[data-plugin="${id}"][data-plugin-control="toggle"] .hc-xmas-rim {
    position: absolute;
    overflow: hidden;
    pointer-events: none;
  }
  #corner button[data-plugin="${id}"][data-plugin-control="toggle"] .hc-xmas-halo {
    inset: -5px;
    z-index: 0;
    filter: blur(5.5px);
    opacity: .72;
    transition: opacity .2s ease;
  }
  #corner button[data-plugin="${id}"][data-plugin-control="toggle"]:hover .hc-xmas-halo {
    opacity: .94;
  }
  #corner button[data-plugin="${id}"][data-plugin-control="toggle"] .hc-xmas-rim {
    inset: -2.5px;
    z-index: 1;
    box-shadow: 0 0 0 1px rgba(0, 0, 0, .55);
  }
  #corner button[data-plugin="${id}"][data-plugin-control="toggle"] .hc-xmas-halo::before,
  #corner button[data-plugin="${id}"][data-plugin-control="toggle"] .hc-xmas-rim::before {
    content: "";
    position: absolute;
    left: 50%;
    top: 50%;
    width: 190%;
    height: 190%;
    transform: translate(-50%, -50%) rotate(0deg);
    background: conic-gradient(
      from 0deg,
      #bc82f3 0%,
      #f5b9ea 20%,
      #8d9fff 40%,
      #ff6778 60%,
      #ffba71 80%,
      #bc82f3 100%
    );
    animation: hc-xmas-aurora-spin 4.2s linear infinite;
    will-change: transform;
  }
  #corner button[data-plugin="${id}"][data-plugin-control="toggle"] > span {
    position: relative;
    z-index: 3;
  }
  #corner button[data-plugin="${id}"][data-plugin-control="toggle"] b {
    position: absolute;
    right: -5px;
    bottom: -6px;
    z-index: 5;
    padding: 1px 4px;
    font: 700 10px/1.15 var(--text);
    color: #ffe896;
    background: #6f1419;
    box-shadow: 0 0 0 1.5px var(--line);
    text-shadow: 1px 1px 0 rgba(0, 0, 0, .75);
    pointer-events: none;
    white-space: nowrap;
  }
  #corner button[data-plugin="${id}"][data-plugin-control="toggle"][aria-pressed="false"] b {
    color: #f3dc9a;
    background: #4e1418;
  }
  #corner button[data-plugin="${id}"][data-plugin-control="toggle"] b:empty {
    display: none;
  }
  #corner button[data-plugin="${id}"][data-plugin-control="snowball"] {
    transition: transform .08s ease, box-shadow .12s ease;
  }
  #corner button[data-plugin="${id}"][data-plugin-control="snowball"]:active {
    transform: scale(.92);
    box-shadow:
      0 0 0 2px var(--line),
      0 0 0 4px rgba(173, 224, 255, .9),
      inset 2px 2px 0 rgba(255, 255, 255, .36),
      inset -2px -3px 0 rgba(0, 0, 0, .38);
  }
  #corner button[data-plugin="${id}"][hidden] {
    display: none !important;
  }

  @keyframes hc-xmas-aurora-spin {
    from { transform: translate(-50%, -50%) rotate(0deg); }
    to   { transform: translate(-50%, -50%) rotate(360deg); }
  }
  @media (prefers-reduced-motion: reduce) {
    #corner button[data-plugin="${id}"][data-plugin-control="toggle"] .hc-xmas-halo::before,
    #corner button[data-plugin="${id}"][data-plugin-control="toggle"] .hc-xmas-rim::before {
      animation: none;
    }
  }

  /* On mobile, keep the 6 native top-right switches first and align the
     Christmas buttons flush on the exact same grid with zero vertical offset. */
  @media (max-width: 720px), (max-height: 520px) {
    #corner button[data-plugin="${id}"][data-plugin-control="toggle"] { order: 10; }
    #corner button[data-plugin="${id}"][data-plugin-control="snowball"] { order: 11; }
  }

  .hc-xmas-toast {
    position: fixed;
    left: 50%;
    bottom: calc(max(86px, env(safe-area-inset-bottom) + 74px));
    transform: translateX(-50%);
    z-index: 42;
    padding: 8px 14px;
    font: 600 13px/1.35 var(--text);
    color: var(--ink);
    background: var(--gui);
    box-shadow: 0 0 0 2px var(--line), inset 2px 2px 0 var(--gui-light), inset -2px -2px 0 var(--gui-shade), 0 8px 22px rgba(0, 0, 0, .3);
    pointer-events: none;
    max-width: min(360px, calc(100vw - 32px));
    text-align: center;
    opacity: 0;
    transition: opacity .2s ease;
  }
  .hc-xmas-toast.show { opacity: 1; }

  .hc-xmas-photo-ico {
    width: 18px;
    height: 18px;
    display: inline-block;
    image-rendering: pixelated;
    background: center / contain no-repeat url("${TREE_URI}");
  }
`;

export function createChristmasUI({ host, meta, options = {}, actions }) {
  host.ui.addStyle(buildCss(host.id));

  let toastTimer = null;
  const snowballEnabled = options.snowball !== false;

  // 1. Native Top-Right Corner Switches (prepended in reverse order so desktop reads:
  //    [🎄 16天] [❄] [web] [fly] [view] [photo] [weather] [sound])
  //    Christmas BGM is unified with the built-in `#soundButton` switch.
  let sbBtn = null;
  if (snowballEnabled) {
    sbBtn = host.ui.addCornerButton({
      id: 'snowball',
      icon: SNOWBALL_URI,
      label: { zh: '扔雪球', en: 'Throw Snowball' },
      onClick: () => {
        actions.throwForward();
      },
    });
  }

  const toggleBtn = host.ui.addCornerButton({
    id: 'toggle',
    icon: TREE_URI,
    label: { zh: '圣诞模式', en: 'Christmas Mode' },
    onClick: () => {
      actions.toggleActive();
      syncUI();
    },
  });
  const haloEl = document.createElement('i');
  haloEl.className = 'hc-xmas-halo';
  haloEl.setAttribute('aria-hidden', 'true');
  const rimEl = document.createElement('i');
  rimEl.className = 'hc-xmas-rim';
  rimEl.setAttribute('aria-hidden', 'true');
  const badgeEl = document.createElement('b');
  badgeEl.setAttribute('aria-hidden', 'true');
  toggleBtn.el.prepend(haloEl, rimEl);
  toggleBtn.el.append(badgeEl);

  // 2. Ephemeral Toast (used only for playful easter-egg hits such as hoop swish)
  const toastEl = document.createElement('div');
  toastEl.className = 'hc-xmas-toast';
  toastEl.setAttribute('role', 'status');
  host.ui.mount(toastEl);

  function toast(msg, ms = 2400) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms);
  }

  // 3. Built-In Photo Studio Integration: pure pixel Christmas tree icon button
  const photoTopPills = document.querySelector('#photoStudio .photo-top-pills');
  const photoAngleList = document.querySelector('#popoverScene .scene-column:first-child .scene-list');
  let photoTopBtn = null;
  let photoAngleBtn = null;
  let treeAngleSelected = false;

  function setTreeAngleSelected(on) {
    treeAngleSelected = Boolean(on);
    if (photoTopBtn) {
      photoTopBtn.classList.toggle('on', treeAngleSelected);
      photoTopBtn.setAttribute('aria-pressed', String(treeAngleSelected));
    }
    if (photoAngleBtn) {
      photoAngleBtn.classList.toggle('on', treeAngleSelected);
      photoAngleBtn.setAttribute('aria-checked', String(treeAngleSelected));
    }
  }

  function onSelectTreeAngle() {
    if (!actions.isActive()) return;
    for (const b of document.querySelectorAll('#photoStudio [data-angle]')) {
      b.classList.remove('on');
      b.setAttribute('aria-checked', 'false');
    }
    setTreeAngleSelected(true);
    actions.applyPhotoTreeAngle();
    const scenePop = document.getElementById('popoverScene');
    if (scenePop && !scenePop.hidden) {
      scenePop.hidden = true;
      const trig = document.querySelector('.photo-capsule[data-trigger-popover="scene"]');
      trig?.classList.remove('active');
      trig?.setAttribute('aria-expanded', 'false');
    }
  }

  if (photoTopPills) {
    photoTopBtn = document.createElement('button');
    photoTopBtn.type = 'button';
    photoTopBtn.className = 'photo-toggle-pill';
    photoTopBtn.dataset.plugin = host.id;
    photoTopBtn.setAttribute('aria-pressed', 'false');
    const ico = document.createElement('span');
    ico.className = 'hc-xmas-photo-ico';
    ico.setAttribute('aria-hidden', 'true');
    photoTopBtn.append(ico);
    photoTopBtn.addEventListener('click', onSelectTreeAngle, { signal: host.signal });
    photoTopPills.append(photoTopBtn);
  }

  if (photoAngleList) {
    photoAngleBtn = document.createElement('button');
    photoAngleBtn.type = 'button';
    photoAngleBtn.className = 'scene-pill';
    photoAngleBtn.dataset.plugin = host.id;
    photoAngleBtn.setAttribute('aria-checked', 'false');
    const ico = document.createElement('span');
    ico.className = 'pill-icon hc-xmas-photo-ico';
    ico.setAttribute('aria-hidden', 'true');
    photoAngleBtn.append(ico);
    photoAngleBtn.addEventListener('click', onSelectTreeAngle, { signal: host.signal });
    photoAngleList.append(photoAngleBtn);
  }

  const photoStudioEl = document.getElementById('photoStudio');
  if (photoStudioEl) {
    photoStudioEl.addEventListener('click', e => {
      if (e.target.closest('[data-angle], #photoQuickFlip, #photoClose')) {
        setTreeAngleSelected(false);
      } else if (e.target.closest('[data-ratio]') && treeAngleSelected) {
        requestAnimationFrame(() => actions.applyPhotoTreeAngle());
      }
    }, { signal: host.signal });
  }

  // 4. Minimap Christmas Tree Marker (visible only while Christmas Mode is active)
  host.ui.addMapLayer((ctx, { toScreen, dpr }) => {
    if (!actions.isActive()) return;
    for (const tr of meta.trees || []) {
      const pt = toScreen(tr.x, tr.z);
      if (!pt) continue;
      const r = 4.6 * dpr;
      ctx.fillStyle = '#0f281a';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r + 1.3 * dpr, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2b8a4e';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe169';
      ctx.fillRect(pt.x - 1.5 * dpr, pt.y - 1.5 * dpr, 3 * dpr, 3 * dpr);
    }
  });

  function syncUI() {
    const t = host.t;
    const active = actions.isActive();

    badgeEl.textContent = countdownBadge(t);
    toggleBtn.setPressed(active);
    const tTitle = countdownTitle(t, active);
    toggleBtn.el.title = tTitle;
    toggleBtn.el.setAttribute('aria-label', tTitle);

    if (sbBtn) {
      sbBtn.el.hidden = !active;
    }

    const treeTitle = t('圣诞树机位', 'Christmas Tree');
    if (photoTopBtn) {
      photoTopBtn.hidden = !active;
      photoTopBtn.title = treeTitle;
      photoTopBtn.setAttribute('aria-label', treeTitle);
    }
    if (photoAngleBtn) {
      photoAngleBtn.hidden = !active;
      photoAngleBtn.title = treeTitle;
      photoAngleBtn.setAttribute('aria-label', treeTitle);
    }
    if (!active) setTreeAngleSelected(false);
  }

  syncUI();
  host.events.on('lang', syncUI);

  host.onDispose(() => {
    if (toastTimer) clearTimeout(toastTimer);
    photoTopBtn?.remove();
    photoAngleBtn?.remove();
  });

  return { syncUI, toast };
}
