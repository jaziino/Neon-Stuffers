import { Actor } from '../core/actor.js';
function cap150(x){ return Math.min(150, x); }
function isLeaky(a){ return a.humiliation >= 100 && a.humiliation < 150; }
function push(foe, stages){ if(!foe.gainWeight) return 0; return foe.gainWeight(stages>0?stages:0); }

export function createRika(){
  var moves = [
    { id:'hex_of_gluttony', category:'Offensive', nameNormal:'Hex of Gluttony', nameLeaky:'Overfed Hex', tags:['mark'], costAP:2, cooldownMs: 2000,
      perform: function(ctx){ var u=ctx.user, f=ctx.foe; f.debuffs=f.debuffs||{}; f.debuffs.markedGlut = Math.min(1,(f.debuffs.markedGlut||0)+1); if(isLeaky(u)) u.humiliation=cap150(u.humiliation+5); return { text: u.name + ' brands ' + f.name + ' with a gluttonous hex.' }; }
    },
    { id:'satiation_curse', category:'Offensive', nameNormal:'Satiation Curse', nameLeaky:'Excessive Curse', tags:['debuff'], costAP:1, cooldownMs: 2000,
      perform: function(ctx){ var u=ctx.user, f=ctx.foe; f.debuffs=f.debuffs||{}; f.debuffs.extraHumilHits = Math.min(2,(f.debuffs.extraHumilHits||0)+2); f.debuffs.extraHumilPct = (f.debuffs.extraHumilPct||0) + 10; if(isLeaky(u)){ u.debuffs=u.debuffs||{}; u.debuffs.selfTickHumil=(u.debuffs.selfTickHumil||0)+2; } return { text: u.name + ' lays a curse of satiation.' }; }
    },
    { id:'dark_feast', category:'Support', nameNormal:'Dark Feast', nameLeaky:'Banquet of Excess', tags:['ap','transfer'], costAP:2, cooldownMs: 4000,
      perform: function(ctx){ var u=ctx.user, ally=ctx.ally||u; ally._nextMoveAPDiscount = (ally._nextMoveAPDiscount||0) + (isLeaky(u)?2:1); if(isLeaky(u)) u.humiliation=cap150(u.humiliation+5); return { text: u.name + ' prepares a dark feast.' }; }
    },
    { id:'bloated_pact', category:'Support', nameNormal:'Bloated Pact', nameLeaky:'Corpse Banquet', tags:['speed'], costAP:2, cooldownMs: 4000,
      perform: function(ctx){ var u=ctx.user, ally=ctx.ally||u; ally.atb = Math.min(100, ally.atb + (isLeaky(u)?60:40)); if(isLeaky(u)){ ally.maxAP=Math.max(1,(ally.maxAP||3)-1); ally.apPoints=Math.min(ally.apPoints, ally.maxAP);} return { text: u.name + ' forges a bloated pact.' }; }
    },
    { id:'famines_touch', category:'Slimming', nameNormal:'Famine Touch', nameLeaky:'Ravenous Purge', tags:['conserve'], costAP:1, cooldownMs: 4000,
      perform: function(ctx){ var u=ctx.user; if(u.addWP) u.addWP(-(isLeaky(u)?12:8)); if(isLeaky(u)) u.humiliation=cap150(u.humiliation+5); return { text: u.name + ' thins the excess.' }; }
    },
    { id:'starvation_omen', category:'Slimming', nameNormal:'Starvation Omen', nameLeaky:'Withering Ritual', tags:['conserve','team'], costAP:2, cooldownMs: 4000,
      perform: function(ctx){ var u=ctx.user; if(u.addWP) u.addWP(-(isLeaky(u)?6:4)); if(isLeaky(u)) u.humiliation=cap150(u.humiliation+2); return { text: u.name + ' calls an omen of famine.' }; }
    },
    { id:'blood_debt', category:'Specials', nameNormal:'Blood Debt', nameLeaky:'Overindulgence Pact', tags:['ap'], costAP:3, cooldownMs: 6000,
      perform: function(ctx){ var u=ctx.user; var gain=isLeaky(u)?2:1; u.apPoints=Math.min(u.maxAP,(u.apPoints||0)+gain); u.maxAP=Math.max(1,(u.maxAP||3)-(isLeaky(u)?2:1)); u.apPoints=Math.min(u.apPoints,u.maxAP); if(isLeaky(u)) u.humiliation=cap150(u.humiliation+10); return { text: u.name + ' seals a blood debt.' }; }
    },
    { id:'moonlit_chant', category:'Specials', nameNormal:'Moonlit Chant', nameLeaky:'Sabbath of Gluttony', tags:['team','speed'], costAP:3, cooldownMs: 6000,
      perform: function(ctx){ var u=ctx.user, ally=ctx.ally||u; ally.atb=Math.min(100, ally.atb + (isLeaky(u)?80:50)); if(isLeaky(u)) u.humiliation=cap150(u.humiliation+10); return { text: u.name + ' intones a moonlit chant.' }; }
    }
  ];
  var a = new Actor({ name:'Rika', isPlayer:true, tactic:'ALL_OUT', moves:moves });
  a.classLabel = 'Support';
  return a;
}
