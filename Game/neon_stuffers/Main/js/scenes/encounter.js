import { startCombat } from '../core/engine.js';
import { UI } from '../core/ui.js';
import { createMomo } from '../data/momo.js';
import { createYuzu } from '../data/yuzu.js';
import { createRika } from '../data/rika.js';
import { createMikuru } from '../data/mikuru.js';
import { createAyu } from '../data/ayu.js';
import { createBasicRival } from '../data/rival_basic.js';
import { ensureRun } from './run.js';

const FACTORY = {
  momo: createMomo,
  yuzu: createYuzu,
  rika: createRika,
  mikuru: createMikuru,
  ayu: createAyu
};

export function makeActorById(id){
  const make = FACTORY[id] || createMomo;
  return make();
}
// expose globally so core engine/UI can request actors by id
window.__makeActorById = makeActorById;


export function startFirstEncounter({ onEnd }){
  window.__restartEncounter = () => startFirstEncounter({ onEnd });
  ensureRun();
  const partyRaw = sessionStorage.getItem('party');
  let id = null;
  try{
    const p = partyRaw ? JSON.parse(partyRaw) : null;
    if (p && Array.isArray(p.slots) && typeof p.activeIndex==='number') id = p.slots[p.activeIndex] || null;
  }catch(e){ id = null; }
  const mc = id || sessionStorage.getItem('mc') || 'momo';
  const make = FACTORY[mc] || createMomo;
  const player = make();
  const rival = createBasicRival();
  player.tactic = 'ALL_OUT';
  startCombat({ actorA: player, actorB: rival, ui: UI, onEnd });
}
