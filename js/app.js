// Gym Body Map: app logic. Data lives in data/exercises.js and data/programs.js.
{
const DAYS=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const photo=n=>{const x=INFO[n];if(!x||!x.img.length)return '<div class="ph"></div>';return `<div class="ph">${x.img.map((u,i)=>`<img src="${esc(u)}" alt="${esc(n)}, ${i?'end':'start'} position" loading="lazy">`).join('')}<b>Start → end</b></div>`};
const steps=n=>{const x=INFO[n];return x&&x.steps.length?`<details><summary>Step by step</summary><ol>${x.steps.map(t=>`<li>${esc(t)}</li>`).join('')}</ol></details>`:''};
const ORDER=['chest','shoulders','biceps','triceps','forearms','abs','obliques','back','traps','lowerback','glutes','quads','hamstrings','calves'];
const KEY='gym-body-map-v1';
let plan=null,prev=null,sel='biceps';
try{plan=JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){plan=null}
if(!plan){plan={};DAYS.forEach(d=>plan[d]=[]);plan.Mon=[P('back','Pull-up'),P('back','Barbell row'),P('biceps','Barbell curl')];plan.Thu=[P('chest','Barbell bench press'),P('triceps','Rope pushdown')]}
DAYS.forEach(d=>{if(!Array.isArray(plan[d]))plan[d]=[]});
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(plan))}catch(e){}};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clone=o=>JSON.parse(JSON.stringify(o));
const $=id=>document.getElementById(id);
const note=t=>{$('note').textContent=t};
let day=DAYS[(new Date().getDay()+6)%7];try{const v=localStorage.getItem(KEY+'-day');if(DAYS.includes(v))day=v}catch(e){}
const setDay=d=>{day=d;try{localStorage.setItem(KEY+'-day',d)}catch(e){}paintBar();paintEx();paintWeek()};
const cnt=d=>plan[d].length;
function paintBar(){$('daybar').innerHTML=`<p>Adding moves to <b>${day}</b> · ${cnt(day)?cnt(day)+(cnt(day)>1?' moves':' move')+' planned':'rest day so far'}. Pick another day below.</p><div class="days" role="group" aria-label="Day to build">${DAYS.map(d=>`<button class="dbtn" type="button" data-day="${d}" aria-pressed="${d===day}">${d}<small>${cnt(d)||'–'}</small></button>`).join('')}</div>`}

function paintMap(){
  const used=new Set();DAYS.forEach(d=>plan[d].forEach(x=>used.add(x.m)));
  document.querySelectorAll('.m').forEach(g=>{const m=g.dataset.m;g.classList.toggle('on',m===sel);g.classList.toggle('plan',used.has(m)&&m!==sel)});
  $('chips').innerHTML=ORDER.map(m=>`<button class="chip" type="button" data-pick="${m}" aria-pressed="${m===sel}">${esc(M[m].n)}</button>`).join('');
}
function paintEx(){
  const g=M[sel];
  $('ex').innerHTML=`<h2>${esc(g.n)}</h2><p class="why">${esc(g.why)}</p>`+g.ex.map((e,i)=>`${i===g.more?`<h3 class="more">More ${g.ex.length-g.more} moves for ${esc(g.n.toLowerCase())}</h3>`:''}
    <div class="card">${photo(e[0])}<h3>${esc(e[0])}</h3>
      <div class="add">${plan[day].some(x=>x.name===e[0])?`<button class="btn on" type="button" data-add="${i}" aria-label="Remove ${esc(e[0])} from ${day}">✓ On ${day}</button>`:`<button class="btn" type="button" data-add="${i}">+ Add to ${day}</button>`}</div>
      <div class="meta"><span>${esc(e[1])}</span><span class="nw">${esc(e[2])}</span><span class="load ${e[3]}">${e[3][0].toUpperCase()+e[3].slice(1)} load</span></div>
      <p class="cue">${esc(e[4])}</p>${steps(e[0])}</div>`).join('')+`<p class="credit">Exercise photos and steps: <a href="https://github.com/yuhonas/free-exercise-db" target="_blank" rel="noopener">Free Exercise DB</a> (public domain).</p>`;
}
function paintWeek(){
  $('week').innerHTML=DAYS.map(d=>{const l=plan[d];return `<div class="day${d===day?' active':''}" data-day="${d}"><h3>${d}<span>${l.length?l.length+(l.length>1?' moves':' move'):''}</span></h3>${d===day?'<span class="tag">Adding here</span>':''}`+
   (l.length?`<ul>${l.map((x,i)=>`<li><span>${esc(x.name)}<small>${esc(M[x.m]?M[x.m].n:'')} · <span class="nw">${esc(x.sets)}</span></small></span><button class="x" type="button" data-del="${d}:${i}" aria-label="Remove ${esc(x.name)} from ${d}">×</button></li>`).join('')}</ul>`:'<p class="rest">Rest day</p>')+`</div>`}).join('');
}
function all(){paintMap();paintBar();paintEx();paintWeek()}
function keep(){prev=clone(plan)}

document.addEventListener('click',ev=>{
  const t=ev.target.closest('[data-m],[data-pick],[data-add],[data-del],[data-day]');if(!t)return;
  if(t.dataset.pick||t.dataset.m){sel=t.dataset.pick||t.dataset.m;paintMap();paintEx();if(t.dataset.m&&window.innerWidth<860)$('ex').scrollIntoView({behavior:'smooth',block:'start'});return}
  if(t.dataset.add!==undefined){const i=+t.dataset.add,e=M[sel].ex[i],d=day,k=plan[d].findIndex(x=>x.name===e[0]);keep();if(k>=0){plan[d].splice(k,1);note(`Removed ${e[0]} from ${d}.`)}else{plan[d].push({m:sel,name:e[0],sets:e[2]});note(`Added ${e[0]} to ${d}.`)}save();paintBar();paintEx();paintWeek();paintMap();return}
  if(t.dataset.day&&!t.dataset.del){setDay(t.dataset.day);return}
  if(t.dataset.del){const [d,i]=t.dataset.del.split(':');keep();const r=plan[d].splice(+i,1)[0];save();paintBar();paintEx();paintWeek();paintMap();note(`Removed ${r.name} from ${d}. Undo brings it back.`)}
});
$('map').addEventListener('keydown',ev=>{const g=ev.target.closest('.m');if(g&&(ev.key==='Enter'||ev.key===' ')){ev.preventDefault();g.dispatchEvent(new MouseEvent('click',{bubbles:true}))}});
document.querySelectorAll('.m').forEach(g=>{g.setAttribute('tabindex','0');g.setAttribute('role','button');g.setAttribute('aria-label',M[g.dataset.m].n)});
$('prog').innerHTML+=Object.keys(PROGRAMS).map(k=>`<option>${esc(k)}</option>`).join('');
function load(k){keep();plan={};DAYS.forEach(d=>plan[d]=clone(PROGRAMS[k].plan[d]||[]));save();all();note(`Loaded ${k}. Undo restores your previous week.`);$('week').scrollIntoView({behavior:'smooth',block:'start'})}
$('progs').innerHTML=Object.entries(PROGRAMS).map(([k,p],i)=>{const ms=new Set();Object.values(p.plan).forEach(l=>l.forEach(x=>ms.add(M[x.m].n)));return `<article class="pcard"><h3>${esc(k)}</h3><p class="pmeta"><span>${p.days} days a week</span><span>${esc(p.level)}</span><span>${esc(p.goal)}</span></p><p>${esc(p.note)}</p><p class="pmus">Trains: ${esc([...ms].join(', '))}</p><div class="prow"><button class="btn" type="button" data-load="${i}">Load this week</button>${p.src?`<a class="src" href="${esc(p.src[1])}" target="_blank" rel="noopener">${esc(p.src[0])}</a>`:'<span class="src">General template</span>'}</div></article>`}).join('');
$('progs').addEventListener('click',e=>{const b=e.target.closest('[data-load]');if(b)load(Object.keys(PROGRAMS)[+b.dataset.load])});
$('prog').addEventListener('change',e=>{const k=e.target.value;if(!k)return;load(k);e.target.value=''});

$('undo').addEventListener('click',()=>{if(!prev){note('Nothing to undo.');return}const cur=clone(plan);plan=prev;prev=cur;save();all();note('Undone.')});
$('clear').addEventListener('click',()=>{keep();DAYS.forEach(d=>plan[d]=[]);save();all();note('Week cleared. Undo brings it back.')});
$('copy').addEventListener('click',async()=>{const txt=DAYS.map(d=>d+': '+(plan[d].length?plan[d].map(x=>`${x.name} (${x.sets})`).join(', '):'Rest')).join('\n');try{await navigator.clipboard.writeText(txt);note('Plan copied.')}catch(e){note('Copy was blocked here. Select the week and copy it by hand.')}});
all();
// Colour theme: Auto follows the device, or pick Light or Dark. Saved on this device.
{const TK='gym-body-map-theme',NAMES={auto:'Auto',light:'Light',dark:'Dark'},NEXT={auto:'light',light:'dark',dark:'auto'};
let theme='auto';try{const t=localStorage.getItem(TK);if(t==='light'||t==='dark')theme=t}catch(e){}
const show=()=>{if(theme==='auto')delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=theme;$('theme').textContent='Theme: '+NAMES[theme];$('theme').setAttribute('aria-label','Colour theme: '+NAMES[theme]+'. Tap to change.')};
$('theme').addEventListener('click',()=>{theme=NEXT[theme];try{theme==='auto'?localStorage.removeItem(TK):localStorage.setItem(TK,theme)}catch(e){}show()});
show()}
// Installable app: offline cache and an install button where the browser offers one.
if('serviceWorker' in navigator&&location.protocol.startsWith('http')){try{navigator.serviceWorker.register('sw.js').catch(()=>{})}catch(e){}}
let promptEv=null;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptEv=e;$('install').hidden=false});
$('install').addEventListener('click',async()=>{if(!promptEv)return;promptEv.prompt();try{await promptEv.userChoice}catch(e){}promptEv=null;$('install').hidden=true});
const standalone=window.matchMedia('(display-mode: standalone)').matches||navigator.standalone;
if(/iphone|ipad|ipod/i.test(navigator.userAgent)&&!standalone&&location.protocol.startsWith('http'))$('ioshint').hidden=false;
}
