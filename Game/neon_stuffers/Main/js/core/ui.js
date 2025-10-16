
// js/core/ui.js
import { clamp, weightStageName } from './util.js';

function buildPanel(el){
  el.innerHTML = `
    <div class="panel actor">
      <h2><span class="who"></span>: <span class="name"></span> <span class="stage"></span></h2>
      <div class="row">
        <div class="badge humil"></div>
        <div class="badge overexp"></div>
      </div>
      <div class="bar" aria-label="ATB">
        <div class="fill"></div>
      </div>
      <div class="statline">
        <div class="badge lock"></div>
        <div class="badge movecount"></div>
      </div>
      <div class="procbar" aria-live="polite"></div>
    </div>
  `;
  const root = el.querySelector('.actor');
  el._refs = {
    root,
    who: root.querySelector('.who'),
    name: root.querySelector('.name'),
    stage: root.querySelector('.stage'),
    humil: root.querySelector('.humil'),
    overexp: root.querySelector('.overexp'),
    fill: root.querySelector('.fill'),
    lock: root.querySelector('.lock'),
    movecount: root.querySelector('.movecount'),
    catWrap: null,
    catChip: null,
    catPop: null,
    procs: root.querySelector('.procbar'),
    _lastCatsKey: ''
  };
}

const _actorToEl = new WeakMap();

function allowedCategoriesFor(actor){
  const present = new Set((actor.moves||[]).map(m=>m.category||'Other'));
  const KNOWN = ['Bruiser','Debuffer','Support','Tank','Burst','Controller','Trickster'];
  let classLabel = actor.classLabel || KNOWN.find(k => present.has(k)) || null;

  const list = [];
  if (present.has('Offensive')) list.push('Offensive');
  if (present.has('Defensive')) list.push('Defensive');
  if (present.has('Slimming'))  list.push('Slimming');
  if (classLabel && present.has(classLabel)) list.push(classLabel);
  if (present.has('Specials'))  list.push('Specials');
  if (!list.length) list.push(...Array.from(present));
  return list;
}

export function renderActorPanel(el, actor, label){
  if (!el) return;
  if (!el._refs) buildPanel(el);
  const r = el._refs;
  r.who.textContent = label;
  r.name.textContent = actor.name;
  r.stage.className = 'stage' + (actor.stage>=4 ? ' critical' : '');
  r.stage.textContent = weightStageName(actor.stage);
  r.humil.textContent = `Humiliation ${actor.humiliation}%`;
  r.overexp.textContent = `Overexposed ${actor.overexposed||0}`;
  r.fill.style.width = clamp(actor.atb,0,100) + '%';
  r.lock.textContent = `Tactic lock: ${Math.max(0, Math.ceil(actor.swapLockMs/100))}ms`;
  r.movecount.textContent = `Move pool: ${actor.moves.length}`;

  _actorToEl.set(actor, el);

  if (el.id === 'party') {
    if (!r.catWrap) {
      r.root.classList.add('has-tactic-hover');
      const wrap = document.createElement('div');
      wrap.className = 'tactic-wrap';
      wrap.innerHTML = `
        <button type="button" class="tactic-chip" title="Switch category"></button>
        <div class="tactic-pop" role="menu" aria-label="Switch category"></div>
      `;
      r.root.appendChild(wrap);
      r.catWrap = wrap;
      r.catChip = wrap.querySelector('.tactic-chip');
      r.catPop = wrap.querySelector('.tactic-pop');
      wrap.addEventListener('click', (ev)=> ev.stopPropagation());
      wrap.addEventListener('click', (ev)=>{
        const btn = ev.target.closest('button[data-cat]');
        if (!btn) return;
        const player = actor;
        player._drawerCat = btn.getAttribute('data-cat');
        const drawer = document.getElementById('drawer');
        if (drawer && !drawer.classList.contains('hidden')) renderDrawer(player);
        r.catChip.textContent = player._drawerCat;
      });
    }
    const cats = allowedCategoriesFor(actor);
    if (!actor._drawerCat || !cats.includes(actor._drawerCat)){
      actor._drawerCat = cats[0] || 'Offensive';
    }
    const key = cats.join('|');
    if (key !== r._lastCatsKey){
      r.catPop.innerHTML = cats.map(c=>`<button type="button" data-cat="${c}">${c}</button>`).join('');
      r._lastCatsKey = key;
    }
    if (r.catChip.textContent !== actor._drawerCat){
      r.catChip.textContent = actor._drawerCat;
    }
  }
}

export function flashProc(actor, text, cls=''){
  const el = _actorToEl.get(actor);
  if (!el || !el._refs) return;
  const bar = el._refs.procs;
  if (!bar) return;
  while (bar.children.length > 4) bar.removeChild(bar.firstElementChild);
  const tag = document.createElement('span');
  tag.className = 'proc ' + (cls||'');
  tag.textContent = text;
  bar.appendChild(tag);
  requestAnimationFrame(()=> tag.classList.add('show'));
  setTimeout(()=> tag.classList.add('fade'), 1200);
  setTimeout(()=> { if (tag.parentNode===bar) bar.removeChild(tag); }, 1650);
}

export function renderMoves(player, foe){}
export function renderDrawer(player){
  const drawer = document.getElementById('drawer');
  if (!drawer) return;
  const leaky = player.humiliation>=100 && player.humiliation<150;

  const cats = allowedCategoriesFor(player);
  if (!player._drawerCat || !cats.includes(player._drawerCat)){
    player._drawerCat = cats[0] || 'Offensive';
  }
  const catForView = player._drawerCat;

  const makeCard = (m)=>{
    if ((m.category||'') !== catForView) return '';
    const cd = player.cooldowns[m.id] || 0;
    const oncd = cd > 0;
    const icon = ((m.tags && m.tags[0]) ? m.tags[0][0] : '•').toUpperCase();
    const cdTxt = oncd ? (Math.ceil(cd/100)/10).toFixed(1)+'s' : 'Ready';
    const reqTxt = (m.reqMinStage && player.stage < m.reqMinStage) ? `Needs stage ≥ ${m.reqMinStage}` : '';
    const cost = m.costAP || 1;
    const name = leaky ? (m.nameLeaky || m.nameNormal || m.name) : (m.nameNormal || m.name);
    const insufficient = player.apPoints < cost;
    const disabled = oncd || insufficient || !!reqTxt;
    return `
      <div class="move-card ${disabled ? 'disabled' : ''}" data-move="${m.id}" data-cost="${cost}">
        <div class="move-top">
          <div class="move-icon ${oncd ? 'oncd' : ''}">${icon}</div>
          <div class="move-name">${name} ${leaky ? '💧' : ''}</div>
        </div>
        <div class="move-meta">${(m.tags||[]).join(', ')||'—'}</div>
        <div class="move-meta">Cost: ${cost} AP • Cooldown: <span class="cooldown">${cdTxt}</span></div>
        ${reqTxt ? `<div class="move-meta req">${reqTxt}</div>` : ''}
        <button type="button" class="btn use ${disabled ? 'disabled' : ''}">Use</button>
      </div>`;
  };

  const cards = (player.moves||[]).map(makeCard).join('');
  const section = `<div class="panel" style="margin-bottom:8px">
      <h3 style="margin:0 0 6px 0">${catForView}</h3>
      <div class="moves-grid">${cards || '<div class="move-meta">None</div>'}</div>
    </div>`;

  const apDots = Array.from({length: player.maxAP}, (_,i)=>`<span class="apdot ${i<player.apPoints?'filled':''}"></span>`).join('');
  drawer.innerHTML = `
    <div class="row" style="justify-content:space-between;align-items:center;margin-bottom:8px">
      <div><strong>${player.name}</strong> — ${leaky?'Leaky State':'Normal'} • Category: ${catForView}
        <div class="apbar">AP: ${apDots} <span class="apcap">(cap ${player.maxAP})</span></div>
        <div class="move-meta">Showing moves for <em>${catForView}</em>.</div>
      </div>
      <button id="drawerClose" class="badge">Close ×</button>
    </div>
    ${section}
  `;

  const close = drawer.querySelector('#drawerClose');
  if (close) close.onclick = () => drawer.classList.add('hidden');
  // Apply keyboard selection highlight
  (function(){
    try{
      const cats = allowedCategoriesFor(player);
      if (!player._drawerCat || !cats.includes(player._drawerCat)) player._drawerCat = cats[0]||'Offensive';
      const cards = Array.from(drawer.querySelectorAll('.move-card'));
      if (cards.length){ KB.selectedMoveIdx = Math.max(0, Math.min(KB.selectedMoveIdx, cards.length-1));
        cards.forEach((c,i)=> c.classList.toggle('kbd-selected', i===KB.selectedMoveIdx)); }
    }catch(e){}
  })();
}

export function refreshDrawerTick(player){
  const drawer = document.getElementById('drawer');
  if (!drawer || drawer.classList.contains('hidden')) return;

  // Update AP bar (assumes .apdot elements exist)
  const apDots = drawer.querySelectorAll('.apdot');
  apDots.forEach((dot, i)=> {
    dot.classList.toggle('filled', i < (player.apPoints|0));
  });

  // Update move cards
  const cards = drawer.querySelectorAll('.move-card');
  cards.forEach(card=>{
    const id   = card.getAttribute('data-move');
    const cost = parseInt(card.getAttribute('data-cost'), 10) || 1;
    const cd   = (player.cooldowns && player.cooldowns[id]) || 0;
    const oncd = cd > 0;
    const insufficient = (player.apPoints|0) < cost;
    const reqEl = card.querySelector('.req');
    const hasReqFail = !!(reqEl && reqEl.textContent && reqEl.textContent.trim());

    card.classList.toggle('disabled', oncd || insufficient || hasReqFail);

    const cdEl = card.querySelector('.cooldown');
    if (cdEl){
      cdEl.textContent = oncd ? ((Math.ceil(cd/100)/10).toFixed(1)+'s') : 'Ready';
    }
  });

  
  // Keep keyboard highlight stable (sticky by move ID)
  const arr = Array.from(cards);
  if (arr.length){
    let idx = -1;
    try{
      if (typeof KB !== 'undefined' && KB && KB.selectedMoveId){
        idx = arr.findIndex(c => (c.getAttribute('data-move')||'') === KB.selectedMoveId);
      }
    }catch(e){}
    if (idx < 0){
      idx = Math.max(0, Math.min((typeof KB !== 'undefined' && KB ? (KB.selectedMoveIdx|0) : 0), arr.length-1));
    }
    if (typeof KB !== 'undefined' && KB){
      KB.selectedMoveIdx = idx;
      const idNow = arr[idx] ? (arr[idx].getAttribute('data-move')||null) : null;
      if (idNow) KB.selectedMoveId = idNow;
    }
    arr.forEach((c,i)=> c.classList.toggle('kbd-selected', i === idx));
  }

}

export function ensureDrawerHandler(){
  if (window.__drawerAttached) return;
  const drawer = document.getElementById('drawer');
  if (!drawer) return;
  drawer.addEventListener('click', (e)=>{
    const btn = e.target.closest('.btn.use');
    if (!btn || btn.classList.contains('disabled')) return;
    const card = e.target.closest('.move-card');
    if (!card) return;
    const id = card.getAttribute('data-move');
    if (window.__ui && window.__ui._attemptPlayerMove){
      window.__ui._attemptPlayerMove(id);
    }
  });
  window.__drawerAttached = true;
}


export function renderBench(player){
  try{
    // Floating bench container (fixed so it doesn't affect layout or hover)
    const app = document.getElementById('app') || document.body;
    let float = document.getElementById('benchFloat');
    if (!float){
      float = document.createElement('div');
      float.id = 'benchFloat';
      float.style.position = 'fixed';
      float.style.display = 'flex';
      float.style.flexDirection = 'column';
      float.style.gap = '8px';
      float.style.zIndex = '5';
      app.appendChild(float);
    }
    const partyEl = document.getElementById('party');
    if (!partyEl){ float.style.display='none'; return; }
    float.style.display='flex';

    const r = partyEl.getBoundingClientRect();

    // Build chips first so we can measure
    float.innerHTML = '';
    let party = null;
    try { party = JSON.parse(sessionStorage.getItem('party')); } catch(e){ party = null; }
    const labelFor = (id)=>({ momo:'Momo', yuzu:'Yuzu', rika:'Rika', mikuru:'Mikuru', ayu:'Ayu' }[id] || '—');

    const addChip = (name, slot, empty)=>{
      const chip = document.createElement('div');
      chip.className = 'bench-chip' + (empty ? ' empty' : '');
      chip.setAttribute('data-slot', slot);
      chip.textContent = name;
      chip.addEventListener('click', ()=>{
        if (empty){
          chip.classList.remove('deny'); void chip.offsetWidth; chip.classList.add('deny');
          setTimeout(()=> chip.classList.remove('deny'), 450);
          return;
        }
        try{
          const raw = sessionStorage.getItem('party');
          const p = raw ? JSON.parse(raw) : null;
          if (!p) return;
          if (p.activeIndex === slot) return;
          p.activeIndex = slot;
          sessionStorage.setItem('party', JSON.stringify(p));
          if (window.__swapToActive) window.__swapToActive();
        }catch(e){}
      });
      float.appendChild(chip);
    };

    if (!party || !Array.isArray(party.slots)){
      addChip('Empty', 1, true);
      addChip('Empty', 2, true);
    } else {
      const activeIdx = Math.max(0, Math.min(2, party.activeIndex|0));
      const others = [];
      party.slots.forEach((id, idx)=>{ if (idx!==activeIdx) others.push({ id, idx }); });
      others.forEach(o=> addChip(o.id ? labelFor(o.id) : 'Empty', o.idx, !o.id));
      if (others.length < 2){
        for (let i=others.length; i<2; i++) addChip('Empty', activeIdx===0?1:0, true);
      }
    }

    // Position with small gutter (8px) to the left of the card
    const rect = float.getBoundingClientRect();
    const desiredLeft = r.left - rect.width - 8;
    const desiredTop = r.top + 6;
    float.style.left = Math.max(8, desiredLeft) + 'px';
    float.style.top = Math.max(8, desiredTop) + 'px';

  }catch(e){
    // silent fail
  }
}

// === Keyboard navigation (quick-select) ===
const KB = { enabled: true, selectedCatIdx: 0, selectedMoveIdx: 0, lastUsedMoveId: null };

function _getDrawer(){ return document.getElementById('drawer'); }
function _isTypingTarget(el){ return el && (el.tagName==='INPUT' || el.tagName==='TEXTAREA' || el.isContentEditable); }

function attachKeyboard(player){
  if (window.__kbAttached) return;
  window.addEventListener('keydown', (e)=>{
    if (!_getDrawer()) return; // only when combat shell exists
    if (_isTypingTarget(e.target)) return;
    const drawer = _getDrawer();
    const catPop = document.querySelector('.tactic-pop');
    const chip = document.querySelector('.tactic-chip');
    if (!player) return;
    const cats = allowedCategoriesFor(player);
    if (!cats.length) return;

    // Sync selectedCatIdx with current player._drawerCat
    if (!player._drawerCat || !cats.includes(player._drawerCat)) player._drawerCat = cats[0];
    KB.selectedCatIdx = Math.max(0, Math.min(cats.length-1, cats.indexOf(player._drawerCat)));

    const key = e.key;
    const isNumber = /^[1-8]$/.test(key);

    // Category switching
    if (key === 'q' || key === 'Q'){
      KB.selectedCatIdx = (KB.selectedCatIdx - 1 + cats.length) % cats.length;
      player._drawerCat = cats[KB.selectedCatIdx];
      renderDrawer(player); drawer.classList.remove('hidden');
      e.preventDefault(); return;
    }
    if (key === 'e' || key === 'E'){
      KB.selectedCatIdx = (KB.selectedCatIdx + 1) % cats.length;
      player._drawerCat = cats[KB.selectedCatIdx];
      renderDrawer(player); drawer.classList.remove('hidden');
      e.preventDefault(); return;
    }
    if (isNumber){
      const idx = parseInt(key,10)-1;
      if (idx < cats.length){
        KB.selectedCatIdx = idx;
        player._drawerCat = cats[idx];
        renderDrawer(player); drawer.classList.remove('hidden');
        e.preventDefault(); return;
      }
    }

    // Ensure drawer is open when navigating moves
    if (['a','A','d','D','ArrowUp','ArrowDown','Enter',' '].includes(key)) drawer.classList.remove('hidden');

    // Move list navigation
    const cards = Array.from(drawer.querySelectorAll('.move-card'));
    if (!cards.length) return;
    const clamp = (v,min,max)=> Math.max(min, Math.min(max, v));

    if (key === 'a' || key === 'A' || key === 'ArrowUp'){ KB.selectedMoveIdx = clamp(KB.selectedMoveIdx-1, 0, cards.length-1); _applySelection(cards); e.preventDefault(); return; }
    if (key === 'd' || key === 'D' || key === 'ArrowDown'){ KB.selectedMoveIdx = clamp(KB.selectedMoveIdx+1, 0, cards.length-1); _applySelection(cards); e.preventDefault(); return; }

    // Use move
    if (key === 'Enter' || key === ' '){
      const el = cards[KB.selectedMoveIdx];
      if (!el) return;
      const id = el.getAttribute('data-move');
      if (!id) return;
      KB.lastUsedMoveId = id;
      if (window.__ui && window.__ui._attemptPlayerMove) window.__ui._attemptPlayerMove(id);
      e.preventDefault(); return;
    }

    // Repeat last
    if (key === 'r' || key === 'R'){
      const id = KB.lastUsedMoveId;
      if (id && window.__ui && window.__ui._attemptPlayerMove) window.__ui._attemptPlayerMove(id);
      e.preventDefault(); return;
    }

    // Bench swap
    if (key.startsWith('F')){
      const f = parseInt(key.slice(1),10);
      if (f>=1 && f<=3 && window.__swapToActive){
        sessionStorage.setItem('activeIndex', String(f-1));
        window.__swapToActive();
        e.preventDefault(); return;
      }
    }
  });
  window.__kbAttached = true;
}

function _applySelection(cards){
  cards.forEach((c,i)=> c.classList.toggle('kbd-selected', i===KB.selectedMoveIdx));
  try{
    const el = cards[KB.selectedMoveIdx];
    if (el){
      const id = el.getAttribute('data-move');
      if (id) KB.selectedMoveId = id;
    }
  }catch(e){}
}


export const UI = {
  get partyEl(){ return document.getElementById('party'); },
  get enemyEl(){ return document.getElementById('enemy'); },
  get logEl(){ return document.getElementById('log'); },
  renderActorPanel,
  renderMoves,
  renderDrawer,
  refreshDrawerTick,
  ensureDrawerHandler,
  renderBench,
  flashProc,
  showDefeatScreen,
  showVictoryScreen,
  attachKeyboard
};


// Export keyboard attach for engine hook
export { attachKeyboard };


// === Defeat / Game Over Overlay ===

function showDefeatScreen(meta){
  try{
    const old = document.getElementById('defeat');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    const wrap = document.createElement('div');
    wrap.id = 'defeat';
    wrap.innerHTML = `
      <div class="defeat-card">
        <h2>Humiliating Defeat</h2>
        <div class="blurb"></div>
        <div class="actions">
          <button id="acceptDefeatBtn">Defeat</button>
        </div>
      </div>`;
    document.body.appendChild(wrap);
    const blurb = wrap.querySelector('.blurb');
    const mainName = (meta && meta.mainName)||'Your party';
    const foeName = (meta && meta.foeName)||'the foe';
    const reason = (meta && meta.reason)||'All party members were immobilized.';
    blurb.innerHTML = `<p><strong>${mainName}</strong> collapses, completely immobilized.</p><p>${reason}</p>`;
    wrap.querySelector('#acceptDefeatBtn').onclick = ()=> { try{ showBadEndingScreen && showBadEndingScreen(meta); }catch(e){} };
  }catch(e){ console.error('showDefeatScreen error', e); }
}



function showVictoryScreen(meta){
  try{
    const old = document.getElementById('victory');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    const wrap = document.createElement('div');
    wrap.id = 'victory';
    wrap.setAttribute('style','position:fixed; inset:0; z-index:999999; display:flex; align-items:center; justify-content:flex-start; align-items: flex-start; background:rgba(0,0,0,.7)');
    wrap.innerHTML = `
      <div class="victory-card" style="margin:8vh auto 0; max-width:780px; width:clamp(320px,80vw,780px); background:#0f0f18; border:1px solid #2a2a3c; border-radius:16px; box-shadow:0 10px 40px rgba(0,0,0,.5)">
        <div style="padding:18px 20px; border-bottom:1px solid #242436; font-size:20px; font-weight:700; letter-spacing:.03em; color:#7bff99">Victory</div>
        <div class="blurb" style="padding:18px 20px; line-height:1.5"></div>
        <div style="padding:14px 20px; display:flex; justify-content:flex-end; gap:10px; border-top:1px solid #242436">
          <button id="contDungeonBtn" class="primary" style="padding:10px 14px; border-radius:10px; background:#1e9e66; color:white; border:1px solid #2a664a; cursor:pointer">Continue</button>
        </div>
      </div>`;
    document.body.appendChild(wrap);
    const mainName = (meta && meta.mainName) || 'Your party';
    const foeName  = (meta && meta.foeName)  || 'the foe';
    wrap.querySelector('.blurb').innerHTML = `<p><strong>${mainName}</strong> wins the encounter against ${foeName}.</p>`;
    wrap.querySelector('#contDungeonBtn').onclick = ()=> {
      try{ wrap.remove(); }catch(e){}
      if (window.__gotoDungeon) { try{ window.__gotoDungeon(); }catch(e){} }
      else { window.location.reload(); }
    };
  }catch(e){ console.error('showVictoryScreen error', e); }
}

// === Bad Ending Screen ===
function showBadEndingScreen(meta){
  try{
    const old = document.getElementById('badending');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    const wrap = document.createElement('div');
    wrap.id = 'badending';
    wrap.innerHTML = `
      <div class="badending-card">
        <h2>Bad Ending</h2>
        <div class="story"></div>
        <div class="actions">
          <button id="endToMenuBtn">Main Menu</button>
        </div>
      </div>`;
    document.body.appendChild(wrap);

    const mainName = (meta && meta.mainName)||'Your party';
    const foeId = (meta && meta.foeId) || '';
    const foeName = (meta && meta.foeName)||'the foe';

    const BAD_ENDINGS = {
  'ayu|momo': (m)=> (`<p>${m.mainName} can’t lift a finger as Ayu’s guard never breaks. The last shove sends ${m.mainName} toppling—stuck, still, and utterly beaten.</p><p>Ayu’s victory is quiet and absolute. The route forward is sealed for now.</p>`),
      'ayu': (m)=> `<p>${m.mainName} crumples as Ayu looms in smug silence—her wall holds, their will doesn’t.</p><p>Every wobble turns to stillness; resistance gutters out. The bell tolls for a rematch, but not today.</p>`
    };
    const render = BAD_ENDINGS[foeId] || ((m)=> `<p>${m.mainName} is left helpless, mocked by ${m.foeName} as the world fades to black.</p><p>This is the price of overconfidence.</p>`);
    wrap.querySelector('.story').innerHTML = render({ mainName, foeName });

    wrap.querySelector('#endToMenuBtn').onclick = ()=> {
  try { if (window.showMainMenu) window.showMainMenu(); else window.location.href = window.location.href.split('#')[0]; }
  catch(e){ window.location.href = window.location.href.split('#')[0]; }
};
  }catch(e){ console.error('showBadEndingScreen error', e); }
}
