(() => {
  'use strict';

  /* ── Things the venue may want to change ───────────────────────── */
  const CONFIG = {
    // Replace with the official Naver Place / 예약 link when you have it.
    naverUrl: 'https://map.naver.com/p/search/316%ED%94%BC%ED%81%B4%EB%B3%BC',
    // The venue's KakaoTalk open chat (“316 PICKLEBALL”). Swap in a channel link if they make one.
    kakaoUrl: 'https://open.kakao.com/o/gjo9nTNi',
    eventEnds: '2026-12-31T23:59:59+09:00',
  };

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  $$('[data-naver]').forEach(a => { a.href = CONFIG.naverUrl; });
  $$('[data-kakao]').forEach(a => { a.href = CONFIG.kakaoUrl; });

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

  // Paint order is depth order: whatever is beyond the net is painted before it.
  const parts = {
    wall: el('rect', { fill: C.wall }),
    blocks: el('path', { stroke: C.ink, 'stroke-opacity': '.07', fill: 'none' }),
    floor: el('rect', { fill: C.olive }),
    court: el('path', { fill: C.court }),
    lines: el('path', { fill: C.line }),
    ripple: el('path', { fill: 'none', stroke: C.line, 'stroke-width': 3 }),
    veil: el('path', { fill: C.ink, 'fill-opacity': '.24' }),
    mesh: el('path', { stroke: C.ink, 'stroke-opacity': '.55', fill: 'none' }),
    posts: el('path', { stroke: C.ink, fill: 'none' }),
    tape: el('path', { stroke: C.line, fill: 'none' }),
    comet: el('g', { fill: C.line }),
    shadow: el('ellipse', { fill: C.ink }),
    ball: el('g'),
  };
  const front = $('#front'), finale = $('#finale');
  const child = (parent, tag, attrs) => { const n = el(tag, attrs); parent.appendChild(n); return n; };

  const R = .65, NET = 22; // ball radius (a little large, so it reads on a phone) and net position, in feet
  child(parts.ball, 'circle', { r: 1, fill: C.ball });
  const holes = child(parts.ball, 'g', { fill: '#9A7410' });
  [[0, 0], [.52, -.2], [-.5, .24], [.14, .56], [-.16, -.55], [.46, .38], [-.5, -.32]]
    .forEach(([x, y]) => child(holes, 'circle', { cx: x, cy: y, r: .12 }));
  const tail = [1, 2, 3, 4, 5, 6].map(() => child(parts.comet, 'circle', {}));

  // One rally: serve, bounce, return, bounce, then the ball comes straight at you.
  // from/to: share of the scroll · x, z: spot on the floor · y: height · lift: arc above a straight line
  const SMASH = .6;
  const legs = [
    { from: 0,  to: .3,    x: [3.6, -3.4],  z: [7, 33],  y: [2.4, R], lift: 6 },
    { from: .3, to: .4,    x: [-3.4, -4.4], z: [33, 38], y: [R, 3.2], lift: 1 },
    { from: .4, to: SMASH, x: [-4.4, 1.6],  z: [38, 13], y: [3.2, R], lift: 5.5 },
  ];
  const bounces = [.3, SMASH];
  const mix = (a, b, u) => a + (b - a) * u;
  const smooth = v => { v = clamp(v); return v * v * (3 - 2 * v); };
  function flight(s) {
    const h = legs.find(h => s <= h.to) || legs[legs.length - 1];
    const u = clamp((s - h.from) / (h.to - h.from));
    return { X: mix(...h.x, u), Z: mix(...h.z, u), Y: mix(...h.y, u) + 4 * h.lift * u * (1 - u) };
  }

  let W = 0, H = 0, floorY = 0, f = 0, progress = 0, play = 0, last = 0, lastW = 0, lastH = 0, logoTop = 0, logoH = 0, layer = 'near';
  const logo = $('.hero-logo'), words = [$('.eyebrow'), $('.headline'), $('.cta')];

  function measure() {
    W = stage.clientWidth; H = stage.clientHeight;
    const wide = W >= 900;
    const netWidth = wide ? Math.min(W * .46, H * .8) : Math.min(W * .98, H * .62);
    f = netWidth * 36 / 22;
    logo.style.transform = '';
    words.forEach(n => { n.style.transform = ''; });
    const top = stage.getBoundingClientRect().top;
    const box = logo.getBoundingClientRect();
    logoTop = box.top - top; logoH = box.height;
    floorY = clamp(wall.offsetTop + wall.offsetHeight + H * .035, H * .6, H * .84);
    scene.setAttribute('viewBox', `0 0 ${W} ${H}`);
    front.setAttribute('viewBox', `0 0 ${W} ${H}`);
  }

  function draw(s, time = 0) {
    const D = 14 - 4 * smooth(s / .4);                  // the camera walks in…
    const CAM = 10 + 6 * smooth(s / .25) - 5 * smooth((s - .42) / .18); // …lifts to see past the net, then settles
    const hor = floorY - f * CAM / (52 + D);
    const P = (X, Z, Y = 0) => {
      const z = Math.max(Z + D, 3);
      return [(W / 2 + f * X / z), (hor + f * (CAM - Y) / z)];
    };
    const n = v => v.toFixed(1);
    const pt = p => n(p[0]) + ' ' + n(p[1]);
    const quad = (x0, x1, z0, z1) => `M${pt(P(x0, z0))}L${pt(P(x1, z0))}L${pt(P(x1, z1))}L${pt(P(x0, z1))}Z`;
    const oval = (X, Z, radius) => {                    // a circle lying on the floor
      const [cx, cy] = P(X, Z), rx = f * radius / (Z + D), ry = rx * CAM / (Z + D);
      return `M${n(cx - rx)} ${n(cy)}a${n(rx)} ${n(ry)} 0 1 0 ${n(2 * rx)} 0a${n(rx)} ${n(ry)} 0 1 0 ${n(-2 * rx)} 0`;
    };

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
      m += `M${pt(P(X, NET, 2.83 + .17 * Math.abs(X) / 11))}L${pt(P(X, NET, .25))}`;
    }
    for (let j = 0; j < 6; j++) m += `M${pt(P(-11, NET, .25 + j * .45))}L${pt(P(11, NET, .25 + j * .45))}`;
    const sag = P(0, NET, 2.83); sag[1] += 2;
    const top = `M${pt(P(-11, NET, 3))}Q${pt(sag)} ${pt(P(11, NET, 3))}`;
    parts.veil.setAttribute('d', `${top}L${pt(P(11, NET, .25))}L${pt(P(-11, NET, .25))}Z`);
    parts.mesh.setAttribute('d', m);
    parts.posts.setAttribute('d', [-11, 11].map(X => `M${pt(P(X, NET, 3.1))}L${pt(P(X, NET))}`).join(''));
    parts.posts.setAttribute('stroke-width', Math.max(3, f * .3 / (NET + D)));
    parts.tape.setAttribute('d', top);
    parts.tape.setAttribute('stroke-width', Math.max(3, f * .22 / (NET + D)));

    // Before the serve the ball is bounced on the floor, the way a player readies it.
    const beat = reduce ? 0 : (time % 850) / 850;       // 0 = touching the floor
    const idle = R + 2.6 * 4 * beat * (1 - beat);
    const take = clamp(s / .04);                        // leaving the bounce for the serve
    const now = flight(Math.min(s, SMASH));
    const Y = mix(idle, now.Y, take);
    const at = clamp((s - SMASH) / .22);                // coming at you: 0 → the screen is all ball

    const close = (d, w) => clamp(1 - Math.abs(d) / w);
    const hit = at > .08 ? 0 : Math.max(reduce ? 0 : close(Math.min(beat, 1 - beat), .09) * (1 - take), ...bounces.map(t => close(s - t, .012)));
    const sx = 1 + .26 * hit, sy = 1 - .3 * hit;
    const r = f * R / (now.Z + D);
    const [fx, fy] = P(now.X, now.Z, Y), [gx, gy] = P(now.X, now.Z);
    const cover = Math.hypot(W / 2, H * .54) * 1.06;
    const rush = a => ({                                // grows slowly, then all at once
      x: mix(fx, W / 2, smooth(a)),
      y: mix(fy, H * .46, smooth(a)) - Math.sin(Math.PI * a) * H * .09,
      r: r * Math.pow(cover / r, Math.pow(a, 1.6)),
    });
    const { x: bx, y: by, r: br } = rush(at);
    parts.ball.setAttribute('transform', `translate(${n(bx)} ${n(by + br * (1 - sy))}) scale(${sx.toFixed(2)} ${sy.toFixed(2)}) rotate(${n(Math.min(s, SMASH) * 1000 + at * 90 + Math.max(0, s - .82) * 90)}) scale(${br.toFixed(2)})`);
    holes.setAttribute('opacity', (1 - .86 * clamp((br - 40) / 200)).toFixed(2));
    const high = clamp((Y - R) / 6), sr = r * (1.4 - .6 * high);
    parts.shadow.setAttribute('cx', gx); parts.shadow.setAttribute('cy', gy);
    parts.shadow.setAttribute('rx', sr); parts.shadow.setAttribute('ry', sr * CAM / (now.Z + D));
    parts.shadow.setAttribute('fill-opacity', (.5 - .3 * high) * (1 - clamp(at * 4)));

    // behind the net on the far side; above the sign once it is flying at you
    const where = at ? 'front' : now.Z > NET ? 'far' : 'near';
    if (where !== layer) {
      layer = where;
      const before = where === 'far' ? parts.veil : null;
      scene.insertBefore(parts.shadow, before);
      if (where === 'front') front.append(parts.comet, parts.ball);
      else { scene.insertBefore(parts.comet, before); scene.insertBefore(parts.ball, before); }
    }

    // a short tail in flight, after-images while it rushes the screen
    parts.comet.setAttribute('fill', at ? C.ball : C.line);
    tail.forEach((dot, i) => {
      let p = null, o = 0;
      if (at) {
        const a = at - (i + 1) * .055;
        if (a > 0 && at < 1) { p = rush(a); o = (.34 - i * .05) * (1 - smooth((at - .75) / .25)); }
      } else if (take === 1 && s - (i + 1) * .006 > .02) {
        const q = flight(s - (i + 1) * .006), [x, y] = P(q.X, q.Z, q.Y);
        p = { x, y, r: f * R / (q.Z + D) * (.62 - i * .07) }; o = .6 - i * .085;
      }
      dot.setAttribute('opacity', Math.max(0, o).toFixed(2));
      if (p) { dot.setAttribute('cx', n(p.x)); dot.setAttribute('cy', n(p.y)); dot.setAttribute('r', n(p.r)); }
    });

    // ripple wherever it has just landed
    let ripple = '', fade = 0;
    if (!take && !reduce && beat < .45) { ripple = oval(now.X, now.Z, R * (1.2 + 2.8 * beat / .45)); fade = 1 - beat / .45; }
    bounces.forEach(t => {
      const age = (s - t) / .08;
      if (age > 0 && age < 1 && !at) { const q = flight(t); ripple = oval(q.X, q.Z, R * (1.4 + 4 * age)); fade = 1 - age; }
    });
    parts.ripple.setAttribute('d', ripple);
    parts.ripple.setAttribute('stroke-opacity', fade.toFixed(2));

    // the closing card, printed on the ball
    finale.classList.toggle('on', s >= .8);
  }

  function readProgress() {
    const span = hero.offsetHeight - stage.offsetHeight;
    progress = span > 4 ? clamp(-hero.getBoundingClientRect().top / span) : 0;
  }

  // The first swipe serves and the rally plays itself to the end; scrolling on only hurries it.
  const pace = v => v < .4 ? .28 : v < SMASH ? .25 : v < .82 ? .36 : .5; // share of the rally per second
  function paintHero(time = 0) {
    const dt = Math.min(.05, Math.max(0, time - last) / 1000);
    last = time;
    if (progress <= .004) play = Math.max(0, play - dt * 3);             // back at the top: rewind
    else play = Math.min(1, play + dt * Math.max(pace(play), Math.min(1.5, (progress - play) * 4)));
    draw(play, time);
    // the words step back; the sign stays and settles onto the wall, as it hangs in the room
    const out = clamp((play - .04) / .16);
    words.forEach(n => {
      n.style.opacity = 1 - out;
      n.style.transform = `translateY(${-out * 16}px)`;
      n.style.visibility = out >= 1 ? 'hidden' : '';
    });
    const ease = smooth((play - .08) / .34);
    const from = logo.parentNode === wall ? logoTop + logoH / 2 : 0;
    const to = Math.max(from, floorY - logoH * .36 - H * .07);
    logo.style.transform = ease ? `translateY(${(to - from) * ease}px) scale(${1 - .3 * ease})` : '';
    hint.style.opacity = play > .01 ? 0 : 1;
  }

  let heroVisible = true, raf = 0;
  function loop(time) {
    readProgress();
    paintHero(time);
    raf = heroVisible && !reduce ? requestAnimationFrame(loop) : 0;
  }
  function boot() {
    measure(); readProgress();
    if (!lastW) play = progress > .004 ? 1 : 0; // reloaded part-way down: show the finished rally
    paintHero();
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
    header.classList.toggle('solid', scrollY > Math.max(40, hero.offsetHeight - stage.offsetHeight + 8));
    dock.classList.toggle('show', past);
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ── reveals ───────────────────────────────────────────────────── */
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { threshold: .15, rootMargin: '0px 0px -6% 0px' });
  $$('.reveal, .cross-fig, .gallery .shot').forEach(n => io.observe(n));

  /* ── the health figures run up as they come into view ─────────── */
  if (!reduce) {
    const run = n => {
      const to = +n.dataset.count, t0 = performance.now();
      const step = t => {
        const u = clamp((t - t0) / 1100);
        n.textContent = Math.round(to * (1 - Math.pow(1 - u, 3)));
        if (u < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    const seen = new IntersectionObserver(entries => entries.forEach(e => {
      if (e.isIntersecting) { seen.unobserve(e.target); run(e.target); }
    }), { threshold: .6 });
    $$('[data-count]').forEach(n => { n.textContent = '0'; seen.observe(n); });
  }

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
