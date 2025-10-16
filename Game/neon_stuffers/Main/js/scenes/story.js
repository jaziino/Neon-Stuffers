import { goToDungeonAfterPrologue } from './overworld.js';
import { showTutorial } from './tutorial.js';
import { showDungeon } from './dungeon.js';

function el(html){ const t=document.createElement('template'); t.innerHTML=html.trim(); return t.content.firstElementChild; }
function typewrite(node, text, speed=18){
  return new Promise(resolve=>{
    node.textContent=''; let i=0;
    (function tick(){ i+=1; node.textContent = text.slice(0,i); if (i>=text.length) return resolve(); setTimeout(tick, speed); })();
  });
}

/** Long atmospheric prologues (Cyberpunk School) with appearances integrated. */
const SCRIPTS = {
    momo: [
  { who: 'Narrator', line: 'A desk creaks as someone stirs. Pink twintails with streaks of purple stick to her cheek, tangled from sleep. A purple hoodie, too big for her short frame, hangs crooked off one shoulder. Black jeans cling as she shifts, scuffed boots dragging against tile. Red eyes flutter open under the buzzing neon.' },
  { who: 'Momo', line: 'Wh… where am I? H-hello?' },
  { who: 'Narrator', line: 'Her hands clutch the desk edge, knuckles white. The room blurs—rows of desks, chalk dust, flickering light.' },
  { who: 'Momo', line: 'N-no way… this isn’t my room. Who—who put me here?!' },
  { who: 'Narrator', line: 'She jolts upright, hoodie sliding off her arm, eyes darting across the empty classroom.' },
  { who: 'Momo', line: 'Wait… this is—ugh, it *is*. This stupid school. After hours? Grossss.' },
  { who: 'Momo', line: 'Hello?! Creepy janitor? Ghost teacher? You think this is funny?!' },
  { who: 'Narrator', line: 'The only answer: rows of silent desks, chalk dust hanging in the neon buzz. The quiet feels staged, wrong.' },
  { who: 'Narrator', line: 'The air is thick—fried sugar, hot grease, syrupy-sweet. It clings to her throat, coating her tongue.' },
  { who: 'Momo', line: 'Ughhh, nasty! It’s like somebody deep-fried cotton candy.' },
  { who: 'Narrator', line: 'Her stomach erupts—a violent, wet BLLLOOORRRRP! The desk rattles under her, hoodie shuddering like a subwoofer.' },
  { who: 'Momo', line: 'Wh—what the hell?! No way that was me…' },
  { who: 'Narrator', line: 'The noise keeps rolling, a deep gggllrroooonk bubbling under her ribs, like something alive woke up inside.' },
  { who: 'Momo', line: 'N-no… no no no. That wasn’t normal. That wasn’t—ugh—what’s happening to me?!' },
  { who: 'Narrator', line: 'Her hoodie jiggles with every twitch, the syrup-sweet air pressing down on her lungs.' },
  { who: 'Momo', line: 'Nope. Nope nope nope. I’m not stupid—I’m leaving before this gets even grosser.' },
  { who: 'Momo', line: 'And if this is some dumb prank? Ha! You’re sooo dead when I find you!' },
  { who: 'Narrator', line: 'Her words echo, thinner than she wants. Neon hums back, syrup lines hiss in the walls, and her gut betrays her again with a guilty glrrrk.' }
],

  yuzu: [
    { who: 'Narrator', line: 'A syrupy chime fades. Yuzu sprawls across two chairs, her black gamer shirt twisted, blue jean shorts wrinkled. Thick glasses are tilted on her face, green-highlighted black hair messy across her cheek, and her green eyes blink awake under the weight of eye bags.' },
    { who: 'Narrator', line: 'The vents wheeze out a heavy scent—burnt sugar and fryer oil mixed like candy gone rotten.' },
    { who: 'Yuzu', line: 'Ughhh… what the hell? Did I just… pass out? Man, real life\'s worse than grinding twelve hours. The floor\'s harder than my chair at home.' },
    { who: 'Narrator', line: 'The cafeteria stink drifts thicker here, like caramel bubbling too long, coating her throat until she coughs.' },
    { who: 'Yuzu', line: 'Gross. This place smells like if a vending machine had a respawn timer. …Wait. Is this the school? No way.' },
    { who: 'Narrator', line: 'The silence feels heavy. Only the neon hum and her own heartbeat answer back.' },
    { who: 'Yuzu', line: 'Tch. Figures. I wake up in school even when I\'m AFK. Fine. I\'ll just speedrun outta here.' },
    { who: 'Narrator', line: 'Her stomach gurgles—a sloppy blurrrp—rolling through the classroom. Her belly wobbles under her shirt, glasses slipping as she jolts.' },
    { who: 'Yuzu', line: 'Wha—n-no! Shut up! That wasn\'t me! Stupid tummy… don\'t lag out in front of nobody…' },
    { who: 'Narrator', line: 'Red-faced, she kicks her chair aside and shuffles toward the door, muttering under her breath.' }
  ],

  rika: [
    { who: 'Narrator', line: 'Lightning scribbles across the windows, catching the shimmer of Rika’s long black hair tipped with red highlights. She lies across crooked desks, black crop top wrinkled, pleated skirt riding her thighs, fishnets stretched. Red eyes flicker open as she stirs, long black boots thunking as she shifts.' },
    { who: 'Narrator', line: 'The projector hums low, chalk sigils glowing faintly in the ultraviolet glare. The smell of damp paper and fried oil mingles in the air.' },
    { who: 'Rika', line: 'Hhh—! …Okay. Okay. I\'m awake. Don\'t laugh.' },
    { who: 'Narrator', line: 'She sits up slowly, eyes tracing the neon graffiti scrawled across lockers through the doorway.' },
    { who: 'Rika', line: 'Figures. The school. Neon mausoleum. Suits me.' },
    { who: 'Narrator', line: 'Her voice echoes hollow, swallowed by the storm hiss outside and the buzzing of dying lights.' },
    { who: 'Rika', line: 'If the halls want to be creepy, fine. I can play creepier.' },
    { who: 'Narrator', line: 'Her stomach betrays her with a shy, low grrgl. The sound lingers in the silence, followed by a small jiggle under her jacket.' },
    { who: 'Rika', line: '…Really? Even my gut mocks me. Tch. Whatever. Let\'s walk.' },
    { who: 'Narrator', line: 'She drags her boots off the desk and slouches toward the hall, shadows stretching long around her.' }
  ],

  mikuru: [
    { who: 'Narrator', line: 'Mikuru lies slumped across a polished desk, frilled pastel blouse crumpled, a tiny tiara-shaped clip tilted in her golden curls. Her pink-purple eyes flutter open, lips puckered in a pout.' },
    { who: 'Mikuru', line: 'Hnnngh—ugh! A princess does not faint on… on dirty furniture! Who let me touch this gross desk?!' },
    { who: 'Narrator', line: 'She staggers up, brushing at her skirt with dramatic flicks, the cafeteria’s syrup-and-grease stink drifting heavier through the vents.' },
    { who: 'Mikuru', line: 'Ugh! This whole place reeks like… like peasants! Why am I in this school of all places?' },
    { who: 'Narrator', line: 'Neon buzzes overhead, the storm rattling the windows. For a moment, her pout falters as the silence presses in.' },
    { who: 'Mikuru', line: 'F-fine! I’ll find the exit. But whoever put me here is going to kneel and beg for forgiveness!' },
    { who: 'Narrator', line: 'Her belly suddenly blurps—a high, embarrassing gluuurp—jiggling under her frills. Her face goes hot.' },
    { who: 'Mikuru', line: 'Eeeek! No! Quiet! Don’t you dare betray me like that, tummy!' },
    { who: 'Narrator', line: 'She clutches her stomach, stomping toward the neon-lit hall with a trembling pout.' }
  ],

  ayu: [
    { who: 'Narrator', line: 'The gym is empty, lights strobing faintly across rafters. Ayu is curled on a mat, pastel cardigan pulled snug around her. Pink ribbons tie her hair neatly, blue eyes blinking open as she fidgets with a sugary smile.' },
    { who: 'Ayu', line: 'Aaah! H-hello? Don\'t sneak up on meee…' },
    { who: 'Narrator', line: 'She peeks out, recognizing the bleachers, the scoreboard, the painted floor lines.' },
    { who: 'Ayu', line: 'O-oh… just the school. Haha… I knew that. Totally knew that.' },
    { who: 'Narrator', line: 'Her smile trembles, voice pitched too sweet to cover the fear.' },
    { who: 'Ayu', line: 'Okay! I\'ll be brave. Super brave. No problem at all. Right?' },
    { who: 'Narrator', line: 'Her belly blurps softly—glorp, glllp—and jiggles under her top. She squeaks, slapping her hands over it.' },
    { who: 'Ayu', line: 'N-no laughing! Not fair! I\'m going, I\'m going!' },
    { who: 'Narrator', line: 'She trots off, sneakers squeaking against the waxy floor, fake cheer plastered on her face.' }
  ]
};

export async function showPrologueFor({ root, id }){
  const script = SCRIPTS[id] || SCRIPTS.momo;
  root.innerHTML = '';
  document.body.classList.add('menu-mode');
  const wrap = el(`
    <div class="menu-wrap" style="max-width:900px">
      <h1 class="menu-title">Prologue: ${id[0].toUpperCase()+id.slice(1)}</h1>
      <div class="menu-panel">
        <div id="storyBox" style="text-align:left">
          <div id="speaker" style="opacity:.85; font-weight:700; margin-bottom:6px;"></div>
          <div id="line" style="min-height:84px; line-height:1.6"></div>
        </div>
        <div class="menu" id="storyBtns" style="margin-top:12px; display:flex; gap:10px; justify-content:flex-end;">
          <button id="skipBtn">Skip ▶</button>
          <button id="nextBtn" class="primary">Next</button>
        </div>
      </div>
    </div>
  `);
  root.appendChild(wrap);
  const speaker = wrap.querySelector('#speaker');
  const line = wrap.querySelector('#line');
  const nextBtn = wrap.querySelector('#nextBtn');
  const skipBtn = wrap.querySelector('#skipBtn');
  let idx=0, typing=null;
  async function renderLine(){
    const { who, line: text } = script[idx];
    speaker.textContent = who;
    typing = typewrite(line, text, 14);
    await typing; typing=null;
  }
  const afterPrologue = () => {
    nextBtn.disabled = true; 
    skipBtn.disabled = true;
    const picked = (id || '').toLowerCase();
    if (picked === 'momo') {
      showTutorial({ root });
    } else {
      showDungeon({ root });
    }
  };

  async function next(){
    if (typing){
      const { line: txt } = script[idx];
      line.textContent = txt;
      typing=null;
      return;
    }
    idx+=1;
    if (idx>=script.length){ afterPrologue(); return; }
    await renderLine();
  }
  nextBtn.addEventListener('click', next);
  skipBtn.addEventListener('click', ()=>{ afterPrologue(); });
  await renderLine();
}