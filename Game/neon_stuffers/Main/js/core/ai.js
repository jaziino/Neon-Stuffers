// js/core/ai.js
export function pickMove(actor, foe, tactic){
  // Only consider moves that are off cooldown and meet stage reqs
  const moves = actor.moves.filter(m => {
    if (m.reqMinStage && actor.stage < m.reqMinStage) return false;
    if ((actor.cooldowns[m.id]||0) > 0) return false;
    return true;
  });
  if (!moves.length) return null;

  const score = (m)=>{
    const tag = (t)=> (m.tags||[]).includes(t);
    const t = tactic;
    let s=0;
    if(tag('aggro')) s+=t.aggro;
    if(tag('defend')) s+=t.defend;
    if(tag('protect')) s+=t.protect;
    if(tag('show')) s+=t.show;
    if(tag('conserve')) s+=t.conserve;
    return s + Math.random()*0.25;
  };
  return moves.sort((a,b)=>score(b)-score(a))[0];
}


// Adaptive tactic selection based on current state
export function decideTactic(actor, foe){
  // Helper thresholds
  const leaky = actor.humiliation >= 100 && actor.humiliation < 150;
  const actorHighStage = (actor.stage|0) >= 4;
  const foeVulnerable = (foe.overexposed|0) > 0;
  const actorStunned = (actor.debuffs && (actor.debuffs.stunMs|0) > 0);
  const foeNearStageUp = (foe.wp|0) >= Math.max(0, foe.currentThreshold ? (foe.currentThreshold()-5) : 0);

  // Priorities (top to bottom)
  if (actorStunned) return 'DEFENSIVE';
  if (actorHighStage) return 'CONSERVE';
  if (leaky) return 'DEFENSIVE';
  if (foeVulnerable) return 'ALL_OUT';
  if (foeNearStageUp) return 'SHOW_OFF';

  // Default: keep current
  return actor.tactic || 'DEFENSIVE';
}
