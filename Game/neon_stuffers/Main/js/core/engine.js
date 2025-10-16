import { TACTICS } from './tactics.js';
import { pickMove, decideTactic } from './ai.js';
import { pushLog } from './log.js';
import { clamp } from './util.js';

function d(a){ a.debuffs = a.debuffs || {}; return a.debuffs; }
function stacks(a, key){ const v = d(a)[key]||0; return v>0 ? v : 0; }
function ensureBase(a){ if (a.baseMaxAP == null) a.baseMaxAP = a.maxAP || 3; if (a.maxAP == null) a.maxAP = a.baseMaxAP; }
const STAGE_BARELY_MOBILE = 4;
const STAGE_IMMOBILE = 5;
const WP_PER_STAGE = 20;

// Party wipe helper
function partyWiped(getPartyObj, activeIdx, actorA){
  try{
    const p = getPartyObj ? getPartyObj() : null;
    if (!p || !Array.isArray(p.slots)) return false;
    let wiped = true;
    for (let i=0;i<p.slots.length;i++){
      const id = p.slots[i];
      if (!id) continue;
      const st = (p.states && p.states[i]) || null;
      let stage = (st && (st.stage|0)) || (i===activeIdx ? (actorA && (actorA.stage|0)) : 0);
      if (stage < 5 /* STAGE_IMMOBILE */){ wiped = false; break; }
    }
    return wiped;
  }catch(e){ return false; }
}


/** ==== Party State Persistence & Bench Tick ==================================
 * We persist minimal per-slot state in sessionStorage.party.states[slot].
 * On swap we snapshot the outgoing actor and hydrate the incoming actor.
 * While benched, AP regenerates slowly (benchMult), ATB is accumulated to feed AP.
 */
const BENCH_AP_MULT = 0.45; // 45% of normal fill while benched
const BASE_ATB_BY_STAGE = [1.15, 1.05, 0.95, 0.85, 0.70, 0.50];

function getPartyObj(){
  try{ const raw=sessionStorage.getItem('party'); const p=raw?JSON.parse(raw):null; return p||null; }catch(e){ return null; }
}
function savePartyObj(p){ sessionStorage.setItem('party', JSON.stringify(p)); }

function ensurePartyStates(p){
  if (!p.states || !Array.isArray(p.states) || p.states.length!==3){
    p.states = [null,null,null];
  }
}

function serializeActor(a){
  return {
    id: a.id || a.name || null,
    stage: a.stage|0,
    wp: a.wp|0,
    humiliation: a.humiliation|0,
    overexposed: a.overexposed|0,
    atb: Math.max(0, Math.min(100, a.atb|0)),
    apPoints: a.apPoints|0,
    maxAP: a.maxAP|0,
    tactic: a.tactic||'ALL_OUT',
    debuffs: Object.assign({}, a.debuffs||{}),
    cooldowns: Object.assign({}, a.cooldowns||{})
  };
}

function hydrateActorFromState(a, s){
  if (!s) return a;
  a.stage = s.stage|0;
  a.wp = s.wp|0;
  a.humiliation = s.humiliation|0;
  a.overexposed = s.overexposed|0;
  a.atb = Math.max(0, Math.min(100, s.atb|0));
  ensureBase(a);
  a.maxAP = s.maxAP || a.maxAP;
  a.apPoints = Math.max(0, Math.min(a.maxAP, s.apPoints|0));
  a.tactic = s.tactic || a.tactic || 'ALL_OUT';
  a.debuffs = Object.assign({}, s.debuffs||{});
  a.cooldowns = Object.assign({}, s.cooldowns||{});
  return a;
}

function benchTick(p, activeSlot, dt, speed){
  // progress ATB/AP slowly for benched allies
  if (!p || !p.states) return;
  for (let i=0;i<3;i++){
    if (i===activeSlot) continue;
    const st = p.states[i];
    if (!st) continue;
    const base = BASE_ATB_BY_STAGE[ Math.max(0, Math.min(5, st.stage|0)) ] || 0.9;
    const tactic = TACTICS[ st.tactic || 'ALL_OUT' ];
    const fillMod = (tactic && tactic.fillMod) || 1.0;
    const waddle = Math.max(0, Math.min(3, (st.debuffs && st.debuffs.waddle) || 0));
    let perTick = base * fillMod;
    if (waddle>0){
      const mult = Math.max(0, 1 - (0.20 + 0.10*(waddle-1)));
      perTick *= mult;
    }
    perTick *= BENCH_AP_MULT;
    st.atb = Math.max(0, Math.min(100, (st.atb||0) + perTick * (dt / (100 / speed)) * 10));
    while (st.atb >= 100 && (st.apPoints||0) < (st.maxAP||3)){
      st.atb -= 100;
      st.apPoints = (st.apPoints||0) + 1;
    }
  }
}


// --- Per-status decay registry ---------------------------------------------
// ms: cadence for -1 stack (only while stacks > 0)
// floor: minimum stacks (default 0)
// label: UI text root used for flash
const DECAY = {
  gluttony:   { ms: 14000, floor: 0, label: 'Gluttony' },   // slower to wear off
  bloat:      { ms:  8000, floor: 0, label: 'Bloat'    },   // volatile, bleeds off faster
  waddle:     { ms: 12000, floor: 0, label: 'Waddle'   },   // lingers but recovers
  gutlock:    { ms: 20000, floor: 0, label: 'Gutlock'  },   // sticks the longest
  wobble:     { ms: 10000, floor: 0, label: 'Wobble'   },   // baseline
  bellyspill: { ms: 16000, floor: 0, label: 'Belly Spill' } // sticky but not forever
};

function addWPAsStage(actor, wp){
  if (!actor || !actor.gainWeight) return 0;
  const stages = wp / WP_PER_STAGE;
  if (stages <= 0) return 0;
  return actor.gainWeight(stages);
}

function procClassFor(key){
  switch(key){
    case 'gluttony': return 'gluttony';
    case 'bloat': return 'bloat';
    case 'waddle': return 'waddle';
    case 'bellyspill': return 'spill';
    case 'gutlock': return 'gutlock';
    case 'wobble': return 'wobble';
    default: return '';
  }
}


export function _wrapEnemySlim(enemy){
  if (!enemy) return;
  try{
    const origSlim = enemy.slimOne ? enemy.slimOne.bind(enemy) : null;
    enemy._slimToned = true;
    enemy.slimOne = function(){
      // Prefer partial WP reduction over full stage drop
      const thr = (this.thresholds && this.thresholds[this.stage]) || 20;
      if ((this.wp||0) > 0){
        const reduce = Math.ceil(thr * 0.5);
        this.wp = Math.max(0, (this.wp|0) - reduce);
        return true;
      } else {
        if (this.stage > 0 && Math.random() < 0.5){
          this.stage -= 1;
          this.wp = 0;
          return true;
        }
        return false;
      }
    };
  }catch(e){}
}

export function startCombat({actorA, actorB, ui, onEnd=null}){
  _wrapEnemySlim(actorB);
  const { partyEl, enemyEl, logEl, renderActorPanel, renderDrawer, ensureDrawerHandler, refreshDrawerTick, flashProc } = ui;

  let speed = 1, paused = false, tickMs = 100, acc = 0, lastTs = 0, lastDrawerRedraw = 0, ended = false;

  const pauseBtn = document.getElementById('pauseBtn');
  const speedBtn = document.getElementById('speedBtn');
  const tacticSelect = document.getElementById('tacticSelect');

  pauseBtn.onclick = () => { paused = !paused; pauseBtn.textContent = paused ? '▶ Resume' : '⏸ Pause'; };
  speedBtn.onclick = () => { speed = (speed===1?2:1); speedBtn.textContent = (speed===2 ? '⏪ 1x' : '⏩ 2x'); };
  tacticSelect.onchange = () => setTactic(actorA, tacticSelect.value);

  document.getElementById('party').onclick = () => {
    const drawer = document.getElementById('drawer');
    if (drawer.classList.contains('hidden')) { renderDrawer(actorA); drawer.classList.remove('hidden'); }
    else { drawer.classList.add('hidden'); }
  };

  for (const a of [actorA, actorB]){
    d(a); a.cooldowns = a.cooldowns || {}; a.swapLockMs = a.swapLockMs || 0;
    if (a._gutlockPrev == null) a._gutlockPrev = 0;
    if (a._bellySpillProcs == null) a._bellySpillProcs = 0;
    if (a._waddleSkipArmed == null) a._waddleSkipArmed = false;
    // Per-status decay timers: key -> ms
    if (!a._decayTimers) a._decayTimers = Object.create(null);
    ensureBase(a);
  }

  let moveMap = new Map(actorA.moves.map(m => [m.id, m]));
  function attemptPlayerMove(id){
    const move = moveMap.get(id);
    if (!move) return;
    if ((actorA.cooldowns[id]||0) > 0) return;
    if (actorA.apPoints < (move.costAP||1)) return;
    if (actorA.swapLockMs > 0) return;
    actorA.apPoints -= (move.costAP||1);
    doAction(actorA, actorB, move);
  }
  ensureDrawerHandler();
  window.__playerActor = actorA;
  try{ if (ui && ui.attachKeyboard) ui.attachKeyboard(actorA); }catch(e){}
  window.__ui = Object.assign(window.__ui||{}, { _attemptPlayerMove: attemptPlayerMove });

// --- Mid-fight swap (UI calls window.__swapToActive) ---
function swapToActiveFromParty(){
  try{
    if (!window.__makeActorById) return;
    const raw = sessionStorage.getItem('party');
    const p = raw ? JSON.parse(raw) : null;
    if (!p || !Array.isArray(p.slots)) return;
    const newSlot = Math.max(0, Math.min(2, p.activeIndex|0));
    const id = p.slots[newSlot];
    if (!id) return;
    const next = window.__makeActorById(id);
    if (!next) return;
    next.tactic = actorA.tactic || next.tactic;
    d(next); next.cooldowns = next.cooldowns || {}; next.swapLockMs = next.swapLockMs || 0;
    if (next._gutlockPrev == null) next._gutlockPrev = 0;
    if (next._bellySpillProcs == null) next._bellySpillProcs = 0;
    if (next._waddleSkipArmed == null) next._waddleSkipArmed = false;
    if (!next._decayTimers) next._decayTimers = Object.create(null);
    ensureBase(next);
    // snapshot old
    try{ let po = getPartyObj(); if (po){ ensurePartyStates(po); po.states[activeSlot] = serializeActor(actorA); savePartyObj(po);} }catch(e){}
    // swap + hydrate
    actorA = next;
    activeSlot = newSlot;
    try{ let p2 = getPartyObj(); if (p2){ ensurePartyStates(p2); if (p2.states[activeSlot]) hydrateActorFromState(actorA, p2.states[activeSlot]); } }catch(e){}
    moveMap = new Map(actorA.moves.map(m => [m.id, m]));
    renderActorPanel(partyEl, actorA, 'Player');
    renderDrawer(actorA);
    ensureDrawerHandler();
  window.__playerActor = actorA;
  try{ if (ui && ui.attachKeyboard) ui.attachKeyboard(actorA); }catch(e){}
    if (ui.renderBench) ui.renderBench(actorA);
    tacticSelect.value = actorA.tactic || 'ALL_OUT';
    pushLog(`Swapped in ${actorA.name}.`);
  }catch(e){}
}
window.__swapToActive = swapToActiveFromParty;

// === Dev Menu (bottom-right) ===
function ensureDevMenu(){
  if (document.getElementById('devmenu')) return;
  const box = document.createElement('div');
  box.id = 'devmenu';
  box.innerHTML = `
    <div class="devdock">
      <button id="dev_toggle" class="devbtn">Dev ▸</button>
      <div id="dev_panel" class="devpanel hidden">
        <div class="devrow">
          <label id="dev_target">Target:
            <input type="radio" name="devwho" value="player" checked> Player
            <input type="radio" name="devwho" value="enemy"> Enemy
          </label>
        </div>
        <div class="devgroup">
          <div class="devtitle">Humiliation</div>
          <div class="devrow">
            <button data-dev="humil:-10">-10</button>
            <button data-dev="humil:+10">+10</button>
            <input id="dev_hset" type="number" min="0" max="150" placeholder="set value">
            <button data-dev="humil:set">Apply</button>
          </div>
        </div>
        <div class="devgroup">
          <div class="devtitle">Debuffs</div>
          <div class="devrow">
            <select id="dev_debuff">
              <option>gluttony</option>
              <option>bloat</option>
              <option>bellyspill</option>
              <option>waddle</option>
              <option>wobble</option>
              <option>gospelAura</option>
            </select>
          </div>
          <div class="devrow">
            <button data-dev="debuff:+1">+1 stack</button>
            <button data-dev="debuff:-1">-1 stack</button>
            <button data-dev="debuff:clear">Clear</button>
          </div>
        </div>
        <div class="devgroup">
          <div class="devtitle">Size / WP Stage</div>
          <div class="devrow">
            <button data-dev="size:+1">Stage +1</button>
            <button data-dev="size:-1">Stage -1</button>
          </div>
        </div>
        <div class="devgroup">
          <div class="devtitle">ATB / AP</div>
          <div class="devrow">
            <button data-dev="atb:0">ATB 0%</button>
            <button data-dev="atb:50">ATB 50%</button>
            <button data-dev="atb:100">ATB 100%</button>
          </div>
          <div class="devrow">
            <button data-dev="ap:-1">AP -1</button>
            <button data-dev="ap:+1">AP +1</button>
            <button data-dev="ap:fill">Fill</button>
            <button data-dev="ap:clear">Clear</button>
          </div>
        </div>
        <div class="devgroup">
          <div class="devtitle">Overexposed / CDs</div>
          <div class="devrow">
            <button data-dev="ox:+1">Overexposed +1</button>
            <button data-dev="ox:clear">Clear</button>
            <button data-dev="ox:set4">Set 4</button>
          </div>
          <div class="devrow">
            <button data-dev="cds:reset">Reset Cooldowns</button>
          </div>
        </div>
        <div class="devgroup">
          <div class="devtitle">Party</div>
          <div class="devrow">
            <select id="dev_party_slot">
              <option value="1">Slot 2</option>
              <option value="2">Slot 3</option>
            </select>
            <select id="dev_party_char">
              <option value="momo">Momo</option>
              <option value="yuzu">Yuzu</option>
              <option value="rika">Rika</option>
              <option value="mikuru">Mikuru</option>
              <option value="ayu">Ayu</option>
            </select>
            <button data-dev="party:add">Add</button>
            <button data-dev="party:remove">Remove</button>
          </div>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(box);
  const panel = box.querySelector('#dev_panel');
  const toggle = box.querySelector('#dev_toggle');
  toggle.addEventListener('click', ()=> panel.classList.toggle('hidden'));

  const devTarget = ()=> (document.querySelector('#dev_target input[name=devwho]:checked')?.value === 'enemy' ? actorB : actorA);
  box.addEventListener('click', (e)=>{
    const b = e.target.closest('button[data-dev]'); if (!b) return;
    e.preventDefault();
    const [group, action] = b.getAttribute('data-dev').split(':');
    const tgt = devTarget(); if (!tgt) return;

    if (group==='humil'){
      if (action==='+10'){ tgt.humiliation = clamp((tgt.humiliation||0)+10, 0, 150); }
      else if (action==='-10'){ tgt.humiliation = clamp((tgt.humiliation||0)-10, 0, 150); }
      else if (action==='set'){ const v = parseInt(document.getElementById('dev_hset').value||'0',10); tgt.humiliation = clamp(v, 0, 150); }
      renderActorPanel(tgt.isPlayer?partyEl:enemyEl, tgt, tgt.isPlayer?'Player':'Enemy'); return;
    }
    if (group==='debuff'){
      const key = document.getElementById('dev_debuff').value;
      d(tgt)[key] = d(tgt)[key]||0;
      if (action==='+1'){ d(tgt)[key] = Math.min(3, d(tgt)[key]+1); }
      else if (action==='-1'){ d(tgt)[key] = Math.max(0, d(tgt)[key]-1); }
      else if (action==='clear'){ d(tgt)[key] = 0; }
      renderActorPanel(tgt.isPlayer?partyEl:enemyEl, tgt, tgt.isPlayer?'Player':'Enemy'); return;
    }
    if (group==='size'){
      if (action==='+1'){ if (tgt.gainWeight) tgt.gainWeight(1); }
      else if (action==='-1'){ if (tgt.slimOne) tgt.slimOne(); }
      renderActorPanel(tgt.isPlayer?partyEl:enemyEl, tgt, tgt.isPlayer?'Player':'Enemy'); return;
    }
    if (group==='atb'){
      const amt = parseInt(action,10); tgt.atb = Math.max(0, Math.min(100, amt));
      renderActorPanel(tgt.isPlayer?partyEl:enemyEl, tgt, tgt.isPlayer?'Player':'Enemy'); return;
    }
    if (group==='ap'){
      ensureBase(tgt);
      if (action==='-1'){ tgt.apPoints = Math.max(0, (tgt.apPoints||0)-1); }
      else if (action==='+1'){ tgt.apPoints = Math.min(tgt.maxAP, (tgt.apPoints||0)+1); }
      else if (action==='fill'){ tgt.apPoints = tgt.maxAP; }
      else if (action==='clear'){ tgt.apPoints = 0; }
      renderDrawer(actorA); renderActorPanel(tgt.isPlayer?partyEl:enemyEl, tgt, tgt.isPlayer?'Player':'Enemy'); return;
    }
    if (group==='ox'){
      tgt.overexposed = tgt.overexposed||0;
      if (action==='+1'){ tgt.overexposed += 1; }
      else if (action==='clear'){ tgt.overexposed = 0; }
      else if (action==='set4'){ tgt.overexposed = 4; }
      renderActorPanel(tgt.isPlayer?partyEl:enemyEl, tgt, tgt.isPlayer?'Player':'Enemy'); return;
    }
    if (group==='cds'){
      if (!tgt.cooldowns) tgt.cooldowns = {}; for (const k in tgt.cooldowns){ tgt.cooldowns[k]=0; }
      renderDrawer(actorA); return;
    }
    if (group==='party'){
      try{
        const raw = sessionStorage.getItem('party'); const P = raw?JSON.parse(raw):null; if (!P) return;
        const slot = parseInt(document.getElementById('dev_party_slot').value,10);
        if (action==='add'){ const id = document.getElementById('dev_party_char').value; P.slots[slot] = id; }
        else if (action==='remove'){ P.slots[slot] = null; }
        sessionStorage.setItem('party', JSON.stringify(P));
        if (ui.renderBench) ui.renderBench(actorA);
      }catch(e){}
      return;
    }
  });
}
ensureDevMenu();


  renderActorPanel(partyEl, actorA, 'Player');
    renderActorPanel(enemyEl, actorB, 'Enemy');
    if (ui.renderBench) ui.renderBench(actorA);
// Persist active actor state and advance bench AP
try{
  partyObj = getPartyObj(); if (partyObj){ ensurePartyStates(partyObj); }
  if (partyObj){
    partyObj.states[activeSlot] = serializeActor(actorA);
    // Also ensure defaults for other slots
    for (let i=0;i<3;i++){ if (i!==activeSlot && partyObj.states[i]==null && partyObj.slots && partyObj.slots[i]){
      partyObj.states[i] = { stage:0, wp:0, humiliation:0, overexposed:0, atb:0, apPoints:0, maxAP: actorA.maxAP||3, tactic:'CONSERVE', debuffs:{}, cooldowns:{} };
    }}
    benchTick(partyObj, activeSlot, dt, speed);
    savePartyObj(partyObj);
  }
}catch(e){}


// Party state: track active slot and hydrate from stored state (if present)
let partyObj = getPartyObj(); if (partyObj){ ensurePartyStates(partyObj); }
let activeSlot = partyObj ? Math.max(0, Math.min(2, partyObj.activeIndex|0)) : 0;
if (partyObj && partyObj.states[activeSlot]){
  hydrateActorFromState(actorA, partyObj.states[activeSlot]);
  renderActorPanel(partyEl, actorA, 'Player'); // reflect hydrated values
}

function safePush(html){ pushLog(logEl, html); }

  function setTactic(actor, t){
    const cfg = TACTICS[t] || TACTICS.ALL_OUT;
    actor.tactic = t;
    actor.swapLockMs = cfg.swapCommitMs;
    safePush(`<span class="kicker">${actor.name} switches tactics → ${labelTactic(t)}</span>`);
    const drawer = document.getElementById('drawer');
    if (drawer && !drawer.classList.contains('hidden') && renderDrawer) renderDrawer(actorA);
  }
  function labelTactic(t){
    const names = { ALL_OUT:'All-Out Offensive', DEFENSIVE:'Play Defensive', PROTECT:'Protect', SHOW_OFF:'Show Off', CONSERVE:'Conserve' };
    return names[t] || t;
  }

  function loop(ts){
    if (!lastTs) lastTs = ts;
    const dt = ts - lastTs; lastTs = ts;
    acc += dt;
    while (acc >= tickMs){ tick(tickMs); acc -= tickMs; }
    if (!ended) requestAnimationFrame(loop);
  }

  function applyStatusDecay(actor, dt){
    const deb = d(actor);
    // Advance timers for statuses that currently have stacks
    for (const key in DECAY){
      const cfg = DECAY[key];
      const cur = deb[key] || 0;
      if (cur <= (cfg.floor || 0)) { actor._decayTimers[key] = 0; continue; }
      actor._decayTimers[key] = (actor._decayTimers[key] || 0) + dt;
      // Decay can tick multiple times if lag spikes
      while (actor._decayTimers[key] >= cfg.ms && deb[key] > (cfg.floor || 0)){
        actor._decayTimers[key] -= cfg.ms;
        deb[key] = Math.max(cfg.floor || 0, deb[key] - 1);
        if (flashProc) flashProc(actor, (cfg.label || key) + ' -1', procClassFor(key));
      }
    }
    // (Optional) If bellyspill fully clears, keep the spill proc counter so sustained strings still reward.
  }

  function applyPersistentStatuses(actor){
    ensureBase(actor);
    // Gutlock: cap AP and show on apply (only when increasing)
    actor.maxAP = Math.max(1, actor.baseMaxAP - (stacks(actor,'gutlock')>0 ? 1 : 0));
    if (actor.apPoints > actor.maxAP) actor.apPoints = actor.maxAP;
    const g = stacks(actor,'gutlock');
    if (g > actor._gutlockPrev){
      const inc = g - actor._gutlockPrev;
      addWPAsStage(actor, 5 * inc);
      if (flashProc) flashProc(actor, 'Gutlock -1 max AP', 'gutlock');
    }
    actor._gutlockPrev = g;

    // Waddle: arm a skip the first time you are in stage ≥ 4 while Waddle > 0
    if (actor.stage >= STAGE_BARELY_MOBILE && stacks(actor,'waddle')>0){
      if (!actor._waddleSkipArmed){
        actor._waddleSkipArmed = true;
        actor._skipNext = true;
        if (flashProc) flashProc(actor, 'Waddle (skip)', 'waddle');
      }
    } else {
      actor._waddleSkipArmed = false;
    }
  }

  function progressATB(actor, dt){
  const ENEMY_ATB_MULT = 0.90;
    const cfg = TACTICS[actor.tactic] || TACTICS.ALL_OUT;
    let perTick = actor.atbFillRate(cfg);
    // Hard stun: freeze ATB progression
    if ((actor.debuffs && (actor.debuffs.stunMs|0) > 0)) return;
    if (!actor.isPlayer) perTick *= ENEMY_ATB_MULT;
    const w = stacks(actor,'waddle');
    if (w > 0){
      const mult = Math.max(0, 1 - (0.20 + 0.10*(w-1)));
      perTick *= mult;
    }
    actor.atb = clamp(actor.atb + perTick * (dt / (100 / speed)) * 10, 0, 100);
    if (actor.isPlayer){
      while (actor.atb >= 100 && actor.apPoints < actor.maxAP){
        actor.atb -= 100;
        actor.apPoints += 1;
      }
    }
  }

  function tick(dt){
  function _decayTempWindows(actor, dt){
    if (!actor) return;
    actor.debuffs = actor.debuffs || {};
    if (actor.debuffs.counterWindowMs != null){
      actor.debuffs.counterWindowMs = Math.max(0, (actor.debuffs.counterWindowMs|0) - dt);
      if (actor.debuffs.counterWindowMs === 0){ delete actor.debuffs.counterWindowMs; delete actor.debuffs.counterWP; }
    }
    
    if (actor.debuffs.stunMs != null){
      actor.debuffs.stunMs = Math.max(0, (actor.debuffs.stunMs|0) - dt);
      if (actor.debuffs.stunMs === 0){ delete actor.debuffs.stunMs; }
    }

    if (actor.debuffs.guardWindowMs != null){
      actor.debuffs.guardWindowMs = Math.max(0, (actor.debuffs.guardWindowMs|0) - dt);
      if (actor.debuffs.guardWindowMs === 0){ delete actor.debuffs.guardWindowMs; delete actor.debuffs.guardReflectHumil; }
    }
  }

    if (paused || ended) return;

    
    _decayTempWindows(actorA, dt);
    _decayTempWindows(actorB, dt);
if (actorA.stage>=STAGE_IMMOBILE || actorB.stage>=STAGE_IMMOBILE){
      const loser = actorA.stage>=STAGE_IMMOBILE ? actorA : actorB;
      const winner = (loser===actorA) ? actorB : actorA;
      safePush(`<strong class="kicker">${winner.name} wins!</strong> ${loser.name} is immobilized.`);
      paused = true; ended = true;
      setTimeout(()=>{ try{ onEnd && onEnd({ winner, loser }); }catch(e){ console.error('onEnd error', e); } }, 50);
      return;
    }

    // Timed decay first, then persistents
    applyStatusDecay(actorA, dt);
    applyStatusDecay(actorB, dt);

    applyPersistentStatuses(actorA);
    applyPersistentStatuses(actorB);

    actorA.swapLockMs = Math.max(0, actorA.swapLockMs - dt);
    actorB.swapLockMs = Math.max(0, actorB.swapLockMs - dt);
    for (const a of [actorA, actorB]){
      for (const id in a.cooldowns){ if (a.cooldowns[id] > 0) a.cooldowns[id] = Math.max(0, a.cooldowns[id] - dt); }
    }

    progressATB(actorA, dt);
    progressATB(actorB, dt);

    
    // Adaptive AI tactic swap for enemy
    try{
      if ((actorB._tacticSwapLockMs|0) <= 0){
        const nextTac = decideTactic(actorB, actorA);
        if (nextTac && nextTac !== (actorB.tactic||'ALL_OUT')){
          actorB.tactic = nextTac;
          const lock = (TACTICS[nextTac] && TACTICS[nextTac].swapCommitMs) || 700;
          actorB._tacticSwapLockMs = lock;
          safePush(`${actorB.name} shifts stance to <em>${nextTac.replace('_',' ')}</em>.`);
        }
      }
    }catch(e){}

    if (actorB.atb >= 100) doAction(actorB, actorA);

    renderActorPanel(partyEl, actorA, 'Player');
    renderActorPanel(enemyEl, actorB, 'Enemy');
    if (ui.renderBench) ui.renderBench(actorA);
lastDrawerRedraw += dt;
    if (lastDrawerRedraw >= 150){ lastDrawerRedraw = 0; refreshDrawerTick && refreshDrawerTick(actorA); }
    
    // Victory check → stop loop and show choice
    try{
      if (!ended && (actorB && actorB.stage >= STAGE_IMMOBILE)){
        ended = true;
        // Define post-fight navigations wired to original onEnd
        window.__gotoDungeon = window.__gotoDungeon || (function(){ try{ onEnd && onEnd({ winner: actorA, loser: actorB, reason: 'victory' }); }catch(e){} });
        const metaV = { mainId: (actorA&&actorA.id)||'player', mainName: (actorA&&actorA.name)||'Player',
                        foeId: (actorB&&actorB.id)||'foe', foeName: (actorB&&actorB.name)||'Opponent' };
        try{ if (ui && ui.showVictoryScreen) ui.showVictoryScreen(metaV); }catch(e){}
      }
    }catch(e){}
    // Defeat (party wipe) check → stop loop and show defeat → bad ending
    try{
      const p = (typeof getPartyObj === 'function') ? getPartyObj() : null;
      const activeIdx = p ? Math.max(0, Math.min(2, p.activeIndex|0)) : 0;
      if (!ended && partyWiped && partyWiped(getPartyObj, activeIdx, actorA)){
        ended = true;
        window.__gotoMainMenu = window.__gotoMainMenu || (function(){ try{ if (window.showMainMenu) window.showMainMenu(); else window.location.href = window.location.href.split('#')[0]; }catch(e){ window.location.href = window.location.href.split('#')[0]; } });
        const metaD = { mainId: (actorA&&actorA.id)||'player', mainName: (actorA&&actorA.name)||'Player',
                        foeId: (actorB&&actorB.id)||'foe', foeName: (actorB&&actorB.name)||'Opponent',
                        reason: 'All party members were immobilized.' };
        try{ if (ui && ui.showDefeatScreen) ui.showDefeatScreen(metaD); }catch(e){}
      }
    }catch(e){}// (updated) party wipe defeat handled above with ended=true and overlay
}

  function doAction(user, foe, forcedMove){
    if (user._skipNext){ user._skipNext = false; safePush(`${user.name} waddles helplessly and cannot act!`); user.atb = 0; return; }
    if (user._skipNext){ user._skipNext = false; safePush(`${user.name} waddles helplessly and cannot act!`); user.atb = 0; return; }

    // Stunned actors cannot act
    if ((user.debuffs && (user.debuffs.stunMs|0) > 0)){ user.atb = 0; return; }

    const cfg = TACTICS[user.tactic] || TACTICS.ALL_OUT;
    user.atb = 0;

    // Counter intercept: if defender armed a counter window, trigger and skip the attack
    try{
      const deb = (foe.debuffs||{});
      if ((deb.counterWindowMs|0) > 0 && (deb.counterWP|0) > 0){
        const st = Math.max(0, Math.min(4, foe.stage|0));
        const mult = 1 + 0.20 * st; // weight-scaled
        const wpPush = Math.max(0, Math.round((deb.counterWP|0) * mult));
        if (typeof user.addWP === 'function') user.addWP(wpPush);
        safePush(`<strong>${foe.name}</strong> counters (x${mult.toFixed(1)})! ${user.name} staggers.`);
        delete deb.counterWindowMs; delete deb.counterWP; foe.debuffs = deb;
        return;
      }
    }catch(e){}

    const move = forcedMove || pickMove(user, foe, cfg);
    if (!move) { safePush(`${user.name} hesitates…`); return; }
    if (forcedMove == null && (user.cooldowns[move.id]||0) > 0){ return; }

    const result = move.perform({ user, foe, ally: user });
    // Guard reflect humiliation if defender has an active guard window
    try{
      const deb = foe.debuffs || {};
      if ((deb.guardWindowMs|0) > 0 && (deb.guardReflectHumil|0) > 0){
        const val = deb.guardReflectHumil|0;
        if (typeof user.addHumil === 'function'){ user.addHumil(val); }
        safePush(`${user.name} reels from reflected shame (-${val} composure).`);
        delete deb.guardWindowMs; delete deb.guardReflectHumil; foe.debuffs = deb;
      }
    }catch(e){}
    if (move.cooldownMs) user.cooldowns[move.id] = move.cooldownMs;

    let pushed = (result && result.pushedStages) ? result.pushedStages : 0;

    // Bloat
    const bloat = stacks(foe,'bloat');
    if (bloat >= 3){
      foe.gainWeight(1);
      d(foe).bloat = 0; if (foe._decayTimers) foe._decayTimers['bloat'] = 0;
      safePush(`<em>${foe.name}'s belly POPS from bloat!</em>`);
      if (flashProc) flashProc(foe, 'Bloat POP!', 'bloat-pop');
    } else if (bloat > 0 && pushed > 0){
      const mult = 1 + 0.25 * Math.min(2, bloat);
      const extra = pushed * (mult - 1);
      if (extra > 0){ foe.gainWeight(extra); if (flashProc) flashProc(foe, `Bloat +${Math.round(extra*WP_PER_STAGE)} WP`, 'bloat'); }
    }

    // Overexposed multipliers
    if (foe.overexposed > 0 && pushed > 0 && (foe.overexposedVulnerability||1) > 1){
      const extra = pushed * ((foe.overexposedVulnerability||1) - 1);
      if (extra > 0) foe.gainWeight(extra);
    }
    if (foe.overexposed > 0 && pushed > 0){
      const bonus = Math.max(0, Math.floor(pushed));
      if (bonus > 0) foe.gainWeight(bonus);
      foe.overexposed -= 1;
    }

    // Belly Spill
    if (pushed > 0 && stacks(foe,'bellyspill') > 0){
      addWPAsStage(user, 5);
      if (flashProc){ flashProc(foe, 'Belly Spill', 'spill'); flashProc(user, '+5 WP (spill)', 'splash'); }
      foe._bellySpillProcs = (foe._bellySpillProcs||0) + 1;
      if (foe._bellySpillProcs >= 3){
        d(foe).gluttony = (d(foe).gluttony||0) + 1;
        foe._bellySpillProcs = 0;
        safePush(`${foe.name} develops Gluttony from repeated spills!`);
        if (flashProc) flashProc(foe, 'Gluttony +1', 'gluttony');
      }
    }

    // Actor-side statuses
    const glt = stacks(user,'gluttony');
    if (glt > 0){
      addWPAsStage(user, 3 * glt);
      if (flashProc) flashProc(user, `Gluttony +${3*glt} WP`, 'gluttony');
    }
    const wob = stacks(user,'wobble');
    if (wob > 0){
      if (user.addHumil) user.addHumil(5 * wob);
      if (flashProc) flashProc(user, `Wobble +${5*wob}% humil`, 'wobble');
      if ((user.overexposed||0) > 0){
        addWPAsStage(user, 3 * wob);
        if (flashProc) flashProc(user, `Wobble +${3*wob} WP`, 'wobble');
      }
    }

    safePush(result && result.text ? result.text : `${user.name} uses ${move.name}.`);
  }

  requestAnimationFrame(loop);
}
