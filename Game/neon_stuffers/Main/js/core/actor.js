// js/core/actor.js
import { clamp, weightStageName } from './util.js';

/**
 * Actor with Weight Points (WP) system and basic timed debuffs.
 * - Granular WP per stage using thresholds[].
 * - Back-compat: gainWeight(stages), slimOne().
 * - Clothing removed.
 * - Debuffs supported: { nausea: int, stunMs: int, counterWindowMs: int, guardReflectHumil: int }
 */
export class Actor {
  constructor({
    name='Actor',
    isPlayer=false,
    tactic='ALL_OUT',
    moves=[],
    stage=0,
    thresholds=[20,30,40,50,60],
    wp=0,
    humiliation=0,
    overexposed=0,
    debuffs={},
    atb=0,
    apPoints=0,
    maxAP=3,
    swapLockMs=0,
  } = {}){
    this.name = name;
    this.isPlayer = isPlayer;
    this.tactic = tactic;
    this.moves = moves;

    this.stage = clamp(stage, 0, 5);
    this.thresholds = thresholds.slice(0, 5);
    while (this.thresholds.length < 5) this.thresholds.push(30);
    this.wp = Math.max(0, wp);

    this.humiliation = clamp(humiliation, 0, 999);
    this.overexposed = Math.max(0, overexposed);
    this.debuffs = debuffs || {};

    this.atb = clamp(atb, 0, 100);
    this.apPoints = clamp(apPoints, 0, maxAP);
    this.maxAP = Math.max(1, maxAP);

    this.cooldowns = {}; // id -> ms remaining
  }

  isLeaky(){ return this.humiliation>=100 && this.humiliation<150; }
  stageName(){ return weightStageName(this.stage); }

  addHumil(val){
    const before = this.humiliation;
    this.humiliation = clamp(this.humiliation + (val||0), 0, 999);
    if (this.humiliation >= 150){
      this.overexposed = 4;
      this.humiliation = 25;
    }
    return this.humiliation - before;
  }

  currentThreshold(){
    if (this.stage >= 5) return Infinity;
    return this.thresholds[this.stage] || 9999;
  }

  addWP(points){
    if (points<=0 || this.stage>=5) return 0;
    let adv = 0;
    let p = points;
    while (p > 0 && this.stage < 5){
      const need = this.currentThreshold() - this.wp;
      if (p >= need){
        this.wp = 0;
        this.stage = Math.min(5, this.stage + 1);
        adv += 1;
        p -= need;
      } else {
        this.wp += p;
        p = 0;
      }
    }
    return adv;
  }

  gainWeight(stages=1){
    if (stages <= 0) return 0;
    if (Number.isInteger(stages)){
      let pushed = 0;
      for (let i=0;i<stages;i++){
        if (this.stage>=5) break;
        const need = this.currentThreshold() - this.wp;
        pushed += this.addWP(need);
      }
      return pushed;
    } else {
      const th = this.currentThreshold();
      return this.addWP(th * stages);
    }
  }

  slimWP(points){
    if (points<=0) return 0;
    let red = 0;
    let p = points;
    while (p > 0){
      if (this.wp > 0){
        const take = Math.min(this.wp, p);
        this.wp -= take;
        p -= take;
      } else {
        if (this.stage <= 0) break;
        this.stage -= 1;
        this.wp = 0;
        red += 1;
      }
    }
    return red;
  }

  slimOne(){
    if (this.stage <= 0) return false;
    this.wp = 0;
    this.stage -= 1;
    return true;
  }

  baseATBByStage(){
    return [1.15, 1.05, 0.95, 0.85, 0.70, 0.50];
  }

  atbFillRate(cfg){
    const base = this.baseATBByStage()[this.stage] || 0.9;
    const tacticMod = (cfg && cfg.fillMod) || 1.0;
    const nausea = clamp(this.debuffs?.nausea || 0, 0, 3);
    const nauseaMod = Math.max(0.4, 1 - 0.12 * nausea);
    return base * tacticMod * nauseaMod;
  }

  tickCooldowns(dt){
    for (const k in this.cooldowns){
      this.cooldowns[k] = Math.max(0, (this.cooldowns[k]||0) - dt);
      if (this.cooldowns[k] === 0) delete this.cooldowns[k];
    }
  }

  tickDebuffs(){
    if (!this.debuffs) this.debuffs = {};
    const keys = ['stunMs', 'counterWindowMs', 'guardWindowMs'];
    for (const k of keys){
      if (this.debuffs[k]){
        this.debuffs[k] = Math.max(0, this.debuffs[k] - 700);
        if (this.debuffs[k] === 0) delete this.debuffs[k];
      }
    }
  }

  canAct(){
    if (this.debuffs && this.debuffs.stunMs > 0) return false;
    return this.atb >= 100 && this.swapLockMs <= 0;
  }
}
