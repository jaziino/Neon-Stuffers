// js/scenes/overworld.js
import { showMainCharacterSelect } from './charselect.js';
import { showDungeon } from './dungeon.js';
import { resetRun } from './run.js';

/** Entry point from Start Game -> New Game */
export function startNewRun({ root }){
  // Always start with a fresh run state
  resetRun();
  showMainCharacterSelect({ root });
}

// Public helper: swap DOM to combat layout (shared by dungeon/encounter)
export async function bootCombatPrototype(){
  document.body.classList.remove('menu-mode');
  document.body.innerHTML = `
    <div id="app">
      <header>
        <h1>NEON STUFFERS <span class="sub">ATB Prototype</span></h1>
        <div class="controls">
          <button id="pauseBtn">⏸ Pause</button>
          <button id="speedBtn">⏩ 2x</button>
          <select id="tacticSelect">
            <option value="ALL_OUT">All-Out Offensive</option>
            <option value="DEFENSIVE">Play Defensive</option>
            <option value="PROTECT">Protect</option>
            <option value="SHOW_OFF">Show Off</option>
            <option value="CONSERVE">Conserve</option>
          </select>
        </div>
      </header>

      <main class="grid">
        <section id="party" class="clickable" title="Click to toggle move drawer"></section>
        <section id="enemy"></section>
      <section id="bench" class="bench"></section>
      </main>

      <section id="drawer" class="drawer hidden"></section>
      <section id="log" class="log"></section>
      <footer>
        <p class="hint">Humiliation 0–99%: normal. 100–149%: Leaky State (some moves morph). 150%: Climax (Overexposed x4 actions), then reset to 25%.</p>
      </footer>
    </div>
    <link rel="stylesheet" href="css/style.css">
  `;
  // Caller (dungeon/encounter) imports game.js to start combat after this swap.
}

/** Hook for prologue -> dungeon flow (called from story.js end) */
export function goToDungeonAfterPrologue({ root }){
  showDungeon({ root });
}
