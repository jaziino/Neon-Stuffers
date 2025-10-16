import { showPrologueFor } from './story.js';
import { createInitialParty } from './party.js';

const CAST = [
  { id:'momo',   name:'Momo',   role:'Bruiser / Control', unlocked:true,  blurb:'Bratty belch brawler; stuns, guards, counters.' },
  { id:'yuzu',   name:'Yuzu',   role:'Burst Attacker',    unlocked:true,  blurb:'Foamy bursts, big finishers.' },
  { id:'rika',   name:'Rika',   role:'Goth Support',      unlocked:true,  blurb:'Cursed boons, speed auras.' },
  { id:'mikuru', name:'Mikuru', role:'Debuffer',          unlocked:true,  blurb:'Status spreader, control.' },
  { id:'ayu',    name:'Ayu',    role:'Tank / Taunt',      unlocked:true,  blurb:'Walls, taunts, retaliation.' },
];

function el(html){ const t=document.createElement('template'); t.innerHTML=html.trim(); return t.content.firstElementChild; }

export function showMainCharacterSelect({ root }){
  root.innerHTML = '';
  document.body.classList.add('menu-mode');

  const wrap = el(`
    <div class="menu-wrap" style="max-width:1000px">
      <h1 class="menu-title">Select Main Character</h1>
      <div class="menu-panel">
        <div id="cards" style="display:grid; grid-template-columns: repeat(auto-fit,minmax(200px,1fr)); gap:14px;"></div>
        <div style="margin-top:12px; text-align:right;">
          <button id="backBtn">← Back</button>
        </div>
      </div>
    </div>
  `);
  root.appendChild(wrap);

  const cards = wrap.querySelector('#cards');
  const backBtn = wrap.querySelector('#backBtn');
  backBtn.addEventListener('click', ()=> history.back());

  for (const c of CAST){
    const card = el(`
      <div class="card" style="position:relative; border:1px solid #2a2a3d; border-radius:12px; padding:14px; background:#101019;">
        <div class="avatar" style="width:100%; aspect-ratio:16/9; border-radius:8px; background:#1a1a28; display:flex; align-items:center; justify-content:center; font-size:2rem; letter-spacing:.05em;">
          ${c.name[0]}
        </div>
        <div class="name" style="font-weight:700; margin-top:8px; font-size:1.1rem;">${c.name}</div>
        <div class="role" style="opacity:.8">${c.role}</div>
        <div class="blurb" style="opacity:.75; margin-top:6px; min-height:40px;">${c.blurb}</div>
        <button class="choose" style="margin-top:8px;">Choose</button>
      </div>
    `);
    cards.appendChild(card);
    const btn = card.querySelector('.choose');
    btn.addEventListener('click', async ()=>{
      createInitialParty(c.id);
      sessionStorage.setItem('mc', c.id);
      await showPrologueFor({ root, id: c.id });
    });
  }
}
