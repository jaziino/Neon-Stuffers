import { Actor } from '../core/actor.js';
function cap150(x){ return Math.min(150, x); }
function isLeaky(a){ return a.humiliation >= 100 && a.humiliation < 150; }
function push(foe, stages){ if(!foe.gainWeight) return 0; return foe.gainWeight(stages>0?stages:0); }

export function createYuzu(){
  var moves = [
    { id:'cream_tube_shove', category:'Offensive', nameNormal:'Cream Tube Shove', nameLeaky:'Overflow Tube', tags:['aggro','push'], costAP:1, cooldownMs: 2000,
      perform: function(ctx){
        var u=ctx.user, f=ctx.foe, leaky=isLeaky(u);
        var amt = leaky?0.6:0.3;
        if (f.overexposed>0 && f.overexposedVulnerability && f.overexposedVulnerability>1){ amt *= f.overexposedVulnerability; }
        var pushed = push(f, amt);
        f.humiliation = cap150(f.humiliation + (leaky?2:4));
        if (!leaky) u.humiliation = cap150(u.humiliation + 2);
        return { text: u.name + ' jams the cream tube' + (leaky?' and it erupts!':'.'), pushedStages:pushed };
      }
    },
    { id:'cream_splatter_guard', category:'Defensive', nameNormal:'Cream Splatter Guard', nameLeaky:'Overflow Shield', tags:['defend'], costAP:1, cooldownMs: 2000,
      perform: function(ctx){ var u=ctx.user, f=ctx.foe; if (!isLeaky(u)) f.humiliation = cap150(f.humiliation + 3); return { text: u.name + ' throws up a splatter guard.' }; }
    },
    { id:'cream_mock_jiggle', category:'Defensive', nameNormal:'Cream Mock Jiggle', nameLeaky:'Creamshow Stumble', tags:['show'], costAP:1, cooldownMs: 2000,
      perform: function(ctx){ var u=ctx.user, f=ctx.foe, leaky=isLeaky(u); f.humiliation = cap150(f.humiliation + (leaky?8:5)); if(!leaky) u.humiliation = cap150(u.humiliation + 2); return { text: u.name + ' teases with a jiggle.' }; }
    },
    { id:'cream_vent', category:'Slimming', nameNormal:'Cream Vent', nameLeaky:'Overcream Vent', tags:['conserve'], costAP:1, cooldownMs: 4000,
      perform: function(ctx){ var u=ctx.user; var slim=isLeaky(u)?12:8; if(u.addWP) u.addWP(-slim); u.humiliation = cap150(u.humiliation + (isLeaky(u)?5:2)); return { text: u.name + ' vents pressure and slims.' }; }
    },
    { id:'cream_crash_slam', category:'Burst', nameNormal:'Cream Crash Slam', nameLeaky:'Creamquake Slam', tags:['aggro','burst'], costAP:2, cooldownMs: 4000,
      perform: function(ctx){ var u=ctx.user, f=ctx.foe, leaky=isLeaky(u); var amt=leaky?1.0:0.45; if (f.overexposed>0 && f.overexposedVulnerability && f.overexposedVulnerability>1){ amt *= f.overexposedVulnerability; } var pushed=push(f,amt); f.humiliation=cap150(f.humiliation + (leaky?3:2)); u.humiliation=cap150(u.humiliation + (leaky?5:3)); return { text: u.name + ' slams in a sticky crash' + (leaky?' that quakes!':'.'), pushedStages:pushed }; }
    },
    { id:'overcream_burst', category:'Specials', nameNormal:'Overcream Burst', nameLeaky:'Cream Detonation', tags:['burst'], costAP:3, cooldownMs: 6000,
      perform: function(ctx){ var u=ctx.user, f=ctx.foe, leaky=isLeaky(u); var amt=leaky?1.2:0.7; if (f.overexposed>0 && f.overexposedVulnerability && f.overexposedVulnerability>1){ amt *= f.overexposedVulnerability; } var pushed=push(f,amt); f.humiliation=cap150(f.humiliation + 6); if(leaky) u.humiliation=cap150(u.humiliation + 5); return { text: u.name + ' unleashes an overcream burst!', pushedStages:pushed }; }
    },
    { id:'cream_step_dodge', category:'Specials', nameNormal:'Cream Step Dodge', nameLeaky:'Cream Step Dodge', tags:['evade'], costAP:1, cooldownMs: 6000,
      perform: function(ctx){ var u=ctx.user; u.atb=Math.min(100,u.atb+40); u.humiliation=Math.max(0,u.humiliation-5); if(u.addWP) u.addWP(-3); return { text: u.name + ' darts aside with creamy footwork.' }; }
    }
  ];
  var a = new Actor({ name:'Yuzu', isPlayer:true, tactic:'ALL_OUT', moves:moves });
  a.classLabel = 'Burst';
  a.overexposedVulnerability = 1.5;
  return a;
}
