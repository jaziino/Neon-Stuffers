// js/scenes/run.js
const DEF = {
  nodes: { entrance: 'ready' },
  mods: { atbMult: 1.0, humilTakenMult: 1.0, startAPBonus: 0, foeStartWP: 0 }
};
export function getRun(){ try{ const r=JSON.parse(sessionStorage.getItem('run')); return r?r:structuredClone(DEF);}catch(e){return structuredClone(DEF);} }
export function saveRun(run){ sessionStorage.setItem('run', JSON.stringify(run)); }
export function resetRun(){ saveRun(structuredClone(DEF)); }
export function ensureRun(){ const r=getRun(); if(!r.nodes) r.nodes=structuredClone(DEF.nodes); if(!r.mods) r.mods=structuredClone(DEF.mods); saveRun(r); return r; }
