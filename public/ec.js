const CATS=[
{n:'Architecture & Design',re:/architect|design|urban|planning/i,intro:'Design programs care about how you think and make things. Some programs ask for a portfolio, so start collecting your work early.',ecs:[['Build a small portfolio','Sketches, models, digital work or photos of things you made, with notes on your process.'],['Art or design club','Yearbook, set design, visual arts or tech crew all show visual problem solving.'],['Hands-on building','Woodworking, 3D printing, Habitat for Humanity or home projects.'],['Document spaces','Sketch or photograph buildings and public spaces and write about what works.'],['Lead a creative project','Plan a mural, school event layout or a fundraiser display.']],tip:'Quality of work usually matters more than the number of activities.'},
{n:'Engineering',re:/engineer|mechatron|aerospace|materials/i,intro:'Engineering programs like students who build things, fix them and explain what they learned.',ecs:[['Robotics or STEM team','FIRST, VEX or a school team where you build and troubleshoot.'],['Projects at home','Arduino, electronics, 3D printing or repairing something instead of replacing it.'],['Design or science competitions','Science fair, engineering challenges or a design contest.'],['Tutor math or physics','Shows you understand it well enough to teach it.'],['Hands-on work','A job or volunteer role in a shop, makerspace or trades environment.']],tip:'Be ready to describe something that failed and how you fixed it.'},
{n:'Computer Science & Tech',re:/computer sci|software|data sci|computing|information tech|artificial|cyber|game dev|informatics/i,intro:'Tech programs like students who build real things and keep learning on their own.',ecs:[['Ship a real project','An app, site or game that people actually use, put on GitHub with a short write-up.'],['Hackathons','Great for teamwork, deadlines and building fast.'],['Coding contests','The CCC or similar contests show problem solving.'],['Teach or run a club','Start a coding club or teach younger students.'],['Help with real tech','Build a site for a local group or fix problems for a family business.']],tip:'One finished project you can explain beats five half-finished ones.'},
{n:'Health & Life Sciences',re:/health|recreation|sport|biotech|btech|life sci|biolog|biomed|medic|kinesio|nursing|pharm|neuro|nutrition|physio|human|biochem/i,intro:'Health programs look for care for people, steady commitment and good communication. Some use supplementary applications or interviews.',ecs:[['Healthcare volunteering','Hospitals, long-term care or clinics, where placements are available.'],['First aid and safety','St. John Ambulance, Red Cross or lifeguard training.'],['Peer tutoring or mentoring','Helping others learn science or supporting younger students.'],['Research or science fair','A lab placement, summer program or independent project.'],['Steady community service','Food banks or seniors programs, with hours over time.']],tip:'One placement you stuck with usually reads better than many one-offs. Keep notes on what you learned from each experience.'},
{n:'Business & Commerce',re:/commerce|\bcomm\b|real estate|business|bba|ivey|accounting|finance|management|economics|marketing|hospitality/i,intro:'Business programs like leadership, initiative and results you can point to.',ecs:[['Run a business or join DECA/FBLA','Even a small side business, tutoring service or Junior Achievement company counts.'],['Student council or treasurer','Managing a budget or event shows responsibility.'],['Part-time work','Customer-facing jobs show reliability and communication.'],['Lead a fundraiser','Track the money raised and people involved.'],['Finance or investing club','Stock market competitions or a business case challenge.']],tip:'Use numbers when you describe what you did: money raised, people reached, members.'},
{n:'Math, Science & Environment',re:/agricultur|math|statistic|physic|chemis|earth|geo|environment|astro|science|actuar/i,intro:'Science and math programs like curiosity and problem solving beyond the classroom.',ecs:[['Math and science contests','CEMC contests like Euclid or Galois, and the Olympiads.'],['Lab or research experience','A mentorship, summer program or science fair project.'],['Tutor or lead a STEM club','Explain hard ideas to others.'],['Environmental action','Eco club, conservation volunteering or a school sustainability project.'],['Explore on your own','Online courses, a data project or writing about a topic you love.']],tip:'Depth in one area shows more than a long list of unrelated activities.'},
{n:'Social Sciences, Law & Politics',re:/leadership|civic|crimin|crimon|gender|women|psycholog|sociolog|politic|international|criminolog|law|justice|public|anthropolog|social|global|economics/i,intro:'These programs value communication, critical thinking and an interest in how society works.',ecs:[['Debate, Model UN or Mock Trial','Builds speaking, research and argument skills.'],['Student council or advocacy','Take on an issue and work to change something.'],['Community volunteering','Settlement services, youth programs or legal clinics where students are welcome.'],['Writing','School newspaper, op-eds or a blog on issues you follow.'],['Mentoring or peer support','Working with people from different backgrounds.']],tip:'Show you can think about more than one side of an issue.'},
{n:'Arts & Humanities',re:/\barts?\b|studio|archaeolog|culture|english|history|humanit|music|drama|theatre|fine art|language|communicat|media|film|journal|philosoph|classics|literature|creative/i,intro:'Arts programs like a body of work, strong writing and creative initiative.',ecs:[['Write regularly','School paper, literary magazine, blog or writing contests.'],['Perform or create','Drama, music, visual art or film, and keep recordings or a portfolio.'],['Public speaking','Debate, speech competitions or hosting events.'],['Volunteer in culture','Libraries, museums, community theatres or festivals.'],['Personal projects','A podcast, short film, zine or anthology you finish and share.']],tip:'A portfolio or a few finished pieces can say more than a list of clubs.'},
{n:'Education',re:/education|\bbed\b|b\.ed|teaching|teacher|child|youth/i,intro:'Education programs look for experience guiding young people and strong communication.',ecs:[['Tutor or mentor','Work with younger students one-on-one.'],['Camp counsellor or coach','Leading groups of kids is highly relevant experience.'],['Volunteer in classrooms','Ask a teacher or school about helping out.'],['Youth leadership','Scouts, Guides, cadets or a youth council.'],['Run a workshop','Teach a skill you know to a group.']],tip:'Get a reference from someone who watched you work with young people.'}
],GEN={n:'General programs',intro:'Not sure where your program fits? These work almost anywhere.',ecs:[['Stay with what you care about','Long-term commitment to a few activities beats a long list.'],['Take on responsibility','Captain, organizer, treasurer or someone people rely on.'],['Give back to your community','Volunteer consistently, even a few hours a week.'],['Hold a job','Work shows reliability and real-world skills.'],['Learn and reflect','Be able to say what you did and what you learned from it.']],tip:'Check the program page for what the university actually asks for.'};
const classify=p=>CATS.find(c=>c.re.test(p))||GEN;
/* UI */
/* UI */
function tab(t){
  document.body.dataset.tab = t;
  document.querySelectorAll('.tabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === t));
  window.scrollTo(0, 0);
}
function showEc(c, p, u){
  $('ecpanel').innerHTML =
    '<div class="ec-head"><div class="uni">' + (p ? esc(p) + ' at ' + esc(u) : 'Browsing by type') + '</div>' +
    '<h2>' + esc(c.n) + '</h2><p>' + esc(c.intro) + '</p></div>' +
    '<div class="ecgrid">' + c.ecs.map(([t, w], i) =>
      '<div class="ecitem"><span class="ec-num">' + String(i + 1).padStart(2, '0') + '</span>' +
      '<h3>' + esc(t) + '</h3><p>' + esc(w) + '</p></div>').join('') + '</div>' +
    '<p class="ecnote"><b>Tip:</b> ' + esc(c.tip) + '</p>' +
    '<p class="ecnote">These are general ideas for this type of program. They are not requirements and are not taken from the admissions data. Many programs admit on grades alone, and others use supplementary applications, so check each program’s page.</p>';
  $('ecpanel').scrollIntoView({behavior: reduced ? 'auto' : 'smooth', block:'start'});
}
function syncEcClear(){ $('ecClear').hidden = $('ecq').value === ''; }
function clearEcSearch(){
  $('ecq').value = '';
  $('ecres').innerHTML = '';
  syncEcClear();
  $('ecq').focus();
}
let ecTimer, ecSeq = 0;
async function ecSearch(){
  const q = $('ecq').value.trim();
  const id = ++ecSeq;
  if (q.length < 2){
    $('ecres').innerHTML = q.length === 1
      ? '<p class="uni">Keep typing — one more letter and matching programs will show up.</p>' : '';
    return;
  }
  $('ecres').innerHTML = '<p class="uni">Searching…</p>';
  try {
    const r = await fetch('/api/programs', {
      method: 'POST',
      headers: {'content-type':'application/json'},
      body: JSON.stringify({q, sort:'n'})
    });
    const j = await r.json();
    if (id !== ecSeq) return;
    if (!r.ok) throw new Error(j.error || 'search failed');
    $('ecres').innerHTML = j.items.slice(0, 8).map(d =>
      '<button data-p="' + esc(d.p) + '" data-u="' + esc(d.u) + '">' + esc(d.p) + ' <span>' + esc(d.u) + '</span></button>'
    ).join('') || '<p class="uni">No program by that name. Try a shorter word, or tap a type below.</p>' +
      '<button data-action="ec-clear">Clear search</button>';
  } catch(e){
    if (id !== ecSeq) return;
    $('ecres').innerHTML = '<p class="uni">Search didn’t load. Check your connection, then try again — or tap a type below.</p>' +
      '<button data-action="ec-retry">Retry search</button>';
  }
}
$('ecq').addEventListener('input', () => {
  syncEcClear();
  clearTimeout(ecTimer);
  ecTimer = setTimeout(ecSearch, 250);
});
$('ecq').addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('ecq').value) clearEcSearch();
});
$('ecClear').onclick = clearEcSearch;
$('ecres').onclick = e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.action === 'ec-clear'){ clearEcSearch(); return; }
  if (b.dataset.action === 'ec-retry'){ ecSearch(); return; }
  document.querySelectorAll('#ectypes button').forEach(x => x.setAttribute('aria-pressed','false'));
  showEc(classify(b.dataset.p), b.dataset.p, b.dataset.u);
};
$('ectypes').innerHTML = [...CATS, GEN].map((c, i) =>
  '<button data-i="' + i + '" aria-pressed="false">' + esc(c.n) + '</button>').join('');
$('ectypes').onclick = e => {
  const b = e.target.closest('button');
  if (!b) return;
  document.querySelectorAll('#ectypes button').forEach(x =>
    x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
  showEc([...CATS, GEN][+b.dataset.i]);
};
document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => tab(b.dataset.t));
$('grid').addEventListener('click', e => {
  const b = e.target.closest('.eclink');
  if (!b) return;
  const a = b.dataset;
  tab('ec');
  $('ecq').value = '';
  $('ecres').innerHTML = '';
  syncEcClear();
  document.querySelectorAll('#ectypes button').forEach(x => x.setAttribute('aria-pressed','false'));
  showEc(classify(a.p), a.p, a.u);
});
