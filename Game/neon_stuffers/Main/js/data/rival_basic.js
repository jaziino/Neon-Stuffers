// js/data/rival_basic.js
import { Actor } from '../core/actor.js';

// Helper: push fractional WP based on foe's current threshold
function pushFracWP(foe, frac){
  if (foe.stage >= 5) return 0;
  const amt = Math.max(0, frac) * foe.currentThreshold();
  return foe.addWP(amt);
}

export function createBasicRival(){
  const moves=[
    { id:'dripfeed', name:'Drip-Feed', tags:['aggro'], cooldownMs:2500,
      perform:({user,foe})=>{
        const p=pushFracWP(foe, 0.40); // steady feed, ~2-3 casts to stage up early
        return {text:`<strong>${user.name}</strong> sets up a steady feed. ${foe.name} nears <em>${foe.stageName()}</em>.`, pushedStages:p};
      } },
    { id:'mock', name:'Mock Display', tags:['show'], cooldownMs:3000,
      perform:({user,foe})=>{ foe.humiliation=Math.min(150,foe.humiliation+12); return {text:`<strong>${user.name}</strong> taunts shamelessly.`}; } },
    { id:'vent', name:'Belch Vent', tags:['defend'], cooldownMs:3500,
      perform:({user,foe})=>{ user.slimOne(); return {text:`<strong>${user.name}</strong> vents to steady.`}; } },
    { id:'sitpress', name:'Sit-Press', tags:['aggro','protect'], reqMinStage:2, cooldownMs:8000,
      perform:({user,foe})=>{
        const p=pushFracWP(foe, 0.90); // heavy, almost a full threshold
        return {text:`<strong>${user.name}</strong> pins with heavy pressure. ${foe.name} strains toward <em>${foe.stageName()}</em>.`, pushedStages:p};
      } },
  ];
  return new Actor({name:'Rival', isPlayer:false, tactic:'DEFENSIVE', moves});
}
