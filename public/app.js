const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ls = {
  get(k){ try { return localStorage.getItem(k); } catch(e){ return null; } },
  set(k, v){ try { localStorage.setItem(k, v); } catch(e){} }
};
const PAGE = 24;
const FITS = {above:'Above the median', in:'Within the range', reach:'A reach', few:'Few reports'};
let avg = null, fitF = 'all', offset = 0, items = [], total = 0, capped = false, meta = null, seq = 0, timer, lastCounts = null;
let saved = new Set(JSON.parse(ls.get('saved') || '[]'));
const pos = v => Math.max(0, Math.min(100, (v - 65) / 35 * 100));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

requestAnimationFrame(() => document.body.classList.add('loaded'));

/* ---------- custom cursor ----------
   A green marker dot that tracks instantly, plus a ring that trails with
   a little lag and a lazy rotation. Over anything with data-cursor, the
   ring stretches into a lime pill with a handwritten label. Clicking
   squashes it and leaves a small ink ripple. In the hero, moving the
   mouse leaves a fading highlighter trail on a canvas.
   Fine pointers only; reduced motion keeps the native cursor. */
(function customCursor(){
  if (!finePointer || reduced) return;
  const dot = $('cursorDot'), ring = $('cursorRing'), label = $('cursorLabel');
  const canvas = $('trail');
  if (!dot || !ring) return;
  document.body.classList.add('has-cursor');
  const ctx = canvas ? canvas.getContext('2d') : null;
  let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my, rot = 0;
  let squash = 1, squashT = 1, seen = false;
  const trailPts = [];

  function sizeCanvas(){
    if (!canvas) return;
    canvas.width = innerWidth;
    canvas.height = innerHeight;
  }
  sizeCanvas();
  addEventListener('resize', sizeCanvas, {passive:true});

  addEventListener('pointermove', e => {
    mx = e.clientX; my = e.clientY;
    if (!seen){ seen = true; rx = mx; ry = my; }
    dot.style.transform = 'translate(' + (mx - 4) + 'px,' + (my - 4) + 'px)';
    /* highlighter trail, hero only */
    const hero = $('hero');
    if (ctx && hero && document.body.dataset.tab !== 'ec'){
      const r = hero.getBoundingClientRect();
      if (my >= r.top && my <= r.bottom){
        trailPts.push({x:mx, y:my, life:1});
        if (trailPts.length > 42) trailPts.shift();
      }
    }
    /* contextual label */
    const overSelect = e.target.closest && e.target.closest('select');
    const t = overSelect || (e.target.closest ? e.target.closest('[data-cursor]') : null);
    const overInput = e.target.closest && e.target.closest('input,textarea');
    if (t && !overInput){
      label.textContent = overSelect ? 'choose' : t.dataset.cursor;
      ring.classList.add('labelled');
    } else {
      ring.classList.remove('labelled');
    }
    /* text fields: native I-beam + no ring at all (never an empty ring) */
    ring.style.opacity = overInput ? '0' : '1';
    dot.style.opacity = overInput ? '0' : '1';
  }, {passive:true});

  addEventListener('pointerdown', () => {
    squashT = 0.72;
    ring.classList.add('pressing');
    ring.classList.remove('splat');
    void ring.offsetWidth; /* restart the ripple */
    ring.classList.add('splat');
  });
  addEventListener('pointerup', () => {
    squashT = 1;
    ring.classList.remove('pressing');
  });
  document.addEventListener('mouseleave', () => {
    dot.style.opacity = '0';
    ring.style.opacity = '0';
  });
  document.addEventListener('mouseenter', () => {
    dot.style.opacity = '1';
    ring.style.opacity = '1';
  });

  (function frame(){
    rx += (mx - rx) * 0.16;
    ry += (my - ry) * 0.16;
    squash += (squashT - squash) * 0.28;
    const speed = Math.hypot(mx - rx, my - ry);
    rot += Math.min(speed * 0.06, 2.2);
    const w = ring.offsetWidth, h = ring.offsetHeight;
    ring.style.transform =
      'translate(' + (rx - w / 2) + 'px,' + (ry - h / 2) + 'px)' +
      ' rotate(' + (ring.classList.contains('labelled') ? -2 : Math.sin(rot) * 7) + 'deg)' +
      ' scale(' + (2 - squash) + ',' + squash + ')';
    if (ctx){
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (let i = trailPts.length - 1; i >= 0; i--){
        const p = trailPts[i];
        p.life -= 0.045;
        if (p.life <= 0){ trailPts.splice(i, 1); continue; }
        ctx.beginPath();
        ctx.fillStyle = 'rgba(217,249,157,' + (p.life * 0.35).toFixed(3) + ')';
        ctx.arc(p.x, p.y, 13 * p.life + 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    requestAnimationFrame(frame);
  })();
})();

/* ---------- hero stickers drift toward the mouse ---------- */
(function coinParallax(){
  const hero = $('hero');
  if (!hero || reduced || !finePointer) return;
  const coins = hero.querySelectorAll('.sticker');
  let tx = 0, ty = 0, cx = 0, cy = 0, raf = null;
  function frame(){
    cx += (tx - cx) * 0.06;
    cy += (ty - cy) * 0.06;
    coins.forEach(c => {
      const d = c.classList.contains('sticker-a') ? 16 : 10;
      c.style.translate = (cx * d).toFixed(1) + 'px ' + (cy * d * 0.7).toFixed(1) + 'px';
    });
    if (Math.abs(tx - cx) > 0.002 || Math.abs(ty - cy) > 0.002) raf = requestAnimationFrame(frame);
    else raf = null;
  }
  hero.addEventListener('pointermove', e => {
    const r = hero.getBoundingClientRect();
    tx = (e.clientX - r.left) / r.width - 0.5;
    ty = (e.clientY - r.top) / r.height - 0.5;
    if (!raf) raf = requestAnimationFrame(frame);
  });
  hero.addEventListener('pointerleave', () => {
    tx = 0; ty = 0;
    if (!raf) raf = requestAnimationFrame(frame);
  });
})();

/* ---------- marquee pills ---------- */
(function marquee(){
  const track = $('marqueeTrack');
  if (!track) return;
  const words = ['Waterloo','U of T','McMaster','Queen’s','Western','TMU','York','Guelph',
    'Laurier','Carleton','Ottawa','Brock','Windsor','Trent','Ontario Tech','Lakehead',
    'Computer Science','Nursing','Commerce','Engineering','Health Sciences','Psychology'];
  const doodles = [
    '<svg class="mq-doodle" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.4 5.6L20 10l-4.2 3.8L17 20l-5-3-5 3 1.2-6.2L4 10l5.6-1.4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
    '<svg class="mq-doodle" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13c5-6 11-7 16-5M15 4l5 4-6 2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    '<svg class="mq-doodle" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13l5 5L20 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    '<svg class="mq-doodle" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>'
  ];
  const half = words.map((w, i) =>
    '<span class="mq-pill' + (i % 3 === 1 ? ' green' : '') + '">' + esc(w) + '</span>' + doodles[i % doodles.length]
  ).join('');
  track.innerHTML = half + half; /* duplicated for the loop */
})();

/* ---------- scroll reveal (visible by default if anything fails) ---------- */
let observer = null;
if (!reduced && 'IntersectionObserver' in window){
  document.documentElement.classList.add('anim');
  observer = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting){
        e.target.classList.add('inview');
        observer.unobserve(e.target);
      }
    });
  }, {threshold: 0.10, rootMargin: '0px 0px -5% 0px'});
}
window.revealRows = root => {
  const rows = root.querySelectorAll('.rowitem:not(.inview)');
  if (!observer){ rows.forEach(r => r.classList.add('inview')); return; }
  rows.forEach((r, i) => {
    r.style.setProperty('--d', Math.min(i, 7) * 60 + 'ms');
    observer.observe(r);
  });
};
(function revealStatic(){
  const els = document.querySelectorAll('.reveal,.note,.black-panel');
  if (!observer){ els.forEach(e => e.classList.add('inview')); return; }
  els.forEach((e, i) => {
    e.style.setProperty('--d', Math.min(i % 4, 3) * 70 + 'ms');
    observer.observe(e);
  });
})();

/* ---------- navigation helpers ---------- */
function toPrompt(){
  const input = $('avg');
  $('hero').scrollIntoView({behavior: reduced ? 'auto' : 'smooth', block:'start'});
  setTimeout(() => input.focus({preventScroll:true}), reduced ? 0 : 550);
}
function toResults(){
  $('filterbar').scrollIntoView({behavior: reduced ? 'auto' : 'smooth', block:'start'});
}
$('navCta').onclick = toPrompt;
$('finalCta').onclick = toPrompt;
$('go').onclick = toResults;
$('brandHome').onclick = e => {
  e.preventDefault();
  if (window.tab) tab('avg');
  window.scrollTo({top:0, behavior: reduced ? 'auto' : 'smooth'});
};
addEventListener('keydown', e => {
  if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
  const t = e.target;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
  if (document.body.dataset.tab === 'ec') return;
  e.preventDefault();
  toResults();
  setTimeout(() => $('q').focus({preventScroll:true}), reduced ? 0 : 450);
});

/* ---------- program cards ---------- */
function card(d, idx){
  const s = saved.has(d.k);
  let range;
  if (d.med != null){
    const span = Math.max(1, pos(d.p75) - pos(d.p25));
    const origin = Math.max(0, Math.min(100, (pos(d.med) - pos(d.p25)) / span * 100));
    range =
      '<div class="rng" role="img" aria-label="Middle half of offers ' + d.p25 + ' to ' + d.p75 + ', median ' + d.med + '">' +
        '<i class="t"></i>' +
        '<i class="q" style="left:' + pos(d.p25) + '%;width:' + span + '%;--o:' + origin + '%"></i>' +
        '<i class="m" style="left:' + pos(d.med) + '%"></i>' +
        (avg != null ? '<i class="y" style="left:' + pos(avg) + '%"><span>You</span></i>' : '') +
      '</div>' +
      '<div class="ends"><span>65</span><span>100</span></div>' +
      '<div class="range-meta"><span>Middle half <b>' + d.p25 + '–' + d.p75 + '</b></span>' +
      '<span>Median <b>' + d.med + '</b></span></div>';
  } else {
    range = '<p class="no-range">' + (d.o
      ? 'Only a few offers reported so far, so there’s no range to show yet. Take this one with a grain of salt.'
      : 'No offers reported yet. Someone has to be first — maybe it’ll be you.') + '</p>';
  }
  return '<article class="card rowitem" data-cursor="look closer">' +
    (idx % 3 === 0 ? '<span class="tape" aria-hidden="true"></span>' : '') +
    '<div class="card-top"><div><h2>' + esc(d.p) + '</h2>' +
      '<div class="uni">' + esc(d.u) + (d.c ? ' <span class="ouac">(' + esc(d.c) + ')</span>' : '') + '</div></div>' +
      (d.fit ? '<span class="fit ' + d.fit + '">' + FITS[d.fit] + '</span>' : '') +
    '</div>' + range +
    '<div class="reports"><span><i>' + d.o + '</i> offers</span>' +
      (d.r ? '<span><i>' + d.r + '</i> rejected</span>' : '') +
      (d.w ? '<span><i>' + d.w + '</i> waitlisted</span>' : '') +
      (d.f ? '<span><i>' + d.f + '</i> deferred</span>' : '') + '</div>' +
    '<div class="actions">' +
      '<button class="save" data-cursor="pin it" data-k="' + esc(d.k) + '" aria-pressed="' + s + '" aria-label="' +
        (s ? 'Remove from' : 'Pin to') + ' my list">' + (s ? 'Pinned to your list' : 'Pin to my list') + '</button>' +
      '<button class="eclink" data-cursor="ideas" data-p="' + esc(d.p) + '" data-u="' + esc(d.u) + '">EC ideas</button>' +
    '</div>' +
  '</article>';
}

function segs(){
  const c = lastCounts;
  const L = [
    ['all','All programs', meta ? meta.programs : null],
    ['above','Above median', c ? c.above : null],
    ['in','In range', c ? c.in : null],
    ['reach','Reach', c ? c.reach : null],
    ['saved','Pinned', saved.size]
  ];
  $('seg').innerHTML = L.map(([k, t, n]) =>
    '<button data-k="' + k + '" data-cursor="filter" aria-pressed="' + (fitF === k) + '"' +
    (['above','in','reach'].includes(k) && avg == null ? ' disabled' : '') + '>' + t +
    (n != null ? '<span class="chip-count">' + n + '</span>' : '') + '</button>'
  ).join('');
}

function draw(){
  $('count').innerHTML = '<b>' + total + ' program' + (total === 1 ? '' : 's') + '</b>' +
    (avg != null ? ' &middot; here’s where a ' + avg + '% average lands' : ' &middot; add your average up top to see where you land');
  $('grid').innerHTML = items.length ? items.map(card).join('')
    : '<div class="empty">' + (fitF === 'saved'
        ? 'Nothing pinned yet. Hit “Pin to my list” on any program and it’ll wait for you here.'
        : 'Nothing matches that. Try a shorter search, or clear a filter or two — programs hide under weird names.') + '</div>';
  $('more').hidden = items.length >= total || capped;
  if (capped) $('count').innerHTML += ' &middot; search or filter to narrow it down';
  revealRows($('grid'));
}

/* a human line that reacts to the number you typed */
function reaction(a){
  if (a < 70) return 'Okay, honest start. ';
  if (a < 80) return 'Every program has a range for a reason — look at the whole picture. ';
  if (a < 85) return 'Solid. Now let’s see where that actually lands. ';
  if (a < 90) return 'Strong average. The ranges are where it gets interesting. ';
  if (a < 95) return 'Okay, strong. Now check the ranges, not just the medians. ';
  return 'Whoa. Even so — check the ranges, a few programs are still a fight. ';
}

async function load(append){
  const id = ++seq;
  if (!append) offset = 0;
  try {
    const r = await fetch('/api/programs', {
      method: 'POST',
      headers: {'content-type': 'application/json'},
      body: JSON.stringify({q: $('q').value, u: $('uni').value, sort: $('sort').value, fit: fitF, avg, offset, keys: [...saved]})
    });
    const j = await r.json();
    if (id !== seq) return;
    if (!r.ok){ $('grid').innerHTML = '<div class="empty">' + esc(j.error || 'Something went wrong on our end.') + '</div>'; return; }
    if (!meta){
      meta = j.meta;
      j.unis.forEach(u => {
        const o = document.createElement('option');
        o.value = o.textContent = u;
        $('uni').appendChild(o);
      });
    }
    items = append ? items.concat(j.items) : j.items;
    total = j.total;
    capped = j.capped;
    const c = j.counts;
    lastCounts = c;
    segs();
    updateReport();
    $('hint').innerHTML = c
      ? reaction(avg) + 'You’re above the median in <b>' + c.above + '</b> programs, within the range for <b>' +
        c.in + '</b>, and a reach for <b>' + c.reach + '</b>.'
      : meta.reports.toLocaleString() + ' reports across ' + meta.programs.toLocaleString() +
        ' programs at ' + meta.unis + ' universities — all shared by students.';
    draw();
  } catch(e){
    if (id === seq) $('grid').innerHTML = '<div class="empty">Couldn’t load programs. Check your connection and try again.</div>';
  }
}


/* ---------- live example report card + draggable scale ---------- */
function updateReport(){
  const readout = $('reportAvg'), rows = document.querySelectorAll('#reportRows .rrow');
  if (!readout || !rows.length) return;
  readout.textContent = avg == null ? '—' : avg;
  let above = 0, inR = 0, reach = 0;
  rows.forEach(row => {
    const p25 = +row.dataset.p25, med = +row.dataset.med, p75 = +row.dataset.p75;
    const q = row.querySelector('.q'), m = row.querySelector('.m'),
          y = row.querySelector('.y'), stamp = row.querySelector('.rstamp');
    q.style.left = pos(p25) + '%';
    q.style.width = Math.max(1, pos(p75) - pos(p25)) + '%';
    m.style.left = pos(med) + '%';
    if (avg == null){
      y.style.display = 'none';
      stamp.textContent = 'Example';
      stamp.className = 'fit few rstamp';
      return;
    }
    y.style.display = '';
    y.style.left = pos(avg) + '%';
    const fit = avg >= med ? 'above' : avg >= p25 ? 'in' : 'reach';
    if (fit === 'above') above++; else if (fit === 'in') inR++; else reach++;
    stamp.textContent = FITS[fit];
    stamp.className = 'fit ' + fit + ' rstamp';
  });
  const foot = $('reportCounts');
  if (foot){
    foot.textContent = avg == null
      ? 'Type a number and watch the stamps flip. Real programs are below.'
      : lastCounts
        ? 'Across every real program: above the median in ' + lastCounts.above +
          ', in range for ' + lastCounts.in + ', a reach for ' + lastCounts.reach + '.'
        : 'On these three examples: ' + above + ' above, ' + inR + ' in range, ' + reach + ' a reach.';
  }
  const flag = $('scaleFlag'), fill = $('scaleFill'), scale = $('avgScale');
  if (flag && fill){
    const p = avg == null ? pos(92.5) : pos(avg);
    flag.style.left = p + '%';
    fill.style.width = p + '%';
    if (scale && avg != null) scale.setAttribute('aria-valuenow', avg);
  }
}
(function scaleDrag(){
  const scale = $('avgScale');
  if (!scale) return;
  let dragging = false;
  function fromEvent(e){
    const r = scale.querySelector('.scale-track').getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    const v = Math.round((65 + ratio * 35) * 2) / 2;
    $('avg').value = v;
    setAvg(String(v));
  }
  scale.addEventListener('pointerdown', e => {
    dragging = true;
    scale.setPointerCapture(e.pointerId);
    fromEvent(e);
  });
  scale.addEventListener('pointermove', e => { if (dragging) fromEvent(e); });
  scale.addEventListener('pointerup', () => { dragging = false; });
  scale.addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const cur = avg == null ? 92.5 : avg;
    const v = Math.max(65, Math.min(100, cur + (e.key === 'ArrowRight' ? 0.5 : -0.5)));
    $('avg').value = v;
    setAvg(String(v));
  });
})();

function setAvg(raw){
  const v = parseFloat(String(raw).replace(',', '.'));
  avg = v >= 50 && v <= 100 ? v : null;
  if (avg == null && ['above','in','reach'].includes(fitF)) fitF = 'all';
  $('copy').hidden = avg == null;
  updateReport();
  try { history.replaceState(null, '', avg == null ? location.pathname : '?avg=' + avg); } catch(e){}
  if (avg != null) ls.set('avg', avg);
  segs();
  clearTimeout(timer);
  timer = setTimeout(() => load(), 200);
  if (raw && avg == null) $('hint').textContent = 'Hmm — averages live between 50 and 100. Try again?';
}

$('avg').oninput = e => setAvg(e.target.value);
$('avg').addEventListener('keydown', e => { if (e.key === 'Enter') toResults(); });
$('seg').onclick = e => {
  const k = e.target.dataset.k;
  if (k){ fitF = k; segs(); load(); }
};
$('grid').onclick = e => {
  const b = e.target.closest('.save');
  if (!b) return;
  const k = b.dataset.k;
  saved.has(k) ? saved.delete(k) : saved.add(k);
  ls.set('saved', JSON.stringify([...saved]));
  segs();
  if (fitF === 'saved') load();
  else {
    b.setAttribute('aria-pressed', saved.has(k));
    b.setAttribute('aria-label', (saved.has(k) ? 'Remove from' : 'Pin to') + ' my list');
    b.textContent = saved.has(k) ? 'Pinned to your list' : 'Pin to my list';
  }
};
$('q').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => load(), 250); });
['uni','sort'].forEach(i => $(i).addEventListener('input', () => load()));
$('more').onclick = () => { offset += PAGE; load(true); };
$('copy').onclick = async () => {
  try { await navigator.clipboard.writeText(location.href); $('copy').textContent = 'Link copied — send it to the group chat.'; }
  catch(e){ $('copy').textContent = 'Copy the address bar — that works too.'; }
  setTimeout(() => $('copy').textContent = 'Copy link to share', 2600);
};

const init = new URLSearchParams(location.search).get('avg') || ls.get('avg') || '';
$('avg').value = init;
setAvg(init);
