import { UI } from './core/ui.js';
import { startCombat } from './core/engine.js';
import { createMomo } from './data/momo.js';
import { createBasicRival } from './data/rival_basic.js';

const momo = createMomo();
const rival = createBasicRival();

UI.renderActorPanel(UI.partyEl, momo, 'Player');
UI.renderActorPanel(UI.enemyEl, rival, 'Enemy');

startCombat({ actorA:momo, actorB:rival, ui:UI });
