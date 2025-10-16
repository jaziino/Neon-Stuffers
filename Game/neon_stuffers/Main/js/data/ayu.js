import { Actor } from '../core/actor.js';
function cap150(x){ return Math.min(150, x); }
function isLeaky(a){ return a.humiliation >= 100 && a.humiliation < 150; }
function push(foe, stages){ if(!foe.gainWeight) return 0; return foe.gainWeight(stages>0?stages:0); }

export function createAyu(){
  var moves = [
    { id:'belly_guard', category:'Defensive', nameNormal:'Belly Guard', nameLeaky:'Overexposed Guard', tags:['taunt'], costAP:1, cooldownMs: 2000,
      perform: function(ctx){ var u=ctx.user; u._guardNext=Math.max(u._guardNext||0,1); if(isLeaky(u)) u.humiliation=cap150(u.humiliation+10); return { text: u.name + ' braces with a wide guard.' }; }
    },
    { id:'iron_gut', category:'Defensive', nameNormal:'Iron Gut', nameLeaky:'Bloated Gut', tags:['mitigate'], costAP:2, cooldownMs: 2000,
      perform: function(ctx){ var u=ctx.user; u._reduceNextWP=Math.max(u._reduceNextWP||0,0.5); if(isLeaky(u) && u.addWP) u.addWP(5); return { text: u.name + ' hardens her core.' }; }
    },
    { id:'heavy_slam', category:'Offensive', nameNormal:'Heavy Slam', nameLeaky:'Sloppy Slam', tags:['retaliate'], costAP:2, cooldownMs: 2000,
      perform: function(ctx){ var u=ctx.user, f=ctx.foe; var amt=isLeaky(u)?0.9:0.6; if (f.overexposed>0 && f.overexposedVulnerability && f.overexposedVulnerability>1){ amt *= f.overexposedVulnerability; } var pushed=push(f,amt); if(isLeaky(u)) u.humiliation=cap150(u.humiliation+5); return { text: u.name + ' delivers a crushing slam.', pushedStages:pushed }; }
    },
    { id:'belly_flop', category:'Specials', nameNormal:'Belly Flop', nameLeaky:'Overstuffed Flop', tags:['aoe','retaliate'], costAP:3, cooldownMs: 6000,
      perform: function(ctx){ var u=ctx.user, f=ctx.foe; var amt=isLeaky(u)?1.0:0.7; if (f.overexposed>0 && f.overexposedVulnerability && f.overexposedVulnerability>1){ amt *= f.overexposedVulnerability; } var pushed=push(f,amt); if(isLeaky(u)) u._skipNext=true; return { text: u.name + ' belly flops with seismic force.', pushedStages:pushed }; }
    },
    { id:'shameful_soak', category:'Tank', nameNormal:'Shameful Soak', nameLeaky:'Humiliating Soak', tags:['redirect'], costAP:2, cooldownMs: 4000,
      perform: function(ctx){ var u=ctx.user; u._redirect=Math.max(u._redirect||0,2); u.humiliation=cap150(u.humiliation + (isLeaky(u)?20:10)); return { text: u.name + ' vows to take the hits.' }; }
    },
    { id:'burst_belly', category:'Tank', nameNormal:'Burst Belly', nameLeaky:'Backfire Burst', tags:['redistribute'], costAP:3, cooldownMs: 4000,
      perform: function(ctx){ var u=ctx.user, f=ctx.foe; if(u.addWP) u.addWP(-10); if(f.addWP) f.addWP(10); if(isLeaky(u)) u.humiliation=cap150(u.humiliation+10); return { text: u.name + ' vents weight in a shockwave.' }; }
    },
    { id:'unyielding_wall', category:'Specials', nameNormal:'Unyielding Wall', nameLeaky:'Cracked Wall', tags:['team'], costAP:3, cooldownMs: 6000,
      perform: function(ctx){ var u=ctx.user; u._wallAura=(u._wallAura||0)+1; if(isLeaky(u)) u.humiliation=cap150(u.humiliation+20); return { text: u.name + ' becomes an unyielding wall.' }; }
    },
    { id:'masochists_resolve', category:'Specials', nameNormal:'Masochists Resolve', nameLeaky:'Broken Resolve', tags:['buff'], costAP:3, cooldownMs: 6000,
      perform: function(ctx){ var u=ctx.user; if(u.addWP) u.addWP(15); u.humiliation=cap150(u.humiliation + (isLeaky(u)?25:15)); u._defBonus=(u._defBonus||0)+1; if(isLeaky(u)) u._loseAPNext=true; return { text: u.name + ' steels herself through pain.' }; }
    }
  ];
  var a = new Actor({ name:'Ayu', isPlayer:true, tactic:'ALL_OUT', moves:moves });
  a.classLabel = 'Tank';
  return a;
}
