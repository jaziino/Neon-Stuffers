import { startCombat } from '../core/engine.js';
import { UI } from '../core/ui.js';
import { createMomo } from '../data/momo.js';
import { createYuzu } from '../data/yuzu.js';
import { createRika } from '../data/rika.js';
import { createMikuru } from '../data/mikuru.js';
import { createAyu } from '../data/ayu.js';
// js/scenes/dungeon.js
import { bootCombatPrototype } from './overworld.js';
import { startFirstEncounter } from './encounter.js';
import { getRun, saveRun, ensureRun } from './run.js';
import { loadParty } from './party.js';

/** Floor 1: Cyberpunk School (skeleton + Room 5 scripted rival) */

function el(html){ const t=document.createElement('template'); t.innerHTML=html.trim(); return t.content.firstElementChild; }

const FLOOR_KEY = 'floor1_school';

// Minimal floor state lives inside run under nodes[FLOOR_KEY]
function getFloor(){
  const r = ensureRun();
  if (!r.nodes[FLOOR_KEY]){
    r.nodes[FLOOR_KEY] = {
      room: 'homeroom',
      visited: { homeroom:0, hall:0, cafeteria:0, rooftop:0 },
      secrets: {},
      clears: 0,          // combats cleared on this floor
      step: 1             // how many rooms/scenes have been advanced (1..10; room 5 = rival)
    };
    saveRun(r);
  }
  return r.nodes[FLOOR_KEY];
}
function setFloor(next){ const r = ensureRun(); r.nodes[FLOOR_KEY] = next; saveRun(r); }

// Room list (skeleton). 'secretEdge' may appear under conditions.
const ROOMS = {
  homeroom: {
    name: 'Neon Homeroom',
    desc: 'Desks glow faintly. A projector blinks a warning about a campus-wide outage.',
    choices: [
      { to:'hall', label:'Slip into the Hallway' },
      { to:'cafeteria', label:'Head to the Cafeteria' }
    ],
    secretEdge: { // Reveal after first visit to cafeteria OR 2+ total clears
      test: (F)=> F.visited.cafeteria>0 || F.clears>=2,
      label: '??? (creaking closet)',
      to: 'secret_event_closet'
    }
  },
  hall: {
    name: 'Main Hall',
    desc: 'Locker LEDs pulse. The intercom pops with static laughter.',
    choices: [
      { to:'homeroom', label:'Back to Homeroom' },
      { to:'rooftop', label:'Stairwell to Rooftop' },
      { to:'cafeteria', label:'Follow the smell to Cafeteria' }
    ],
    secretEdge: {
      test: (F)=> (F.visited.hall>=1 && !F.secrets.hall_secret),
      label: '??? (jammed vending machine)',
      to: 'secret_event_vend'
    }
  },
  cafeteria: {
    name: 'Cafeteria',
    desc: 'Dispensers drool neon syrup. Benches stick to your clothes.',
    choices: [
      { to:'hall', label:'Back to Hall' },
      { to:'homeroom', label:'Sneak to Homeroom' }
    ],
    // Force a combat choice after first visit (skeleton encounter)
    combatEdge: {
      test: (F)=> F.visited.cafeteria>=1 && F.clears<1,
      label: 'Confront the Grease-Drone (Combat)',
      startCombat: true
    }
  },
  rooftop: {
    name: 'Rooftop',
    desc: 'Rain cuts clean lines through the city fog. A drone circles lazily.',
    choices: [
      { to:'hall', label:'Head Back Down' }
    ],
    secretEdge: {
      test: (F)=> F.clears>=1,
      label: '??? (maintenance hatch)',
      to: 'secret_event_hatch'
    }
  }
};

// Secret/Event resolvers (placeholder logic)
function resolveSecret(key, F){
  if (key==='secret_event_closet'){
    F.secrets.closet = true;
    // Reward stub: +1 start AP this run
    const run = ensureRun(); run.mods.startAPBonus = (run.mods.startAPBonus||0)+1; saveRun(run);
    return { title:'Hidden Closet', text:'You pry open a creaking closet—stash found (+1 start AP for future fights this run).' };
  }
  if (key==='secret_event_vend'){
    F.secrets.hall_secret = true;
    return { title:'Jammed Vending Machine', text:'You jiggle the servo; it coughs out sticky credits (no effect yet—stub).' };
  }
  if (key==='secret_event_hatch'){
    F.secrets.hatch = true;
    return { title:'Maintenance Hatch', text:'You mark a shortcut for later floors (no effect yet—stub).' };
  }
  return { title:'???', text:'A strange quiet falls. (stub)' };
}

export function showDungeon({ root }){
  ensureRun();
  const F = getFloor();

  root.innerHTML = '';
  document.body.classList.add('menu-mode');

  const wrap = el(`
    <div class="menu-wrap" style="max-width:980px">
      <h1 class="menu-title">Floor 1: Cyberpunk School</h1>
      <div class="menu-panel">
        <div id="roomBox"></div>
      </div>
      <div class="hint">Prototype: explore rooms, trigger one combat, discover hidden events. • Step <span id="stepNum">${F.step}</span>/10</div>
    </div>
  `);
  root.appendChild(wrap);

  renderRoom(wrap.querySelector('#roomBox'));
}

function renderRoom(container){
  const F = getFloor();

  // Special: Room 5 scripted rival encounter if MC is Momo (Ayu is the rival for Floor 1)
  const party = loadParty();
  const mainId = party?.slots?.[0];
  if (F.step === 5 && mainId === 'momo'){
    renderAyuVsMomoRival(container);
    return;
  }

  // Normal room flow
  const R = ROOMS[F.room];

  // Bump visit counter & advance step on entering a room
  F.visited[F.room] = (F.visited[F.room]||0) + 1;
  setFloor(F);

  container.innerHTML = `
    <div class="grid" style="display:grid; grid-template-columns: repeat(auto-fit,minmax(260px,1fr)); gap:12px;">
      <div class="tile" style="border:1px solid #2a2a3d; border-radius:12px; padding:14px; background:#101019;">
        <div style="font-weight:800; margin-bottom:6px;">${R.name}</div>
        <div class="desc" style="opacity:.85; min-height:54px;">${R.desc}</div>
      </div>
      <div class="tile" style="border:1px solid #2a2a3d; border-radius:12px; padding:14px; background:#101019;">
        <div style="font-weight:800; margin-bottom:6px;">Choices</div>
        <div id="choices"></div>
      </div>
    </div>
    <div id="eventBox" style="margin-top:10px;"></div>
  `;

  const choicesEl = container.querySelector('#choices');
  const eventBox = container.querySelector('#eventBox');

  function advanceStep(){
    const f = getFloor();
    f.step = Math.min(10, (f.step|0) + 1);
    setFloor(f);
    const stepSpan = document.getElementById('stepNum');
    if (stepSpan) stepSpan.textContent = String(f.step);
  }

  // Normal choices
  for (const c of (R.choices||[])){
    const b = document.createElement('button');
    b.textContent = c.label;
    b.addEventListener('click', ()=>{
      const F2 = getFloor();
      F2.room = c.to;
      setFloor(F2);
      advanceStep();
      renderRoom(container);
    });
    choicesEl.appendChild(b);
  }

  // Optional combat choice (explicit)
  if (R.combatEdge && R.combatEdge.test(getFloor())){
    const b = document.createElement('button');
    b.className = 'primary';
    b.textContent = R.combatEdge.label;
    b.addEventListener('click', ()=> startSkeletonCombat(()=>{
      const F2 = getFloor(); F2.clears += 1; setFloor(F2);
      document.body.classList.add('menu-mode');
      document.body.innerHTML = `<div id="game"></div>`;
      const root = document.getElementById('game');
      const shell = el(`<div></div>`);
      root.appendChild(shell);
      showDungeon({ root });
    }));
    choicesEl.appendChild(b);
  }

  // Secret edge (hidden option) — show as ??? when available
  if (R.secretEdge && R.secretEdge.test(getFloor())){
    const b = document.createElement('button');
    b.textContent = R.secretEdge.label;
    b.addEventListener('click', ()=>{
      const F2 = getFloor();
      const ev = resolveSecret(R.secretEdge.to, F2);
      setFloor(F2);
      eventBox.innerHTML = `
        <div class="menu-panel" style="margin-top:8px">
          <div style="font-weight:800; margin-bottom:6px;">${ev.title}</div>
          <div style="opacity:.85">${ev.text}</div>
        </div>
      `;
    });
    choicesEl.appendChild(b);
  }
}

/** Scripted rival scene (Room 5): Ayu vs Momo with stage-based tease */
function renderAyuVsMomoRival(container){
  const F = getFloor();

  // Try to read Momo's persisted stage from session storage snapshots; fallback to 0 (Skinny)
  let stage = 0;
  try{
    const p = JSON.parse(sessionStorage.getItem('party')||'null');
    const key = p?.slots?.[0];
    const states = p?.states || {};
    const found = states[key] || states['active'] || states[0];
    if (found && Number.isFinite(found.stage)) stage = Math.max(0, Math.min(4, found.stage|0));
  }catch(e){}

  const base = [
    {who:'Narrator', line:'The neon hallway buzzes like a trapped fly. Syrup puddles spider across the tiles; the air tastes like burnt candy and fryer oil. A ribboned silhouette peeks from the lockers.'},
    {who:'Ayu', line:'Eeeep—! O-oh… M-Momo? D-did you make it all scary on purpose?'},
    {who:'Momo', line:'Why would I waste time on you? You’re already squeaking like a chew toy.'},
  ];

  const beatsByStage = {
    0: [
      {who:'Ayu', line:'Hehe… s-so loud. Maybe don’t stomp around? The echoes are mean…'},
      {who:'Momo', line:'Then stop shaking like a leaf and it won’t sound so sad in here.'},
    ],
    1: [
      {who:'Ayu', line:'Um… is this new? It’s kinda… squishy—'},
      {who:'Momo', line:'Hands off! It’s just the fabric.'},
      {who:'Ayu', line:'It jiggled.'},
      {who:'Momo', line:'No it didn’t!'},
    ],
    2: [
      {who:'Ayu', line:'O-oh wow… every poke goes blorp now. That’s c-cute~'},
      {who:'Momo', line:'Cut it out! It’s air—like, echoes. Not me.'},
      {who:'Ayu', line:'Echoes don’t wobble.'},
    ],
    3: [
      {who:'Ayu', line:'S-see? It moves before you do… You’re gonna wobble right into me.'},
      {who:'Momo', line:'Try that again and I’ll plant you in a locker.'},
      {who:'Ayu', line:'Locker won’t close if you try to help~'},
    ],
    4: [
      {who:'Ayu', line:'E-eep—s-so much… If I push harder, do you… mm… roll?'},
      {who:'Momo', line:'Touch me again and you won’t be able to run when I catch you.'},
      {who:'Ayu', line:'You think you can catch me like this?'},
    ]
  };

  const tail = [
    {who:'Narrator', line:'Ayu squares her shoulders, ribbons trembling, voice sugar-sweet and shaky.'},
    {who:'Ayu', line:'O-okay then… i-if you’re sooo tough, prove it!'},
    {who:'Momo', line:'Gladly.'},
  ];

  const script = [...base, ...beatsByStage[stage], ...tail];

  container.innerHTML = `
    <div class="tile" style="border:1px solid #2a2a3d; border-radius:12px; padding:14px; background:#101019;">
      <div style="font-weight:800; margin-bottom:6px;">Room 5: Rival Confrontation</div>
      <div id="storyBox" style="text-align:left">
        <div id="speaker" style="opacity:.85; font-weight:700; margin-bottom:6px;"></div>
        <div id="line" style="min-height:84px; line-height:1.6"></div>
      </div>
      <div class="menu" id="storyBtns" style="margin-top:12px; display:flex; gap:10px; justify-content:flex-end;">
        <button id="nextBtn" class="primary">Next</button>
      </div>
    </div>
  `;

  const speaker = container.querySelector('#speaker');
  const line = container.querySelector('#line');
  const nextBtn = container.querySelector('#nextBtn');
  let idx=0;
  function renderLine(){
    const { who, line: txt } = script[idx];
    speaker.textContent = who;
    line.textContent = txt;
  }
  function next(){
    idx+=1;
    if (idx>=script.length){
      // Start the encounter (placeholder: uses basic first encounter)
      startRivalCombat(()=>{
        // on win, advance step and return to dungeon
        const F2 = getFloor(); F2.clears += 1; F2.step = Math.min(10, (F2.step|0)+1); setFloor(F2);
        document.body.classList.add('menu-mode');
        document.body.innerHTML = `<div id="game"></div>`;
        const root = document.getElementById('game');
        const shell = el(`<div></div>`);
        root.appendChild(shell);
        showDungeon({ root });
      });
      return;
    }
    renderLine();
  }
  nextBtn.addEventListener('click', next);
  renderLine();
}

// Boots the ATB layout then starts a single rival encounter (uses existing pipeline)
function startSkeletonCombat(onEnd){
  bootCombatPrototype();
  queueMicrotask(()=>{
    startFirstEncounter({
      onEnd: ({ winner, loser })=>{
        try{ onEnd && onEnd({ winner, loser }); }catch(e){}
      }
    });
  });
}

// Temporary: rival combat uses the same entry point as skeleton until custom foe wiring is added
function startRivalCombat(onEnd){
  // Boot the combat shell, then start a custom Ayu encounter
  bootCombatPrototype();
  queueMicrotask(()=>{
    // Determine active MC / player actor
    let id = null;
    try{
      const partyRaw = sessionStorage.getItem('party');
      const p = partyRaw ? JSON.parse(partyRaw) : null;
      if (p && Array.isArray(p.slots) && typeof p.activeIndex === 'number') {
        id = p.slots[p.activeIndex] || null;
      }
    }catch(e){ id = null; }
    const mc = id || sessionStorage.getItem('mc') || 'momo';
    const FACTORY = {
      momo: createMomo,
      yuzu: createYuzu,
      rika: createRika,
      mikuru: createMikuru,
      ayu: createAyu
    };
    const make = FACTORY[mc] || createMomo;
    const player = make();
    // Create Ayu as the foe
    const ayu = createAyu();
    ayu.isPlayer = false;
    ayu.tactic = 'DEFENSIVE';
    // Start combat
    startCombat({ actorA: player, actorB: ayu, ui: UI, onEnd });
  });
}