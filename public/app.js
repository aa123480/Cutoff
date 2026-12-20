const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ls = {
  get(k){ try { return localStorage.getItem(k); } catch(e){ return null; } },
  set(k, v){ try { localStorage.setItem(k, v); } catch(e){} }
};
const PAGE = 24;
const FITS = {above:'Above the median', in:'In the range', reach:'A reach'};
let avg = null, fitF = 'all', offset = 0, items = [], total = 0, capped = false, meta = null, seq = 0, timer, lastCounts = null;
let saved = new Set(JSON.parse(ls.get('saved') || '[]'));
const pos = v => Math.max(0, Math.min(100, (v - 65) / 35 * 100));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let loadedOnce = false;

/* No custom cursor, no scroll-reveal: native cursor, content is
   simply there. Seamless beats gimmick. */

/* ---------- navigation helpers ---------- */
function toPrompt(msg){
  if (window.tab) tab('avg');
  $('hero').scrollIntoView({behavior: reduced ? 'auto' : 'smooth', block:'start'});
  setTimeout(() => $('avg').focus({preventScroll:true}), reduced ? 0 : 450);
  if (msg) showHint(msg, true);
}
function toResults(){
  $('filterbar').scrollIntoView({behavior: reduced ? 'auto' : 'smooth', block:'start'});
}
$('navCta').onclick = () => toPrompt();
$('navSearch').onclick = () => {
  if (window.tab) tab('avg');
  toResults();
  setTimeout(() => $('q').focus({preventScroll:true}), reduced ? 0 : 450);
};
$('navPin').onclick = () => {
  if (window.tab) tab('avg');
  fitF = 'saved';
  segs(); syncClear(); load();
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

/* ---------- hint / validation ---------- */
function showHint(msg, isError){
  const h = $('hint');
  h.innerHTML = msg;
  h.classList.toggle('error', !!isError);
  $('avg').setAttribute('aria-invalid', isError ? 'true' : 'false');
  $('promptBox').classList.toggle('invalid', !!isError);
}
function defaultHint(){
  if (lastCounts && avg != null)
    return 'Above the median in <b>' + lastCounts.above + '</b> programs, in the range for <b>' +
      lastCounts.in + '</b>, a reach for <b>' + lastCounts.reach + '</b>.';
  if (meta)
    return meta.reports.toLocaleString() + ' student reports · ' + meta.programs.toLocaleString() + ' programs.';
  return '';
}
/* Forgiving parse: 92, 92.5, 92.5%, " 92,5 " all work.
   Returns {state:'empty'|'partial'|'bad'|'ok', value} */
function parseAvg(raw){
  const s = String(raw).trim().replace(/%$/, '').trim().replace(',', '.');
  if (!s) return {state:'empty'};
  if (!/^\d*\.?\d*$/.test(s) || s === '.') return {state:'bad'};
  const v = parseFloat(s);
  if (isNaN(v)) return {state:'bad'};
  if (v > 100) return {state:'bad'};
  if (v < 50) return {state:'partial', value:v}; /* still typing, e.g. "9" */
  return {state:'ok', value: Math.round(v * 10) / 10};
}

/* ---------- program cards ---------- */
function card(d){
  const s = saved.has(d.k);
  let range;
  if (d.med != null){
    const span = Math.max(1, pos(d.p75) - pos(d.p25));
    range =
      '<div class="rng" role="img" aria-label="Middle half of reported offers ' + d.p25 + ' to ' + d.p75 +
        ' percent, median offer ' + d.med + ' percent' + (avg != null ? ', you are at ' + avg + ' percent' : '') + '">' +
        '<i class="t"></i>' +
        '<i class="q" style="left:' + pos(d.p25) + '%;width:' + span + '%"></i>' +
        '<i class="m" style="left:' + pos(d.med) + '%"></i>' +
        (avg != null ? '<i class="y" style="left:' + pos(avg) + '%"><span>You</span></i>' : '') +
      '</div>' +
      '<div class="ends"><span>65%</span><span>100%</span></div>' +
      '<div class="range-meta"><span>Middle half of offers <b>' + d.p25 + '–' + d.p75 + '%</b></span>' +
      '<span>Median offer <b>' + d.med + '%</b></span></div>';
  } else {
    range = '<p class="no-range">' + (d.o
      ? d.o + ' offer' + (d.o === 1 ? '' : 's') + ' reported so far — not enough for a range yet.'
      : 'No offers reported yet. Someone has to be first — maybe it’ll be you.') + '</p>';
  }
  return '<article class="card">' +
    '<div class="card-top"><div><h2>' + esc(d.p) + '</h2>' +
      '<div class="uni">' + esc(d.u) + (d.c ? ' <span class="ouac">(' + esc(d.c) + ')</span>' : '') + '</div></div>' +
      (FITS[d.fit] ? '<span class="fit ' + d.fit + '">' + FITS[d.fit] + '</span>' : '') +
    '</div>' + range +
    '<div class="reports"><span><i>' + d.o + '</i> offers reported</span>' +
      (d.r ? '<span><i>' + d.r + '</i> rejected</span>' : '') +
      (d.w ? '<span><i>' + d.w + '</i> waitlisted</span>' : '') +
      (d.f ? '<span><i>' + d.f + '</i> deferred</span>' : '') + '</div>' +
    '<div class="actions">' +
      '<button class="save" data-k="' + esc(d.k) + '" aria-pressed="' + s + '">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5h10v15l-5-3.6-5 3.6z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg>' +
        '<span>' + (s ? 'Pinned' : 'Pin') + '</span></button>' +
      '<button class="eclink" data-p="' + esc(d.p) + '" data-u="' + esc(d.u) + '">Extracurricular ideas</button>' +
    '</div>' +
  '</article>';
}

function segs(){
  const c = lastCounts;
  const L = [
    ['all','All programs'],
    ['above','Above the median' + (c ? ' (' + c.above + ')' : '')],
    ['in','In the range' + (c ? ' (' + c.in + ')' : '')],
    ['reach','A reach' + (c ? ' (' + c.reach + ')' : '')],
    ['saved','Pinned (' + saved.size + ')']
  ];
  $('seg').innerHTML = L.map(([k, t]) =>
    '<button data-k="' + k + '" aria-pressed="' + (fitF === k) + '">' + t + '</button>'
  ).join('');
}
function filtersActive(){
  return $('q').value.trim() !== '' || $('uni').value !== '' || fitF !== 'all' || $('sort').value !== 'n';
}
function syncClear(){
  $('clearQ').hidden = $('q').value === '';
  $('clearFilters').hidden = !filtersActive();
}
function clearFilters(){
  $('q').value = '';
  $('uni').value = '';
  $('sort').value = 'n';
  fitF = 'all';
  segs(); syncClear(); load();
}

function emptyState(){
  if (fitF === 'saved')
    return '<div class="empty"><b>Nothing pinned yet.</b>' +
      '<p>Tap <b>Pin</b> on any program and it will wait for you here, so you can compare your shortlist.</p>' +
      '<button class="empty-btn" data-action="browse">Browse all programs</button></div>';
  if ($('q').value.trim())
    return '<div class="empty"><b>No programs match “' + esc($('q').value.trim()) + '”.</b>' +
      '<p>Try a shorter word, the school name, or the OUAC code — programs hide under weird names.</p>' +
      '<button class="empty-btn" data-action="clear-search">Clear search</button></div>';
  return '<div class="empty"><b>Nothing matches those filters.</b>' +
    '<p>Loosen one filter and programs will come back.</p>' +
    '<button class="empty-btn" data-action="clear-filters">Clear all filters</button></div>';
}

function draw(){
  $('count').innerHTML = '<b>' + total + ' program' + (total === 1 ? '' : 's') + '</b>' +
    (avg != null ? ' · your average ' + avg + '%'
                 : ' · add your average above to see where you land') +
    (capped ? ' · search or filter to narrow it down' : '');
  $('grid').innerHTML = items.length ? items.map(card).join('') : emptyState();
  const left = total - items.length;
  $('more').hidden = left <= 0 || capped;
  $('more').textContent = 'Show more programs (' + left + ' left)';
}

function showError(msg){
  const b = $('gridError');
  b.innerHTML = '<span>' + esc(msg) + '</span><button class="empty-btn" data-action="retry">Retry</button>';
  b.hidden = false;
}
function hideError(){ $('gridError').hidden = true; }

async function load(append){
  const id = ++seq;
  if (!append) offset = 0;
  hideError();
  const grid = $('grid');
  grid.setAttribute('aria-busy', 'true');
  if (!loadedOnce && !append)
    grid.innerHTML = '<div class="skeleton" aria-hidden="true"></div>'.repeat(6);
  else if (!append)
    grid.classList.add('updating');
  try {
    const r = await fetch('/api/programs', {
      method: 'POST',
      headers: {'content-type': 'application/json'},
      body: JSON.stringify({q: $('q').value, u: $('uni').value, sort: $('sort').value, fit: fitF, avg, offset, keys: [...saved]})
    });
    const j = await r.json();
    if (id !== seq) return;
    if (!r.ok) throw new Error(j.error || 'Something went wrong on our end.');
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
    lastCounts = j.counts;
    loadedOnce = true;
    segs(); syncClear();
    updateReport();
    const ap = parseAvg($('avg').value);
    if (!$('avg').matches(':focus') || ap.state === 'ok' || ap.state === 'empty') showHint(defaultHint());
    draw();
  } catch(e){
    if (id !== seq) return;
    loadedOnce = true;
    if (!items.length) grid.innerHTML = '';
    showError('Couldn’t load programs. Check your connection, then retry.');
    $('count').textContent = items.length ? $('count').textContent : 'Programs didn’t load.';
  } finally {
    if (id === seq){
      grid.setAttribute('aria-busy', 'false');
      grid.classList.remove('updating');
    }
  }
}

/* ---------- live example dashboard ---------- */
function updateReport(){
  const head = $('reportHead'), rows = document.querySelectorAll('#reportRows .rrow');
  if (!head || !rows.length) return;
  head.innerHTML = avg == null
    ? 'Example — type your average above'
    : 'Your average&nbsp; <b>' + avg + '%</b>';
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
      ? 'These three are examples. Real programs are below — they update as you type.'
      : lastCounts
        ? 'Across every real program: above the median in ' + lastCounts.above +
          ', in the range for ' + lastCounts.in + ', a reach for ' + lastCounts.reach + '.'
        : 'On these three examples: ' + above + ' above, ' + inR + ' in the range, ' + reach + ' a reach.';
  }
}

/* ---------- average input ---------- */
function applyAvg(value, schedule){
  avg = value;
  if (avg == null && ['above','in','reach'].includes(fitF)) fitF = 'all';
  $('copy').hidden = avg == null;
  updateReport();
  segs(); syncClear();
  try { history.replaceState(null, '', avg == null ? location.pathname : '?avg=' + avg); } catch(e){}
  if (avg != null) ls.set('avg', avg);
  if (schedule){
    clearTimeout(timer);
    timer = setTimeout(() => load(), 250);
  }
}
function onAvgInput(){
  const p = parseAvg($('avg').value);
  if (p.state === 'ok'){ showHint(defaultHint()); applyAvg(p.value, true); }
  else if (p.state === 'empty'){ showHint(defaultHint()); applyAvg(null, true); }
  else if (p.state === 'partial'){ showHint('Keep typing — a Top 6 average looks like 92.5.'); }
  else showHint('Enter a number between 50 and 100, like 92.5.', true);
}
function submitAvg(){
  const p = parseAvg($('avg').value);
  if (p.state === 'ok'){
    $('avg').value = p.value;
    showHint(defaultHint());
    applyAvg(p.value, false);
    load();
    toResults();
  } else if (p.state === 'empty'){
    showHint('Type your Top 6 average first — for example 92.5.', true);
    $('avg').focus();
  } else {
    showHint('Enter a number between 50 and 100, like 92.5.', true);
    $('avg').focus();
    $('avg').select();
  }
}
$('avg').addEventListener('input', onAvgInput);
$('avg').addEventListener('keydown', e => { if (e.key === 'Enter') submitAvg(); });
$('avg').addEventListener('blur', () => {
  const p = parseAvg($('avg').value);
  if (p.state === 'ok') $('avg').value = p.value;
});
$('go').onclick = submitAvg;

/* ---------- filters / grid actions ---------- */
$('seg').onclick = e => {
  const k = e.target.dataset.k;
  if (!k) return;
  if (['above','in','reach'].includes(k) && avg == null){
    toPrompt('Add your average first, then this filter can sort programs for you.');
    return;
  }
  fitF = k; segs(); syncClear(); load();
};
$('clearFilters').onclick = clearFilters;
$('clearQ').onclick = () => { $('q').value = ''; syncClear(); load(); $('q').focus(); };
$('q').addEventListener('input', () => {
  syncClear();
  clearTimeout(timer);
  timer = setTimeout(() => load(), 250);
});
$('q').addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('q').value){ $('q').value = ''; syncClear(); load(); }
});
['uni','sort'].forEach(i => $(i).addEventListener('change', () => { syncClear(); load(); }));
$('more').onclick = () => { offset += PAGE; load(true); };
$('gridError').onclick = e => {
  if (e.target.dataset.action === 'retry') load();
};
$('grid').onclick = e => {
  const act = e.target.closest('[data-action]');
  if (act){
    if (act.dataset.action === 'clear-search'){ $('q').value = ''; syncClear(); load(); $('q').focus(); }
    if (act.dataset.action === 'clear-filters') clearFilters();
    if (act.dataset.action === 'browse'){ fitF = 'all'; segs(); syncClear(); load(); }
    return;
  }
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
    b.querySelector('span').textContent = saved.has(k) ? 'Pinned' : 'Pin';
  }
};
$('copy').onclick = async () => {
  try { await navigator.clipboard.writeText(location.href); $('copy').textContent = 'Copied — send it to the group chat.'; }
  catch(e){ $('copy').textContent = 'Copy the address bar — that works too.'; }
  setTimeout(() => $('copy').textContent = 'Copy link', 2600);
};

updatePinCount();
segs();
syncClear();
updateReport();
const init = new URLSearchParams(location.search).get('avg') || ls.get('avg') || '';
const initParsed = parseAvg(init);
if (initParsed.state === 'ok'){
  $('avg').value = initParsed.value;
  applyAvg(initParsed.value, false);
}
load();
