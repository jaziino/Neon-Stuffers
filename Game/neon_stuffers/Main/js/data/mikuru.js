import { Actor } from '../core/actor.js';
function cap150(x){ return Math.min(150, x); }
function isLeaky(a){ return a.humiliation >= 100 && a.humiliation < 150; }
function push(foe, stages){ if(!foe.gainWeight) return 0; return foe.gainWeight(stages>0?stages:0); }

export function createMikuru(){
  var moves = [
    { id:'gluttonous_chant', category:'Debuffer', nameNormal:'Gluttonous Chant', nameLeaky:'Self-Gluttonous Chant', tags:['status'], costAP:2, cooldownMs: 4000,
      perform: function(ctx){ var u=ctx.user, f=ctx.foe; f.debuffs=f.debuffs||{}; f.debuffs.gluttony=Math.min(3,(f.debuffs.gluttony||0)+1); if(isLeaky(u)){ u.debuffs=u.debuffs||{}; u.debuffs.gluttony=Math.min(3,(u.debuffs.gluttony||0)+1);} return { text: u.name + ' chants gluttony.' }; }
    },
    { id:'belly_doom', category:'Debuffer', nameNormal:'Belly Doom', nameLeaky:'Cursed Bloat', tags:['status'], costAP:2, cooldownMs: 4000,
      perform: function(ctx){ var u=ctx.user, f=ctx.foe; f.debuffs=f.debuffs||{}; f.debuffs.bloat=Math.min(3,(f.debuffs.bloat||0)+1); if(isLeaky(u) && u.addWP) u.addWP(5); return { text: u.name + ' hexes a swelling bloat.' }; }
    },
    { id:'overflow_ritual', category:'Defensive', nameNormal:'Overflow Ritual', nameLeaky:'Chaotic Overflow', tags:['status'], costAP:2, cooldownMs: 2000,
      perform: function(ctx){ var u=ctx.user, f=ctx.foe; f.debuffs=f.debuffs||{}; f.debuffs.bellyspill=Math.min(3,(f.debuffs.bellyspill||0)+1); if(isLeaky(u)){ u.debuffs=u.debuffs||{}; u.debuffs.bellyspill=Math.min(3,(u.debuffs.bellyspill||0)+1);} return { text: u.name + ' performs an overflow ritual.' }; }
    },
    { id:'binding_weight', category:'Defensive', nameNormal:'Binding Weight', nameLeaky:'Miscast Weight', tags:['status','slow'], costAP:2, cooldownMs: 2000,
      perform: function(ctx){ var u=ctx.user, f=ctx.foe; f.debuffs=f.debuffs||{}; f.debuffs.waddle=Math.min(3,(f.debuffs.waddle||0)+1); if(isLeaky(u)){ u.debuffs=u.debuffs||{}; u.debuffs.waddle=Math.min(3,(u.debuffs.waddle||0)+1);} return { text: u.name + ' binds ' + f.name + ' with weight.' }; }
    },
    { id:'shameful_transfer', category:'Slimming', nameNormal:'Shameful Transfer', nameLeaky:'Backlash Transfer', tags:['transfer'], costAP:1, cooldownMs: 4000,
      perform: function(ctx){ var u=ctx.user, f=ctx.foe; u.debuffs=u.debuffs||{}; f.debuffs=f.debuffs||{}; var keys=[]; for(var k in u.debuffs){ if(u.debuffs[k]>0) keys.push(k); } if(keys.length){ var ki=keys[Math.floor(Math.random()*keys.length)]; var amt=Math.min(1,u.debuffs[ki]); u.debuffs[ki]-=amt; f.debuffs[ki]=(f.debuffs[ki]||0)+amt; } if(isLeaky(u)) u.humiliation=cap150(u.humiliation+4); return { text: u.name + ' transfers a burden.' }; }
    },
    { id:'gut_breaker', category:'Slimming', nameNormal:'Gut Breaker', nameLeaky:'Botched Breaker', tags:['slim','status'], costAP:2, cooldownMs: 4000,
      perform: function(ctx){ var u=ctx.user, f=ctx.foe; if(u.addWP) u.addWP(-8); f.debuffs=f.debuffs||{}; f.debuffs.wobble=Math.min(3,(f.debuffs.wobble||0)+1); if(isLeaky(u)){ u.debuffs=u.debuffs||{}; u.debuffs.wobble=Math.min(3,(u.debuffs.wobble||0)+1);} return { text: u.name + ' breaks the gut-hex.' }; }
    },
    { id:'belly_plague', category:'Specials', nameNormal:'Belly Plague', nameLeaky:'Bursting Plague', tags:['spread'], costAP:3, cooldownMs: 6000,
      perform: function(ctx){ var u=ctx.user, f=ctx.foe; f.debuffs=f.debuffs||{}; var keys=[]; for(var k in f.debuffs){ if(f.debuffs[k]>0) keys.push(k); } if(keys.length){ var kk=keys[Math.floor(Math.random()*keys.length)]; f.debuffs[kk]=Math.min(3,(f.debuffs[kk]||0)+1); } if(isLeaky(u)){ u.debuffs=u.debuffs||{}; var kk2=keys.length?keys[0]:'gluttony'; u.debuffs[kk2]=Math.min(3,(u.debuffs[kk2]||0)+1);} return { text: u.name + ' spreads a belly plague.' }; }
    },
    { id:'jiggle_gospel', category:'Specials', nameNormal:'Jiggle Gospel', nameLeaky:'Chaotic Gospel', tags:['aura'], costAP:3, cooldownMs: 6000,
      perform: function(ctx){ var u=ctx.user, f=ctx.foe; f.debuffs=f.debuffs||{}; f.debuffs.gospelAura=(f.debuffs.gospelAura||0)+1; if(isLeaky(u)){ u.debuffs=u.debuffs||{}; u.debuffs.gospelAura=(u.debuffs.gospelAura||0)+1; } return { text: u.name + ' sings a jiggle gospel.' }; }
    }
  ];
  var a = new Actor({ name:'Mikuru', isPlayer:true, tactic:'ALL_OUT', moves:moves });
  a.classLabel = 'Debuffer';
  return a;
}
