const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ls = {
  get(k){ try { return localStorage.getItem(k); } catch(e){ return null; } },
  set(k, v){ try { localStorage.setItem(k, v); } catch(e){} }
};
const PAGE = 24;
const FITS = {above:'Above the median', in:'Within the range', reach:'A reach'};
let avg = null, fitF = 'all', offset = 0, items = [], total = 0, capped = false, meta = null, seq = 0, timer, lastCounts = null;
let saved = new Set(JSON.parse(ls.get('saved') || '[]'));
const pos = v => Math.max(0, Math.min(100, (v - 65) / 35 * 100));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

requestAnimationFrame(() => document.body.classList.add('loaded'));

/* ---------- custom cursor ----------
   Small green dot tracking instantly, thin ring trailing with a
   little lag. Over anything with data-cursor the ring becomes a
   black pill with a white label. Fine pointers only; native cursor
   in text fields and selects; reduced motion keeps the native one. */
(function customCursor(){
  if (!finePointer || reduced) return;
  const dot = $('cursorDot'), ring = $('cursorRing'), label = $('cursorLabel');
  if (!dot || !ring) return;
  document.body.classList.add('has-cursor');
  let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my, seen = false;

  addEventListener('pointermove', e => {
    mx = e.clientX; my = e.clientY;
    if (!seen){ seen = true; rx = mx; ry = my; }
    dot.style.transform = 'translate(' + (mx - 3) + 'px,' + (my - 3) + 'px)';
    const native = e.target.closest && e.target.closest('input,textarea,select');
    const t = native ? null : (e.target.closest ? e.target.closest('[data-cursor]') : null);
    if (t){
      label.textContent = t.dataset.cursor;
      ring.classList.add('labelled');
    } else {
      ring.classList.remove('labelled');
    }
    ring.style.opacity = native ? '0' : '1';
    dot.style.opacity = native ? '0' : '1';
  }, {passive:true});

  addEventListener('pointerdown', () => ring.classList.add('pressing'));
  addEventListener('pointerup', () => ring.classList.remove('pressing'));
  document.addEventListener('mouseleave', () => { dot.style.opacity = '0'; ring.style.opacity = '0'; });
  document.addEventListener('mouseenter', () => { dot.style.opacity = '1'; ring.style.opacity = '1'; });

  (function frame(){
    rx += (mx - rx) * 0.2;
    ry += (my - ry) * 0.2;
    const w = ring.offsetWidth, h = ring.offsetHeight;
    ring.style.transform = 'translate(' + (rx - w / 2) + 'px,' + (ry - h / 2) + 'px)';
    requestAnimationFrame(frame);
  })();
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
    const b = r.getBoundingClientRect();
    if (b.top < innerHeight && b.bottom > 0) r.classList.add('inview');
    else observer.observe(r);
  });
  setTimeout(() => rows.forEach(r => {
    const b = r.getBoundingClientRect();
    if (b.top < innerHeight && b.bottom > 0) r.classList.add('inview');
  }), 700);
};
(function revealStatic(){
  const els = document.querySelectorAll('.reveal');
  if (!observer){ els.forEach(e => e.classList.add('inview')); return; }
  els.forEach((e, i) => {
    e.style.setProperty('--d', Math.min(i % 4, 3) * 70 + 'ms');
    const r = e.getBoundingClientRect();
    if (r.top < innerHeight && r.bottom > 0) e.classList.add('inview');
    else observer.observe(e);
  });
  /* Safety net: anything on screen must be visible, observer or not. */
  setTimeout(() => {
    els.forEach(e => {
      const r = e.getBoundingClientRect();
      if (r.top < innerHeight && r.bottom > 0) e.classList.add('inview');
    });
  }, 700);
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
$('navSearch').onclick = () => {
  if (window.tab) tab('avg');
  toResults();
  setTimeout(() => $('q').focus({preventScroll:true}), reduced ? 0 : 450);
};
$('navPin').onclick = () => {
  if (window.tab) tab('avg');
  fitF = 'saved';
  segs();
  load();
  toResults();
};
document.querySelectorAll('[data-anchor]').forEach(a => {
  a.onclick = e => {
    e.preventDefault();
    if (window.tab) tab('avg');
    const el = $(a.dataset.anchor);
    if (el) setTimeout(() => el.scrollIntoView({behavior: reduced ? 'auto' : 'smooth'}), 30);
  };
});
function updatePinCount(){
  const el = $('pinCount');
  if (!el) return;
  el.textContent = saved.size;
  el.hidden = saved.size === 0;
}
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
      ? d.o + ' offer' + (d.o === 1 ? '' : 's') + ' reported so far — not enough for a range yet.'
      : 'No offers reported yet. Someone has to be first — maybe it’ll be you.') + '</p>';
  }
  return '<article class="card rowitem" data-cursor="Look closer">' +
    '<div class="card-top"><div><h2>' + esc(d.p) + '</h2>' +
      '<div class="uni">' + esc(d.u) + (d.c ? ' <span class="ouac">(' + esc(d.c) + ')</span>' : '') + '</div></div>' +
      (FITS[d.fit] ? '<span class="fit ' + d.fit + '">' + FITS[d.fit] + '</span>' : '') +
    '</div>' + range +
    '<div class="reports"><span><i>' + d.o + '</i> offers</span>' +
      (d.r ? '<span><i>' + d.r + '</i> rejected</span>' : '') +
      (d.w ? '<span><i>' + d.w + '</i> waitlisted</span>' : '') +
      (d.f ? '<span><i>' + d.f + '</i> deferred</span>' : '') + '</div>' +
    '<div class="actions">' +
      '<button class="save" data-k="' + esc(d.k) + '" aria-pressed="' + s + '" aria-label="' +
        (s ? 'Remove from' : 'Pin to') + ' my list">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5h10v15l-5-3.6-5 3.6z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg>' +
        (s ? 'Pinned' : 'Pin to my list') + '</button>' +
      '<button class="eclink" data-p="' + esc(d.p) + '" data-u="' + esc(d.u) + '">EC ideas</button>' +
    '</div>' +
  '</article>';
}

function segs(){
  const L = [
    ['all','All programs'],
    ['above','Above median'],
    ['in','In range'],
    ['reach','Reach'],
    ['saved','Pinned (' + saved.size + ')']
  ];
  $('seg').innerHTML = L.map(([k, t]) =>
    '<button data-k="' + k + '" aria-pressed="' + (fitF === k) + '"' +
    (['above','in','reach'].includes(k) && avg == null ? ' disabled' : '') + '>' + t + '</button>'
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
      ? 'Above the median in <b>' + c.above + '</b>, in range for <b>' + c.in + '</b>, a reach for <b>' + c.reach + '</b>.'
      : meta.reports.toLocaleString() + ' student reports · ' + meta.programs.toLocaleString() + ' programs.';
    draw();
  } catch(e){
    if (id === seq) $('grid').innerHTML = '<div class="empty">Couldn’t load programs. Check your connection and try again.</div>';
  }
}


/* ---------- live example dashboard ---------- */
function updateReport(){
  const readout = $('reportAvg'), rows = document.querySelectorAll('#reportRows .rrow');
  if (!readout || !rows.length) return;
  readout.textContent = avg == null ? '—' : avg;
  let above = 0, inR = 0, reach = 0;
  rows.forEach(row => {
    const p25 = +row.dataset.p25, med = +row.dataset.med, p75 = +row.dataset.p75;
    const q = row.querySelector('.q'), m = row.querySelector('.m'),
          y = row.querySelector('.y'), badge = row.querySelector('.rfit');
    q.style.left = pos(p25) + '%';
    q.style.width = Math.max(1, pos(p75) - pos(p25)) + '%';
    m.style.left = pos(med) + '%';
    if (avg == null){
      y.style.display = 'none';
      badge.textContent = 'Example';
      badge.className = 'fit in rfit';
      return;
    }
    y.style.display = '';
    y.style.left = pos(avg) + '%';
    const fit = avg >= med ? 'above' : avg >= p25 ? 'in' : 'reach';
    if (fit === 'above') above++; else if (fit === 'in') inR++; else reach++;
    badge.textContent = FITS[fit];
    badge.className = 'fit ' + fit + ' rfit';
  });
  const foot = $('reportCounts');
  if (foot){
    foot.textContent = avg == null
      ? 'Real programs are below.'
      : lastCounts
        ? 'Across every real program: above the median in ' + lastCounts.above +
          ', in range for ' + lastCounts.in + ', a reach for ' + lastCounts.reach + '.'
        : 'On these three examples: ' + above + ' above, ' + inR + ' in range, ' + reach + ' a reach.';
  }
}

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
  updatePinCount();
  segs();
  if (fitF === 'saved') load();
  else {
    b.setAttribute('aria-pressed', saved.has(k));
    b.setAttribute('aria-label', (saved.has(k) ? 'Remove from' : 'Pin to') + ' my list');
    b.lastChild.textContent = saved.has(k) ? 'Pinned' : 'Pin to my list';
  }
};
$('q').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => load(), 250); });
['uni','sort'].forEach(i => $(i).addEventListener('input', () => load()));
$('more').onclick = () => { offset += PAGE; load(true); };
$('copy').onclick = async () => {
  try { await navigator.clipboard.writeText(location.href); $('copy').textContent = 'Copied — send it to the group chat.'; }
  catch(e){ $('copy').textContent = 'Copy the address bar — that works too.'; }
  setTimeout(() => $('copy').textContent = 'Copy link', 2600);
};

updatePinCount();
const init = new URLSearchParams(location.search).get('avg') || ls.get('avg') || '';
$('avg').value = init;
setAvg(init);
