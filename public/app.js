const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ls = {
  get(k){ try { return localStorage.getItem(k); } catch(e){ return null; } },
  set(k, v){ try { localStorage.setItem(k, v); } catch(e){} }
};
const PAGE = 24;
const FITS = {above:'Above the median', in:'Within the range', reach:'A reach', few:'Few reports'};
let avg = null, fitF = 'all', offset = 0, items = [], total = 0, capped = false, meta = null, seq = 0, timer;
let saved = new Set(JSON.parse(ls.get('saved') || '[]'));
const pos = v => Math.max(0, Math.min(100, (v - 65) / 35 * 100));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Filter bar gets a soft shadow once it sticks. */
let ticking = false;
function onScroll(){
  const bar = $('filterbar');
  if (bar) bar.classList.toggle('stuck', bar.getBoundingClientRect().top <= 0);
  ticking = false;
}
addEventListener('scroll', () => {
  if (!ticking){ ticking = true; requestAnimationFrame(onScroll); }
}, {passive:true});
addEventListener('resize', onScroll, {passive:true});

/* Hero mouse element: a mint spotlight follows the pointer, the collage
   cards drift at different depths with a slight tilt, and the prompt box
   glows more as the pointer gets closer. Smoothed with a rAF lerp.
   Touch devices get a gentle idle float from CSS instead. */
(function heroPointer(){
  const panel = $('heroPanel');
  if (!panel || reduced || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const prompt = $('promptBox');
  let tx = 0, ty = 0, cx = 0, cy = 0, glow = 0, glowT = 0, raf = null;
  function frame(){
    cx += (tx - cx) * 0.07;
    cy += (ty - cy) * 0.07;
    glow += (glowT - glow) * 0.10;
    panel.style.setProperty('--px', cx.toFixed(3));
    panel.style.setProperty('--py', cy.toFixed(3));
    panel.style.setProperty('--glow', glow.toFixed(3));
    if (Math.abs(tx - cx) > 0.001 || Math.abs(ty - cy) > 0.001 || Math.abs(glowT - glow) > 0.002){
      raf = requestAnimationFrame(frame);
    } else raf = null;
  }
  function kick(){ if (!raf) raf = requestAnimationFrame(frame); }
  panel.addEventListener('pointermove', e => {
    const r = panel.getBoundingClientRect();
    const nx = (e.clientX - r.left) / r.width;
    const ny = (e.clientY - r.top) / r.height;
    tx = (nx - 0.5) * 2;
    ty = (ny - 0.5) * 2;
    panel.style.setProperty('--mx', (nx * 100).toFixed(1) + '%');
    panel.style.setProperty('--my', (ny * 100).toFixed(1) + '%');
    if (prompt){
      const p = prompt.getBoundingClientRect();
      const dx = Math.max(p.left - e.clientX, 0, e.clientX - p.right);
      const dy = Math.max(p.top - e.clientY, 0, e.clientY - p.bottom);
      glowT = Math.max(0, 1 - Math.hypot(dx, dy) / 260);
    }
    kick();
  });
  panel.addEventListener('pointerleave', () => { tx = 0; ty = 0; glowT = 0; kick(); });
})();

/* The round arrow in the prompt takes you to the results. */
$('go').onclick = () => {
  const target = $('filterbar');
  if (target) target.scrollIntoView({behavior: reduced ? 'auto' : 'smooth', block: 'start'});
};

/* Reveal cards as they enter. Cards are visible by default; the hidden
   starting state is only applied once we know the observer works. */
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
    r.style.setProperty('--d', Math.min(i, 7) * 65 + 'ms');
    observer.observe(r);
  });
};

function card(d){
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
      ? 'Only a few offers reported so far, so there is no range to show yet. Treat this one with extra caution.'
      : 'No offers reported yet for this program.') + '</p>';
  }
  return '<article class="card rowitem">' +
    '<div class="card-top"><div><h2>' + esc(d.p) + '</h2>' +
      '<div class="uni">' + esc(d.u) + (d.c ? ' <span class="ouac">(' + esc(d.c) + ')</span>' : '') + '</div></div>' +
      (d.fit ? '<span class="fit ' + d.fit + '">' + FITS[d.fit] + '</span>' : '') +
    '</div>' + range +
    '<div class="reports"><span><i>' + d.o + '</i> offers</span>' +
      (d.r ? '<span><i>' + d.r + '</i> rejected</span>' : '') +
      (d.w ? '<span><i>' + d.w + '</i> waitlisted</span>' : '') +
      (d.f ? '<span><i>' + d.f + '</i> deferred</span>' : '') + '</div>' +
    '<div class="actions">' +
      '<button class="save" data-k="' + esc(d.k) + '" aria-pressed="' + s + '" aria-label="' +
        (s ? 'Remove from' : 'Save to') + ' my list">' + (s ? 'Saved to your list' : 'Save to my list') + '</button>' +
      '<button class="eclink" data-p="' + esc(d.p) + '" data-u="' + esc(d.u) + '">EC ideas</button>' +
    '</div>' +
  '</article>';
}

function segs(){
  const L = [['all','All programs'],['above','Above median'],['in','In range'],['reach','Reach'],['saved','Saved (' + saved.size + ')']];
  $('seg').innerHTML = L.map(([k, t]) =>
    '<button data-k="' + k + '" aria-pressed="' + (fitF === k) + '"' +
    (['above','in','reach'].includes(k) && avg == null ? ' disabled' : '') + '>' + t + '</button>'
  ).join('');
}

function draw(){
  $('count').innerHTML = '<b>' + total + ' program' + (total === 1 ? '' : 's') + '</b>' +
    (avg != null ? ' &middot; showing where a ' + avg + '% average lands' : ' &middot; add your average above to see where you land');
  $('grid').innerHTML = items.length ? items.map(card).join('')
    : '<div class="empty">' + (fitF === 'saved'
        ? 'Nothing saved yet. Tap &ldquo;Save to my list&rdquo; on any program and it will wait for you here.'
        : 'No programs match that. Try a shorter search, or clear a filter or two.') + '</div>';
  $('more').hidden = items.length >= total || capped;
  if (capped) $('count').innerHTML += ' &middot; search or filter to narrow the list';
  revealRows($('grid'));
  onScroll();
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
    if (!r.ok){ $('grid').innerHTML = '<div class="empty">' + esc(j.error || 'Something went wrong.') + '</div>'; return; }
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
    $('hint').innerHTML = c
      ? 'Nice &mdash; you&rsquo;re above the median in <b>' + c.above + '</b> programs, within the range for <b>' + c.in + '</b>, and a reach for <b>' + c.reach + '</b>.'
      : meta.reports.toLocaleString() + ' reports across ' + meta.programs.toLocaleString() + ' programs at ' + meta.unis + ' universities.';
    draw();
  } catch(e){
    if (id === seq) $('grid').innerHTML = '<div class="empty">Could not load programs. Check your connection and try again.</div>';
  }
}

function setAvg(raw){
  const v = parseFloat(String(raw).replace(',', '.'));
  avg = v >= 50 && v <= 100 ? v : null;
  if (avg == null && ['above','in','reach'].includes(fitF)) fitF = 'all';
  $('copy').hidden = avg == null;
  try { history.replaceState(null, '', avg == null ? location.pathname : '?avg=' + avg); } catch(e){}
  if (avg != null) ls.set('avg', avg);
  segs();
  clearTimeout(timer);
  timer = setTimeout(() => load(), 200);
  if (raw && avg == null) $('hint').textContent = 'Enter an average between 50 and 100.';
}

$('avg').oninput = e => setAvg(e.target.value);
$('avg').addEventListener('keydown', e => { if (e.key === 'Enter') $('go').click(); });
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
    b.setAttribute('aria-label', (saved.has(k) ? 'Remove from' : 'Save to') + ' my list');
    b.textContent = saved.has(k) ? 'Saved to your list' : 'Save to my list';
  }
};
$('q').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => load(), 250); });
['uni','sort'].forEach(i => $(i).addEventListener('input', () => load()));
$('more').onclick = () => { offset += PAGE; load(true); };
$('copy').onclick = async () => {
  try { await navigator.clipboard.writeText(location.href); $('copy').textContent = 'Link copied'; }
  catch(e){ $('copy').textContent = 'Copy the address bar'; }
  setTimeout(() => $('copy').textContent = 'Copy link to share', 2000);
};

const init = new URLSearchParams(location.search).get('avg') || ls.get('avg') || '';
$('avg').value = init;
setAvg(init);
onScroll();
