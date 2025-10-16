// js/scenes/tutorial.js — patched tutorial flow v2
import { startCombat } from '../core/engine.js';
import { UI } from '../core/ui.js';
import { createMomo } from '../data/momo.js';
import { createBasicRival } from '../data/rival_basic.js';
import { bootCombatPrototype } from './overworld.js';
import { showDungeon } from './dungeon.js';

function el(html){ const t=document.createElement('template'); t.innerHTML=html.trim(); return t.content.firstElementChild; }

function showTip(title, body, btnLabel='Continue'){
  return new Promise((resolve)=>{
    const old = document.getElementById('tipOverlay');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    const wrap = el(`
      <div id="tipOverlay" style="position:fixed; inset:0; z-index:50; display:flex; align-items:center; justify-content:center; background:rgba(0,0,0,.7)">
        <div class="card" style="max-width:780px; width:clamp(320px, 70vw, 780px); background:#121219; color:#f4f4f7; border:1px solid #38384d; border-radius:16px; box-shadow:0 10px 40px rgba(0,0,0,.5)">
          <div style="padding:18px 20px; border-bottom:1px solid #242436; font-weight:700; letter-spacing:.03em; color:#ff66cc">${title}</div>
          <div class="body" style="padding:18px 20px; line-height:1.5">${body}</div>
          <div style="padding:14px 20px; display:flex; justify-content:flex-end; gap:10px; border-top:1px solid #242436">
            <button id="tipBtn" class="primary" style="padding:10px 16px; border-radius:10px; background:#1a1a26; color:#f4f4f7; border:1px solid #38384d; cursor:pointer">${btnLabel}</button>
          </div>
        </div>
      </div>
    `);
    document.body.appendChild(wrap);
    wrap.querySelector('#tipBtn').onclick = ()=>{ wrap.remove(); resolve(); };
  });
}

function showPostTutorialStory({ root, rivalName='The rival' }){
  const SCRIPT = [
    { who:'Scene', line:`${rivalName} wobbles—then collapses, completely <strong>immobilized</strong>.` },
    { who:'Momo',  line:`“Uh… hello? Are you okay? …Did I—did <em>I</em> do that?”` }
  ];
  try{
    root.innerHTML = '';
    document.body.classList.add('menu-mode');
    const wrap = el(`
      <div class="menu-wrap" style="max-width:900px">
        <h1 class="menu-title">Aftermath</h1>
        <div class="menu-panel">
          <div id="storyBox" style="text-align:left">
            <div id="speaker" style="opacity:.85; font-weight:700; margin-bottom:6px;"></div>
            <div id="line" style="min-height:84px; line-height:1.6"></div>
            <div id="placeholderHook" style="margin-top:10px"></div>
          </div>
          <div class="menu" id="storyBtns" style="margin-top:12px; display:flex; gap:10px; justify-content:flex-end;">
            <button id="skipBtn">Skip ▶</button>
            <button id="nextBtn" class="primary">Next</button>
          </div>
        </div>
      </div>
    `);
    root.appendChild(wrap);
    const speaker = wrap.querySelector('#speaker');
    const line    = wrap.querySelector('#line');
    const nextBtn = wrap.querySelector('#nextBtn');
    const skipBtn = wrap.querySelector('#skipBtn');
    let idx=0;
    function render(){ const it = SCRIPT[idx]||{}; speaker.textContent=it.who||''; line.innerHTML=it.line||''; }
    function done(){
      nextBtn.disabled=true; skipBtn.disabled=true;
      try{ cleanupTutorialHooks(); }catch(e){}
      try{ showDungeon({ root }); }catch(e){ window.location.reload(); }
    }
    nextBtn.addEventListener('click', ()=>{ idx++; if (idx>=SCRIPT.length) return done(); render(); });
    skipBtn.addEventListener('click', done);
    render();
  }catch(e){ console.error('showPostTutorialStory error', e); }
}

function cleanupTutorialHooks(){
  try{ clearInterval(window.__tutorialPulseInterval); delete window.__tutorialPulseInterval; }catch(e){}
  try{ const st=document.getElementById('tutorialPulseStyle'); if(st) st.remove(); }catch(e){}

  try{
    if (window.__tutorialVictoryPoll){
      clearInterval(window.__tutorialVictoryPoll);
      delete window.__tutorialVictoryPoll;
    }
  }catch(e){}
  try{
    if (window.__ui && window.__tutorialPrevAttempt){
      window.__ui._attemptPlayerMove = window.__tutorialPrevAttempt;
      delete window.__tutorialPrevAttempt;
    }
  }catch(e){}
  try{ delete window.__gotoDungeon; }catch(e){}
}

function openDrawerToDefensive(player){
  try{
    const drawer = document.getElementById('drawer');
    if (drawer && drawer.classList.contains('hidden')) drawer.classList.remove('hidden');
    player._drawerCat = 'Defensive';
    UI.renderDrawer(player);
  }catch(e){}
}

export async function showTutorial({ root }){
  // 0) Swap to combat layout
  await bootCombatPrototype();

  // 1) Set up actors
  const player = createMomo();
  const rival  = createBasicRival();

  
  
  // Tutorial: override Victory Continue → story scene (rebuild root)
  window.__gotoDungeon = function(){
    try{ const v = document.getElementById('victory'); v && v.parentNode && v.parentNode.removeChild(v);}catch(e){}
    document.body.classList.add('menu-mode');
    document.body.innerHTML = `<div id="game"></div>`;
    const newRoot = document.getElementById('game');
    try{ cleanupTutorialHooks(); }catch(e){}
    const foeName = (rival && rival.name) || 'The rival';
    showPostTutorialStory({ root: newRoot, rivalName: foeName });
  };
// Tutorial: Rival starts one point from immobile and is hard-stunned until you counter
  try {
    const need = rival.currentThreshold ? rival.currentThreshold() : 60;
    rival.stage = 4; // Barely mobile
    rival.wp = Math.max(0, need - 1);
  } catch(e){}
  rival.atb = 0;
  rival.debuffs = Object.assign({}, rival.debuffs, { stunMs: 1e9 });
// Ensure Gas Counter is the first Defensive move (so Space selects it)
  try{
    const idxGC = player.moves.findIndex(m => m && m.id === 'gas_counter');
    const idxBG = player.moves.findIndex(m => m && m.id === 'burp_guard');
    if (idxGC >= 0){
      const m = player.moves.splice(idxGC,1)[0];
      // insert before the first Defensive move or before Burp Guard if present
      let ins = idxBG >= 0 ? idxBG : player.moves.findIndex(mm => mm && mm.category==='Defensive');
      if (ins < 0) ins = 0;
      player.moves.splice(ins, 0, m);
    }
  }catch(e){}

  // Rival: one point from immobile and cannot act until the counter is used
  rival.stage = 4; // Barely Mobile
  try {
    const need = rival.currentThreshold ? rival.currentThreshold() : 60;
    rival.wp = Math.max(0, need - 1); // one WP from stage 5
  } catch(e){ rival.wp = 59; }
  rival.atb = 0;
  rival.debuffs = Object.assign({}, rival.debuffs, { stunMs: 1e9 }); // hard-freeze until we release it

  // Render initial panes
  UI.renderActorPanel(UI.partyEl, player, 'Player');
  UI.renderActorPanel(UI.enemyEl, rival, 'Enemy');

  // 2) Controls box (explicit SPACE hint)
  await showTip('Controls', `
    <p>Open your <strong>Tactics</strong> drawer from your panel.</p>
    <p><kbd>Q</kbd>/<kbd>E</kbd> swap categories • <kbd>A</kbd>/<kbd>D</kbd> (or <kbd>←</kbd>/<kbd>→</kbd>) move selection • <strong><kbd>Space</kbd></strong> (or <kbd>Enter</kbd>) uses the highlighted move.</p>
  `, 'Got it');

  // 3) Stomach rumble + slight bloat
  player.addWP(Math.round(player.currentThreshold() * 0.40)); // "bloats a bit"
  UI.renderActorPanel(UI.partyEl, player, 'Player');
  await showTip('Glrrrk…', `
    <p>Her stomach <em>rumbles</em>—a greasy sweetness hangs in the halls. A tight swell presses against her hoodie.</p>
    <p><strong>Momo</strong> gains some weight pressure (WP). Fill WP to push into heavier stages.</p>
  `);

  // 4) Meet someone (barely mobile) + ATB explanation
  await showTip('Someone’s there…', `
    <p>A shadow wobbles into view—already <em>barely mobile</em> and just one nudge from <strong>immobile</strong>.</p>
    <p>This uses a basic rival for the tutorial.</p>
  `);
  await showTip('ATB (Action Time Bar)', `
    <p>Your ATB bar fills over time. When full, you can act (spend AP for moves). Enemies fill too—but this time the rival is frozen until you counter.</p>
  `, 'Continue');

  // 5) Start combat with a guided step to use Gas Counter
  let guided = true;
  
startCombat({
  actorA: player,
  actorB: rival,
  ui: UI,
  onEnd: ({ winner, loser }) => {
    const foeName = (loser && loser.name) || (rival && rival.name) || 'The rival';
    try{ cleanupTutorialHooks(); }catch(e){}
    document.body.classList.add('menu-mode');
    document.body.innerHTML = `<div id="game"></div>`;
    const newRoot = document.getElementById('game');
    showPostTutorialStory({ root: newRoot, rivalName: foeName });
  }
}, 60);


  // 5a) Highlight Gas Counter (no input lock); rival stays stunned until you use it
  setTimeout(()=>{
    try{
      const orig = (window.__ui && window.__ui._attemptPlayerMove) ? window.__ui._attemptPlayerMove : null;
      if (!orig) return;
      openDrawerToDefensive(player);
      // Gentle overlay nudge
      showTip('Try Gas Counter', `
        <p>Open the <strong>Defensive</strong> category and select <strong>Gas Counter</strong>.</p>
        <p>Press <strong><kbd>Space</kbd></strong> to use it.</p>
        <p>The rival won’t move until you do.</p>
      `, 'Okay');


      // Add a green pulse highlight on Gas Counter (tutorial only)
      try{
        if (!document.getElementById('tutorialPulseStyle')){
          const style = document.createElement('style');
          style.id = 'tutorialPulseStyle';
          style.textContent = `
            @keyframes pulseGreen { 0%{ box-shadow:0 0 0 0 rgba(51,255,136,.55) } 70%{ box-shadow:0 0 0 8px rgba(51,255,136,0) } 100%{ box-shadow:0 0 0 0 rgba(51,255,136,0) } }
            .pulse-tutorial { outline:2px solid #33ff88 !important; border-color:#33ff88 !important; animation:pulseGreen 1.2s ease-in-out infinite; border-radius:12px; }
          `;
          document.head.appendChild(style);
        }
        clearInterval(window.__tutorialPulseInterval);
        window.__tutorialPulseInterval = setInterval(()=>{
          try{
            // attempt several selectors; UI may re-render
            const el = document.querySelector('[data-move="gas_counter"], [data-id="gas_counter"], button[data-id="gas_counter"], .move[data-id="gas_counter"], .move');
            if (el){
              el.classList.add('pulse-tutorial');
            }
          }catch(e){}
        }, 300);
      }catch(e){}
      

window.__ui._attemptPlayerMove = (id)=>{
  // Do NOT block any move. We only listen for Gas Counter to release the rival and stop highlight.
  const ret = orig(id);
  try{
    if (typeof guided !== 'undefined' && guided && id === 'gas_counter'){
      guided = false;
      try{ if (rival.debuffs) delete rival.debuffs.stunMs; }catch(e){}
      setTimeout(()=>{ try{ rival.atb = 100; }catch(e){} }, 150);
      try{
        // stop pulse
        clearInterval(window.__tutorialPulseInterval);
        const el = document.querySelector('[data-move="gas_counter"], .move[data-id="gas_counter"], button[data-id="gas_counter"], .move');
        if (el) el.classList.remove('pulse-tutorial');
        const st = document.getElementById('tutorialPulseStyle');
        if (st) st.remove();
      }catch(e){}
    }
  }catch(e){}
  return ret;
};


    }catch(e){}
  }, 60);
}
