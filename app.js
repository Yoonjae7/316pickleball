(() => {
  'use strict';

  /* ── Things the venue may want to change ───────────────────────── */
  const CONFIG = {
    // Replace with the official Naver Place / 예약 link when you have it.
    naverUrl: 'https://map.naver.com/p/search/316%ED%94%BC%ED%81%B4%EB%B3%BC',
    eventEnds: '2026-12-31T23:59:59+09:00',
  };

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  $$('[data-naver]').forEach(a => { a.href = CONFIG.naverUrl; });

  /* ── The court, drawn in true one-point perspective (feet) ─────── */
  const stage = $('#stage'), scene = $('#scene'), wall = $('#wall'), hint = $('#hint'), hero = $('.hero');
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs = {}) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    scene.appendChild(n);
    return n;
  };
  const C = { wall: '#E8903A', olive: '#8B9A4C', court: '#3F5B48', line: '#F8F6F0', ink: '#18222B', ball: '#F4C430' };

  const parts = {
    wall: el('rect', { fill: C.wall }),
    blocks: el('path', { stroke: C.ink, 'stroke-opacity': '.07', fill: 'none' }),
    floor: el('rect', { fill: C.olive }),
    court: el('path', { fill: C.court }),
    lines: el('path', { fill: C.line }),
    mesh: el('path', { stroke: C.ink, 'stroke-opacity': '.55', fill: 'none' }),
    posts: el('path', { stroke: C.ink, fill: 'none' }),
    tape: el('path', { stroke: C.line, fill: 'none' }),
    shadow: el('ellipse', { fill: C.ink }),
    ball: el('g'),
  };
  const holes = [[0, 0], [.52, -.2], [-.5, .24], [.14, .56], [-.16, -.55], [.46, .38], [-.5, -.32]];
  const sub = (tag, attrs) => { const n = el(tag, attrs); parts.ball.appendChild(n); return n; };
  sub('circle', { r: 1, fill: C.ball });
  holes.forEach(([x, y]) => sub('circle', { cx: x, cy: y, r: .12, fill: '#9A7410' }));

  let W = 0, H = 0, floorY = 0, f = 0, progress = 0, lastW = 0, lastH = 0, logoTop = 0, logoH = 0;
  const logo = $('.hero-logo'), words = [$('.eyebrow'), $('.headline'), $('.cta')];
  const CAM = 10; // camera height, ft

  function measure() {
    W = stage.clientWidth; H = stage.clientHeight;
    const wide = W >= 900;
    const netWidth = wide ? Math.min(W * .52, H * 1.02) : Math.min(W * .98, H * .62);
    f = netWidth * 36 / 22;
    logo.style.transform = '';
    words.forEach(n => { n.style.transform = ''; });
    const top = stage.getBoundingClientRect().top;
    const box = logo.getBoundingClientRect();
    logoTop = box.top - top; logoH = box.height;
    floorY = clamp(wall.offsetTop + wall.offsetHeight + H * .035, H * .6, H * .84);
    scene.setAttribute('viewBox', `0 0 ${W} ${H}`);
  }

  function draw(t, bounce = 0) {
    const D = 14 - 6 * t;                       // the camera walks forward as you scroll
    const hor = floorY - f * CAM / (52 + D);
    const P = (X, Z, Y = 0) => {
      const z = Math.max(Z + D, 3);
      return [(W / 2 + f * X / z), (hor + f * (CAM - Y) / z)];
    };
    const pt = p => p[0].toFixed(1) + ' ' + p[1].toFixed(1);
    const quad = (x0, x1, z0, z1) => `M${pt(P(x0, z0))}L${pt(P(x1, z0))}L${pt(P(x1, z1))}L${pt(P(x0, z1))}Z`;

    parts.wall.setAttribute('width', W); parts.wall.setAttribute('height', floorY);
    parts.floor.setAttribute('y', floorY - .5); parts.floor.setAttribute('width', W);
    parts.floor.setAttribute('height', Math.max(0, H - floorY + 1));

    // painted block wall
    let b = '';
    const bh = 26, bw = 62;
    for (let y = floorY - bh, row = 0; y > 0; y -= bh, row++) {
      b += `M0 ${y.toFixed(1)}H${W}`;
      for (let x = (row % 2) * bw / 2; x < W; x += bw) b += `M${x} ${y.toFixed(1)}v${bh}`;
    }
    parts.blocks.setAttribute('d', b);

    parts.court.setAttribute('d', quad(-10, 10, 0, 44));
    const k = .11;
    let l = quad(-10 - k, -10 + k, 0, 44) + quad(10 - k, 10 + k, 0, 44);
    [0, 15, 29, 44].forEach(z => { l += quad(-10 - k, 10 + k, z - .17, z + .17); });
    l += quad(-k, k, 0, 15) + quad(-k, k, 29, 44);
    parts.lines.setAttribute('d', l);

    let m = '';
    for (let i = 1; i < 44; i++) {
      const X = -11 + i * .5;
      m += `M${pt(P(X, 22, 2.83 + .17 * Math.abs(X) / 11))}L${pt(P(X, 22, .25))}`;
    }
    for (let j = 0; j < 6; j++) m += `M${pt(P(-11, 22, .25 + j * .45))}L${pt(P(11, 22, .25 + j * .45))}`;
    parts.mesh.setAttribute('d', m);
    parts.posts.setAttribute('d', [-11, 11].map(X => `M${pt(P(X, 22, 3.1))}L${pt(P(X, 22))}`).join(''));
    parts.posts.setAttribute('stroke-width', Math.max(3, f * .3 / (22 + D)));
    const sag = P(0, 22, 2.83); sag[1] += 2;
    parts.tape.setAttribute('d', `M${pt(P(-11, 22, 3))}Q${pt(sag)} ${pt(P(11, 22, 3))}`);
    parts.tape.setAttribute('stroke-width', Math.max(3, f * .22 / (22 + D)));

    // one rally shot, over the net
    const X = 3.6 - 8 * t, Z = 7 + 27 * t;
    const Y = 2.6 * (1 - t) + .45 * t + 16.8 * t * (1 - t) + bounce * (1 - clamp(t * 12));
    const r = f * .46 / (Z + D);
    const [bx, by] = P(X, Z, Y), [sx, sy] = P(X, Z);
    parts.ball.setAttribute('transform', `translate(${bx.toFixed(1)} ${by.toFixed(1)}) rotate(${(t * 540).toFixed(0)}) scale(${r.toFixed(2)})`);
    const lift = clamp(1 - Y / 9, .25, 1);
    parts.shadow.setAttribute('cx', sx); parts.shadow.setAttribute('cy', sy);
    parts.shadow.setAttribute('rx', r * 1.15 * lift); parts.shadow.setAttribute('ry', r * .36 * lift);
    parts.shadow.setAttribute('fill-opacity', .32 * lift);
  }

  function readProgress() {
    const span = hero.offsetHeight - stage.offsetHeight;
    progress = span > 4 ? clamp(-hero.getBoundingClientRect().top / span) : 0;
  }

  function paintHero(time = 0) {
    const bounce = reduce ? 0 : Math.abs(Math.sin(time / 420)) * 1.5;
    draw(progress, bounce);
    // the words step back; the sign stays and settles onto the wall, as it hangs in the room
    const out = clamp((progress - .12) / .3);
    words.forEach(n => {
      n.style.opacity = 1 - out;
      n.style.transform = `translateY(${-out * 16}px)`;
      n.style.visibility = out >= 1 ? 'hidden' : '';
    });
    const k = clamp((progress - .22) / .6), ease = k * k * (3 - 2 * k);
    const from = logo.parentNode === wall ? logoTop + logoH / 2 : 0;
    const to = Math.max(from, floorY - logoH * .36 - H * .07);
    logo.style.transform = ease ? `translateY(${(to - from) * ease}px) scale(${1 - .3 * ease})` : '';
    hint.style.opacity = progress > .03 ? 0 : 1;
  }

  let heroVisible = true, raf = 0;
  function loop(time) {
    readProgress();
    paintHero(time);
    raf = heroVisible && !reduce ? requestAnimationFrame(loop) : 0;
  }
  function boot() {
    measure(); readProgress(); paintHero();
    lastW = W; lastH = H;
    if (!raf && heroVisible && !reduce) raf = requestAnimationFrame(loop);
  }
  new IntersectionObserver(([e]) => {
    heroVisible = e.isIntersecting;
    if (heroVisible && !raf && !reduce) raf = requestAnimationFrame(loop);
  }).observe(hero);
  new ResizeObserver(() => {
    if (stage.clientWidth !== lastW || Math.abs(stage.clientHeight - lastH) > 1) boot();
  }).observe(stage);
  boot();
  document.fonts?.ready.then(boot);

  /* ── header + phone dock ───────────────────────────────────────── */
  const header = $('#header'), dock = $('#dock');
  const onScroll = () => {
    const past = scrollY > Math.max(120, hero.offsetHeight - innerHeight * .65);
    header.classList.toggle('solid', scrollY > (hero.offsetHeight - innerHeight) * .7);
    dock.classList.toggle('show', past);
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ── reveals ───────────────────────────────────────────────────── */
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { threshold: .15, rootMargin: '0px 0px -6% 0px' });
  $$('.reveal, .cross-fig, .gallery .shot').forEach(n => io.observe(n));

  /* ── gallery progress on phones ────────────────────────────────── */
  const gallery = $('#gallery'), rail = $('#rail');
  const onSwipe = () => {
    const total = gallery.scrollWidth, seen = gallery.scrollLeft + gallery.clientWidth;
    rail.style.transform = `scaleX(${clamp(seen / total)})`;
  };
  gallery.addEventListener('scroll', onSwipe, { passive: true });
  addEventListener('resize', onSwipe);
  onSwipe();

  /* ── price tabs ────────────────────────────────────────────────── */
  const tabs = $$('[role="tab"]'), ink = $('#tabs-ink');
  function select(tab, focus) {
    tabs.forEach((t, i) => {
      const on = t === tab;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      $('#' + t.getAttribute('aria-controls')).hidden = !on;
      if (on) ink.style.transform = `translateX(${i * 100}%)`;
    });
    if (focus) tab.focus();
    const list = tab.parentElement, anchor = $('#price');
    const top = anchor.getBoundingClientRect().top + scrollY + $('.sec-head', anchor).offsetHeight + 60;
    if (scrollY > top) scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
    list.dataset.active = tab.id;
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(t));
    t.addEventListener('keydown', e => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (d) { e.preventDefault(); select(tabs[(i + d + tabs.length) % tabs.length], true); }
    });
  });

  /* ── grand-open prices end on their own ────────────────────────── */
  const left = new Date(CONFIG.eventEnds) - Date.now();
  if (left > 0) {
    const day = ms => Math.floor((ms + 9 * 36e5) / 864e5); // calendar day in Korea
    const n = day(+new Date(CONFIG.eventEnds)) - day(Date.now());
    $('#dday').textContent = n > 0 ? 'D-' + n : 'D-DAY';
  } else {
    $$('[data-event]').forEach(n => n.remove());
    $$('[data-full]').forEach(n => {
      const small = n.querySelector('small');
      n.textContent = n.dataset.full;
      if (small) n.appendChild(small);
    });
  }

  /* ── contact sheet, copy, toast ────────────────────────────────── */
  const sheet = $('#sheet'), toast = $('#toast');
  $$('[data-open-sheet]').forEach(b => b.addEventListener('click', () => sheet.showModal()));
  $('[data-close]').addEventListener('click', () => sheet.close());
  sheet.addEventListener('click', e => { if (e.target === sheet) sheet.close(); });

  let timer;
  function say(msg) {
    if (sheet.open) sheet.close();
    toast.textContent = msg;
    requestAnimationFrame(() => toast.classList.add('on'));
    clearTimeout(timer);
    timer = setTimeout(() => toast.classList.remove('on'), 2800);
  }
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; }
    catch {
      const t = Object.assign(document.createElement('textarea'), { value: text });
      (sheet.open ? sheet : document.body).appendChild(t);
      t.select();
      const ok = document.execCommand('copy');
      t.remove();
      return ok;
    }
  }
  $$('[data-copy]').forEach(b => b.addEventListener('click', async () => {
    const ok = await copy(b.dataset.copy);
    say(ok ? b.dataset.done : `복사가 안 돼요. ‘${b.dataset.copy}’를 직접 입력해 주세요`);
  }));
})();
