// js/data/momo.js
import { Actor } from '../core/actor.js';

const isLeaky = a => a.humiliation >= 100 && a.humiliation < 150;
const cap150 = x => Math.min(150, x);

// Helpers
function addWP(foe, wp){ return foe.addWP(Math.max(0, wp)); }
function delayATB(a, amt){ a.atb = Math.max(0, a.atb - amt); }
function interruptATB(a){ a.atb = 0; }
function stunMs(a, ms){ a.debuffs = a.debuffs||{}; a.debuffs.stunMs = Math.max(a.debuffs.stunMs||0, ms|0); }
function setCounter(a, ms, wp){ a.debuffs = a.debuffs||{}; a.debuffs.counterWindowMs = ms|0; a.debuffs.counterWP = wp|0; }
function setGuardReflect(a, humil){ a.debuffs = a.debuffs||{}; a.debuffs.guardReflectHumil = Math.max(a.debuffs.guardReflectHumil||0, humil|0); a.debuffs.guardWindowMs = 6000; }

export function createMomo(){
  const moves = [
    // 1) Stun Belch / Sloppy Belch
    {
      id:'stun_belch',
      category:'Offensive',
      nameNormal:'Stun Belch',
      nameLeaky:'Sloppy Belch',
      tags:['aggro','defend'],
      costAP:2, cooldownMs: 2000,
      perform: ({user,foe}) => {
        const leaky = isLeaky(user);
        let text = `<strong>${user.name}</strong> unleashes a stunning belch!`;
        addWP(foe, 6); // small WP
        stunMs(foe, leaky ? 2000 : 1000);
        if (leaky){ user.addHumil(10); text = `<strong>${user.name}</strong> lets out a sloppy, stunning belch!`; }
        return { text, pushedStages: 0 };
      }
    },

    // 2) Belly Bash / Overstuffed Bash
    {
      id:'belly_bash',
      category:'Offensive',
      nameNormal:'Belly Bash',
      nameLeaky:'Overstuffed Bash',
      tags:['aggro','show'],
      costAP:2, cooldownMs: 2000,
      perform: ({user,foe}) => {
        const leaky = isLeaky(user);
        let text = `<strong>${user.name}</strong> belly-bashes ${foe.name}, knocking their rhythm off!`;
        delayATB(foe, 20); // -20 ATB%
        if (leaky){ text = `<strong>${user.name}</strong> overstuffed bash rocks ${foe.name}!`; user.addWP(5); }
        return { text };
      }
    },

    // 3) Burp Guard / Embarrassing Guard
    {
      id:'burp_guard',
      category:'Defensive',
      nameNormal:'Burp Guard',
      nameLeaky:'Embarrassing Guard',
      tags:['defend','conserve'],
      costAP:1, cooldownMs: 2000,
      perform: ({user,foe}) => {
        const leaky = isLeaky(user);
        setGuardReflect(user, 5);
        let text = `<strong>${user.name}</strong> braces with a burp guard—next hit reflects shame!`;
        if (leaky){ user.addHumil(5); text = `<strong>${user.name}</strong> fumbles into an embarrassing guard—still reflects shame!`; }
        return { text };
      }
    },

    // 4) Gas Counter / Messy Counter
    {
      id:'gas_counter',
      category:'Defensive',
      nameNormal:'Gas Counter',
      nameLeaky:'Messy Counter',
      tags:['defend','protect'],
      costAP:2, cooldownMs: 2000,
      perform: ({user,foe}) => {
        const leaky = isLeaky(user);
        const wp = leaky ? 12 : 8;
        setCounter(user, 3000, wp); // if attacked within 3s, interrupt attacker & they gain WP
        let text = `<strong>${user.name}</strong> primes a gassy counter—try me.`;
        if (leaky){ user.addWP(5); text = `<strong>${user.name}</strong> over-pressured and primed a messy counter—dare to hit me.`; }
        return { text };
      }
    },

    // 5) Chug & Hurl / Overchug
    {
      id:'chug_hurl',
      category:'Bruiser',
      nameNormal:'Chug & Hurl',
      nameLeaky:'Overchug',
      tags:['aggro','show'],
      costAP:2, cooldownMs: 4000,
      perform: ({user,foe}) => {
        let text = `<strong>${user.name}</strong> chugs hard, then hurls a brutal burp!`;
        addWP(foe, 10);
        foe.humiliation = cap150(foe.humiliation + 10);
        if (isLeaky(user)){ user.addHumil(10); text = `<strong>${user.name}</strong> overchugs and lets it rip—messy!`; }
        return { text };
      }
    },

    // 6) Sit & Pin / Sloppy Pin
    {
      id:'sit_pin',
      category:'Bruiser',
      nameNormal:'Sit & Pin',
      nameLeaky:'Sloppy Pin',
      tags:['protect','aggro'],
      costAP:3, cooldownMs: 4000,
      perform: ({user,foe}) => {
        let text = `<strong>${user.name}</strong> pins ${foe.name} down!`;
        stunMs(foe, 1200); // immobilize ~1 turn
        if (isLeaky(user)){ user.addWP(5); text = `<strong>${user.name}</strong> sloppily pins ${foe.name}, straining herself!`; }
        return { text };
      }
    },

    // 7) Mega Belch / Overexposed Belch
    {
      id:'mega_belch',
      category:'Specials',
      nameNormal:'Mega Belch',
      nameLeaky:'Overexposed Belch',
      tags:['show','aggro','defend'],
      costAP:3, cooldownMs: 6000,
      perform: ({user,foe}) => {
        const leaky = isLeaky(user);
        let text = `<strong>${user.name}</strong> detonates a mega belch!`;
        const wp = leaky ? 16 : 8;
        addWP(foe, wp);
        foe.humiliation = cap150(foe.humiliation + wp);
        interruptATB(foe);
        if (leaky){ user.addHumil(20); text = `<strong>${user.name}</strong> overexposed belch rocks the arena!`; }
        return { text, pushedStages: 0 };
      }
    },

    // 8) Brat’s Finale / Humiliating Finale
    {
      id:'brats_finale',
      category:'Specials',
      nameNormal:"Brat’s Finale",
      nameLeaky:"Humiliating Finale",
      tags:['aggro','show','defend'],
      costAP:3, cooldownMs: 6000,
      perform: ({user,foe}) => {
        const leaky = isLeaky(user);
        let text = `<strong>${user.name}</strong> strings a flashy bash → belch → pin combo!`;
        addWP(foe, leaky ? 22 : 16);
        stunMs(foe, 2000);
        if (leaky){
          // Instantly become Overexposed
          user.overexposed = Math.max(user.overexposed||0, 4);
          user.humiliation = 25;
          text = `<strong>${user.name}</strong> goes all‑in—humiliating finale!`;
        }
        return { text, pushedStages: 0 };
      }
    },
  ];

  return new Actor({ name:'Momo', isPlayer:true, tactic:'ALL_OUT', moves });
}
