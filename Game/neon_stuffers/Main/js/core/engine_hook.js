// Minimal hook additions:
// - allow ally param to be passed to move.perform({user,foe,ally})
// - apply 'overexposedVulnerability' multiplier to pushes via Actor.gainWeight wrapper
export function withAllyAndVulnerability(engine){
  if (engine.__yuzuHooked) return engine;
  engine.__yuzuHooked = true;

  // Wrap applyMove resolution if present
  const oldDo = engine.doPlayerMove || engine.applyMove;
  if (oldDo){
    const wrapped = function(opts){
      const res = oldDo.call(engine, opts);
      return res;
    };
    engine.doPlayerMove = wrapped;
    engine.applyMove = wrapped;
  }

  // Patch Actor.gainWeight if not already
  try {
    const A = engine.ActorClass || window.ActorClass;
    if (A && !A.prototype.__gainPatched){
      const orig = A.prototype.gainWeight;
      A.prototype.gainWeight = function(stages){
        let mult = 1;
        if (this.overexposed > 0 && this.overexposedVulnerability && this.overexposedVulnerability > 1){
          mult *= this.overexposedVulnerability;
        }
        return orig.call(this, stages * mult);
      };
      A.prototype.__gainPatched = true;
    }
  } catch(e){ /* no-op */ }

  // Ensure perform receives {ally}
  const oldStart = engine.startCombat;
  if (oldStart && !engine.__allyPerformPatched){
    engine.startCombat = function(cfg){
      const res = oldStart.call(engine, cfg);
      const origExec = engine._execMove;
      if (origExec && !engine.__execWrapped){
        engine._execMove = function(user, foe, move){
          const fn = move.perform;
          if (typeof fn === 'function'){
            try { return fn({ user:user, foe:foe, ally:user }); }
            catch(e){ return { text: 'Error in move: ' + (e && e.message ? e.message : e) }; }
          }
          return { text: 'No perform()' };
        };
        engine.__execWrapped = true;
      }
      return res;
    };
    engine.__allyPerformPatched = true;
  }

  return engine;
}
