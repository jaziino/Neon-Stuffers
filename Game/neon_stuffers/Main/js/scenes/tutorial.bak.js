import { startCombat } from '../core/engine.js';
import { UI } from '../core/ui.js';
import { createMomo } from '../data/momo.js';

function el(html){ const t=document.createElement('template'); t.innerHTML=html.trim(); return t.content.firstElementChild; }

// Minimal practice foe
function createPracticeDummy(){
  return {
    id: 'dummy',
    name: 'Practice Dummy',
    stage: 1,
    wp: 0,
    atb: 0,
    maxAP: 2,
    apPoints: 0,
    debuffs: {},
    cooldowns: {},
    tactic: 'BALANCED',
    moves: [
      { id:'wait', name:'Hold Position', category:'DEFENSE', costAP:1, tags:['D'], desc:'Does nothing', use:(self, foe)=>({ log:`${self.name} does nothing.` }) }
    ]
  };
}

// Simple overlay helper
function showTip(title, body, btn='Next'){
  const old = document.getElementById('tutorial');
  if (old && old.parentNode) old.parentNode.removeChild(old);
  const w = el(`<div id="tutorial" class="overlay tutorial">
    <div class="card">
      <h2>${title}</h2>
      <div class="body">${body}</div>
      <div class="actions"><button id="next">${btn}</button></div>
    </div>
  </div>`);
  document.body.appendChild(w);
  return new Promise(res=> w.querySelector('#next').onclick = ()=>{ w.remove(); res(); });
}

export function showTutorial({ root, mainId='momo' }={}){
  root.innerHTML = '';
  const wrap = el(`<div class="screen tutorial-screen"><h2>Awakening</h2><div id="tutorialMount"></div></div>`);
  root.appendChild(wrap);

  const player = createMomo(); // for now, locked to Momo per your plan
  // Tiny buff so the fight ends quickly
  player.maxAP = Math.max(3, player.maxAP|0);
  player.apPoints = player.maxAP;

  const foe = createPracticeDummy();

  // Step 1: Basics
  showTip('Basics', `<p>Open the <strong>Tactics</strong> drawer and try a move.</p>
  <p><kbd>Q/E</kbd> swap categories • <kbd>A/D</kbd> or <kbd>←/→</kbd> move selection • <kbd>Enter/Space</kbd> to use.</p>`)
  .then(()=>{
    // Start combat with a forgiving opponent
    startCombat({
      actorA: player,
      actorB: foe,
      ui: UI,
      onEnd: (result)=>{
        // After practice, show awakening and continue to dungeon
        const who = (player && (player.name||'Momo'));
        const body = (result==='victory')
          ? `<p>${who} feels something unlock—timing, flow, and a sharp glint of instinct.</p>
             <p>Her combat sense awakens.</p>`
          : `<p>${who} staggers—but she learns what not to do. The lesson sticks.</p>`;
        showTip('Awakening', body, 'Continue').then(()=>{
          if (window.showDungeon) window.showDungeon(); else window.location.reload();
        });
      }
    });
  });
}
