// js/scenes/mainmenu.js
import { startNewRun } from './overworld.js';

const root = document.getElementById('game');

function clear(){ root.innerHTML = ''; }

function button(label, opts={}){
  const b=document.createElement('button');
  b.textContent=label;
  if (opts.primary) b.classList.add('primary');
  if (opts.disabled){ b.disabled=true; }
  if (opts.onClick) b.addEventListener('click', opts.onClick);
  return b;
}

function showTitle(){
  clear();
  const w=document.createElement('div');
  w.className='menu-wrap';
  w.innerHTML=`
    <h1 class="menu-title">NEON STUFFERS</h1>
    <div class="menu-sub">Roguelike Prototype</div>
    <div class="menu-panel"><div class="menu" id="menu"></div></div>
    <div class="hint">Alpha UI • Keyboard also works: ↑/↓ to focus, Enter to select.</div>
  `;
  root.appendChild(w);

  const menu=w.querySelector('#menu');
  const start=button('Start Game', { primary:true, onClick: showStartMenu });
  menu.appendChild(start);
  const dev = button('Dev: Jump to Combat Prototype', { onClick: devJump });
  menu.appendChild(dev);

  navify(menu);
}

function showStartMenu(){
  clear();
  const w=document.createElement('div');
  w.className='menu-wrap';
  w.innerHTML=`
    <h1 class="menu-title">Start Game</h1>
    <div class="menu-panel"><div class="menu" id="menu"></div></div>
    <div class="back"><button id="backBtn">← Back</button></div>
  `;
  root.appendChild(w);
  const menu=w.querySelector('#menu');
  const back=w.querySelector('#backBtn');
  back.addEventListener('click', showTitle);

  const newBtn=button('New Game', { primary:true, onClick: ()=> startNewRun({ root }) });
  const loadBtn=button('Load Game', { disabled:true });
  const optsBtn=button('Options', { disabled:true });
  menu.appendChild(newBtn);
  menu.appendChild(loadBtn);
  menu.appendChild(optsBtn);
  navify(menu);
}

function navify(menuEl){
  const buttons = Array.from(menuEl.querySelectorAll('button:not([disabled])'));
  if (!buttons.length) return;
  let i = 0;
  buttons[i].focus();
  menuEl.addEventListener('keydown', (e)=>{
    if (e.key==='ArrowDown'){ i=(i+1)%buttons.length; buttons[i].focus(); }
    if (e.key==='ArrowUp'){ i=(i-1+buttons.length)%buttons.length; buttons[i].focus(); }
    if (e.key==='Enter'){ buttons[i].click(); }
  });
}

async function devJump(){
  const { bootCombatPrototype } = await import('./overworld.js');
  bootCombatPrototype();
}

showTitle();
