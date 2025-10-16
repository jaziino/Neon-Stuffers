// js/scenes/party.js
/**
 * Party skeleton (3 slots). For now:
 * - Slot 1 is the Main Character (required).
 * - Slots 2-3 are empty until future selection flow.
 * State is stored in sessionStorage under 'party'.
 */

export const EMPTY = null;

export function loadParty(){
  try{
    const raw = sessionStorage.getItem('party');
    if (!raw) return null;
    const obj = JSON.parse(raw);
    if (!Array.isArray(obj.slots) || obj.slots.length !== 3) return null;
    return obj;
  }catch(e){ return null; }
}

export function saveParty(party){
  sessionStorage.setItem('party', JSON.stringify(party));
}

export function createInitialParty(mainId){
  const party = {
    slots: [ mainId, EMPTY, EMPTY ], // 3-person skeleton
    activeIndex: 0,                  // who is currently fielded in combat (future)
  };
  saveParty(party);
  return party;
}

export function setActive(index){
  const p = loadParty();
  if (!p) return null;
  p.activeIndex = Math.max(0, Math.min(2, index|0));
  saveParty(p);
  return p;
}

export function labelFor(id){
  return ({
    momo: 'Momo',
    yuzu: 'Yuzu',
    rika: 'Rika',
    mikuru: 'Mikuru',
    ayu: 'Ayu'
  })[id] || '—';
}
