import { CreatorAssistResult, GameCategory, ModerationResult } from '../types.js';

const TOO_BIG_PATTERN =
  /\b(3d|open[- ]?world|mmorpg|battle[- ]?royale|gta|grand theft|call of duty|valorant|fortnite|minecraft|elden ring|cyberpunk 2077|multiplayer mmo|vr|unreal|first[- ]?person shooter|fps)\b/i;

export interface GeneratedGameResult {
  title: string;
  description: string;
  rules: string;
  category: GameCategory;
  thumbnailEmoji: string;
  accentColor: string;
  htmlCode: string;
  source: 'llm' | 'builtin';
  underConstruction?: boolean;
  message?: string;
}

const BLOCKED_TERMS = [
  'spam',
  'scam',
  'phishing',
  'malware',
  'hack',
  'porn',
  'nsfw',
  'casino',
  'gambling',
  'virus',
];

const BLOCKED_URL_PATTERNS = [/^javascript:/i, /^data:/i, /^vbscript:/i];

const COMMENTARY_LINES: Record<string, string[]> = {
  'pen-fight:big-hit': [
    'BOOM! That pen just got sent to another dimension!',
    'Desk-shattering flick! Pure classroom legend energy!',
    'Snap, crackle, CLACK! What a thunderbolt hit!',
  ],
  'pen-fight:knockoff': [
    'OUTTA HERE! Straight off the desk cliff—bye bye!',
    'Gravity takes the assist! Cleanest knockoff of the day!',
    'Ring the bell! That pen just left the building!',
  ],
  'pen-fight:near-edge': [
    'Hanging by a thread! One breeze and it is history!',
    'Living on the edge—literally one millimeter from glory!',
  ],
  'pen-fight:win': [
    'CROWN THE DESK KING! Unstoppable flicks from start to finish!',
    'Game over, pencil case closed! You own this desk!',
  ],
  'pen-fight:loss': [
    'AI steals the desk! Shake it off and run it back!',
    'Tough bounce! Dial up that wrist spin for the rematch!',
  ],
  'table-tennis:score-player': [
    'LIGHTSPEED WINNER! The AI never even saw that blur!',
    'Ping, pong, GOODNIGHT! Filthy corner placement!',
    'That spin was illegal in three galaxies—what a point!',
  ],
  'table-tennis:score-ai': [
    'Robot reflexes! The AI snapped that back like lightning!',
    'Too hot to handle—stay locked in on the next serve!',
    'Corner sniper! The AI is heating up!',
  ],
  'table-tennis:rally': [
    'UNREAL RALLY! Paddles are practically on fire!',
    'Back and forth at Mach 10—who blinks first?!',
  ],
  'table-tennis:win': [
    'MATCH POINT NAILED! Total table domination!',
    'Paddle drop! You just cooked the AI!',
  ],
  'table-tennis:loss': [
    'AI takes the set! One more spin serve and it is yours!',
    'So close! Reset and bring the heat!',
  ],
  'chess:big-hit': [
    'SNATCHED! Piece off the board—pure tactical violence!',
    'Clean capture! The board just tilted in your favor!',
  ],
  'chess:near-edge': [
    'CHECK! Nowhere to hide—feel the pressure!',
    'Siren alert! The King is sweating bullets!',
  ],
  'chess:win': [
    'CHECKMATE! Grandmaster brainwaves—take a bow!',
    'King trapped, crown claimed! Absolute masterpiece!',
  ],
  'chess:loss': [
    'Checkmate by the silicon brain! Ready for revenge?',
    'The AI sprung a trap—run it back and flip the script!',
  ],
};

function pickRandom(items: string[]): string {
  return items[Math.floor(Math.random() * items.length)];
}

async function callOpenAiCompatible(
  systemPrompt: string,
  userPrompt: string,
  maxTokens = 180,
): Promise<{ text: string | null; error?: string }> {
  const apiKey = process.env.AI_API_KEY?.trim();
  if (!apiKey) return { text: null, error: 'AI_API_KEY not configured' };

  const model = process.env.AI_MODEL?.trim() || 'gpt-4o-mini';
  const baseUrl = (
    process.env.AI_BASE_URL?.trim() || 'https://api.openai.com/v1'
  ).replace(/\/$/, '');

  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        signal: AbortSignal.timeout(55000),
        body: JSON.stringify({
          model,
          temperature: 0.7,
          max_tokens: maxTokens,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      });
      if (res.status === 429 && attempt === 0) {
        await new Promise((r) => setTimeout(r, 2500));
        continue;
      }
      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        console.warn(`[ai] LLM HTTP ${res.status}: ${errBody.slice(0, 200)}`);
        return { text: null, error: `LLM HTTP ${res.status}` };
      }
      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = json.choices?.[0]?.message?.content?.trim() ?? null;
      if (!content) {
        return { text: null, error: 'LLM returned empty content' };
      }
      return { text: content };
    }
    return { text: null, error: 'LLM HTTP 429 (rate limited)' };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Network error';
    console.warn('[ai] LLM request failed:', msg);
    return { text: null, error: msg };
  }
}

export async function generateCommentary(
  gameSlug: string,
  eventType: string,
  context?: string,
): Promise<{ line: string; source: 'llm' | 'builtin' }> {
  const llm = await callOpenAiCompatible(
    'You are an electrifying, catchy, hooky English esports arcade caster. Reply with ONE punchy, memorable one-liner (max 14 words) that sounds great spoken aloud.',
    `Game: ${gameSlug}. Event: ${eventType}. Details: ${context ?? 'none'}.`,
  );
  if (llm.text) {
    return { line: llm.text.replace(/^"|"$/g, ''), source: 'llm' };
  }

  const key = `${gameSlug}:${eventType}`;
  const genericByEvent: Record<string, string[]> = {
    start: [
      `Lights up for ${context || gameSlug}! Let's see what you've got!`,
      `Game on! Time to set a record in ${context || gameSlug}!`,
    ],
    'big-hit': [
      'BOOM! Massive score boost—keep that streak alive!',
      'Pure arcade reflexes! That move was unstoppable!',
    ],
    win: [
      'CHAMPION VIBES! That run belongs on the leaderboard!',
      'Clean sweep! You just owned this game!',
    ],
    loss: [
      'So close! Hit Restart and show them who is boss!',
      'Tough break—one more run and that high score is yours!',
    ],
  };
  const pool =
    COMMENTARY_LINES[key] ??
    genericByEvent[eventType] ?? [
      'Big play! Keep the momentum rolling!',
      'What a moment in the arcade!',
    ];
  return { line: pickRandom(pool), source: 'builtin' };
}

export async function assistCreatorMetadata(
  idea: string,
  preferredTitle?: string,
): Promise<CreatorAssistResult> {
  const cleanIdea = idea.trim() || 'Fast-paced 2D browser arcade challenge';
  const llm = await callOpenAiCompatible(
    'You help indie game creators write arcade game metadata. Return strict JSON with keys: title, description (max 160 chars), rules (max 220 chars).',
    `Game idea: ${cleanIdea}. Preferred title: ${preferredTitle ?? 'none'}.`,
  );

  if (llm.text) {
    try {
      const parsed = JSON.parse(llm.text) as Partial<CreatorAssistResult>;
      if (parsed.title && parsed.description && parsed.rules) {
        return {
          title: parsed.title.slice(0, 60),
          description: parsed.description.slice(0, 220),
          rules: parsed.rules.slice(0, 320),
        };
      }
    } catch {
      // Fall through to deterministic generator
    }
  }

  const words = cleanIdea
    .replace(/[^a-zA-Z0-9\s-]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const generatedTitle =
    preferredTitle?.trim() ||
    (words.length >= 2
      ? words
          .slice(0, 3)
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
          .join(' ')
      : 'Arcade Blitz');

  return {
    title: generatedTitle.slice(0, 60),
    description: `${generatedTitle} — ${cleanIdea.slice(0, 140)}. Built for instant browser play and leaderboard glory.`,
    rules:
      'Use mouse or keyboard controls to outscore your rival, chain combos, and climb the high-score board.',
  };
}

export async function moderateSubmission(input: {
  title: string;
  description: string;
  rules: string;
  playUrl?: string | null;
}): Promise<ModerationResult> {
  const flags: string[] = [];
  const combined = `${input.title} ${input.description} ${input.rules}`.toLowerCase();

  if (input.title.trim().length < 2) {
    flags.push('Title is too short.');
  }
  if (input.description.trim().length < 8) {
    flags.push('Description is too short.');
  }
  for (const term of BLOCKED_TERMS) {
    if (combined.includes(term)) {
      flags.push(`Contains restricted term: "${term}"`);
    }
  }
  if (input.playUrl) {
    const trimmedUrl = input.playUrl.trim();
    if (BLOCKED_URL_PATTERNS.some((re) => re.test(trimmedUrl))) {
      flags.push('Unsafe URL protocol.');
    } else if (
      !trimmedUrl.startsWith('https://') &&
      !trimmedUrl.startsWith('http://') &&
      !trimmedUrl.startsWith('/')
    ) {
      flags.push('Game URL must start with https://, http://, or /');
    }
  }

  if (flags.length > 0) {
    return {
      approved: false,
      reason: flags[0],
      flags,
    };
  }

  const llmCheck = await callOpenAiCompatible(
    'You are a family-friendly game platform moderator. Reply ONLY "APPROVE" or "REJECT: <short reason>".',
    `Title: ${input.title}\nDescription: ${input.description}\nRules: ${input.rules}\nURL: ${input.playUrl ?? 'none'}`,
  );

  if (llmCheck.text && llmCheck.text.toUpperCase().startsWith('REJECT:')) {
    const reason = llmCheck.text.slice(7).trim() || 'Flagged by AI moderator.';
    return { approved: false, reason, flags: [reason] };
  }

  return {
    approved: true,
    reason: 'Passed safety and quality checks.',
    flags: [],
  };
}

function buildPackingPuzzleGame(params: {
  title: string;
  accentColor: string;
  emoji: string;
}): string {
  const safeTitle = params.title.replace(/[<>&"']/g, '');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${safeTitle}</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;background:#0c0811;color:#fdf8ee;font-family:system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;padding:12px}
  .hud{display:flex;gap:14px;align-items:center;margin-bottom:10px;font-weight:700;font-size:14px;flex-wrap:wrap;justify-content:center}
  .badge{background:${params.accentColor};color:#0c0811;padding:4px 10px;border-radius:999px;font-size:12px}
  .stage{display:flex;gap:16px;align-items:flex-start;flex-wrap:wrap;justify-content:center}
  .bag{background:#1b1227;border:3px solid ${params.accentColor};border-radius:16px;padding:12px}
  .grid{display:grid;grid-template-columns:repeat(5,54px);grid-template-rows:repeat(4,54px);gap:6px}
  .cell{width:54px;height:54px;background:#120b1b;border:2px dashed #3d2a56;border-radius:8px;display:grid;place-items:center;font-size:24px;cursor:pointer;transition:transform .1s,border-color .1s}
  .cell:hover{border-color:${params.accentColor};transform:scale(1.04)}
  .cell.filled{background:#261938;border-style:solid;border-color:#06d6a0}
  .tray{background:#1b1227;border:2px solid #3d2a56;border-radius:14px;padding:12px;width:220px}
  .tray h4{margin:0 0 8px;font-size:13px;color:#ffb703}
  .item-btn{width:100%;display:flex;align-items:center;justify-content:space-between;background:#261938;color:#fdf8ee;border:2px solid #3d2a56;border-radius:10px;padding:8px 10px;margin-bottom:6px;cursor:pointer;font-weight:600;font-size:13px}
  .item-btn.active{border-color:#ffb703;background:#35224e}
  .item-btn:disabled{opacity:.35;cursor:not-allowed}
  .msg{margin-top:10px;font-size:13px;color:#06d6a0;font-weight:700;min-height:18px}
  button.reset{margin-top:8px;background:#ef233c;color:#fff;border:2px solid #fdf8ee;border-radius:8px;padding:7px 14px;font-weight:700;cursor:pointer}
</style>
</head>
<body>
  <div class="hud">
    <span class="badge">${params.emoji} ${safeTitle}</span>
    <span id="score">Score: 0</span>
    <span id="timer">Bus in: 45s</span>
    <span id="level">Bag #1</span>
  </div>
  <div class="stage">
    <div class="bag">
      <div class="grid" id="grid"></div>
    </div>
    <div class="tray">
      <h4>Select Item → Click Bag Slot</h4>
      <div id="items"></div>
    </div>
  </div>
  <div class="msg" id="msg">Pack all required items before the school bus leaves!</div>
  <button class="reset" id="reset">New Bag</button>
<script>
const ITEMS = [
  { id:'book', name:'Math Book', icon:'📘', pts:20 },
  { id:'notebook', name:'Notebook', icon:'📓', pts:15 },
  { id:'pencil', name:'Pencil Case', icon:'✏️', pts:15 },
  { id:'lunch', name:'Lunch Box', icon:'🍱', pts:25 },
  { id:'bottle', name:'Water Bottle', icon:'💧', pts:20 },
  { id:'ruler', name:'Ruler Set', icon:'📏', pts:15 },
  { id:'calc', name:'Calculator', icon:'🧮', pts:25 },
  { id:'apple', name:'Snack Apple', icon:'🍎', pts:10 },
];
let bag = Array(20).fill(null);
let queue = [];
let selectedIdx = 0;
let score = 0, timeLeft = 45, bagNum = 1, over = false;
const gridEl = document.getElementById('grid');
const itemsEl = document.getElementById('items');
const scoreEl = document.getElementById('score');
const timerEl = document.getElementById('timer');
const levelEl = document.getElementById('level');
const msgEl = document.getElementById('msg');

function nextQueue(){
  const count = Math.min(8, 4 + bagNum);
  queue = Array.from({length: count}, () => ({...ITEMS[Math.floor(Math.random()*ITEMS.length)], packed:false}));
  selectedIdx = 0;
  bag = Array(20).fill(null);
  // Add a few blocked/already-packed pockets for puzzle challenge
  const blockers = Math.min(6, bagNum);
  for(let i=0;i<blockers;i++){
    const idx = Math.floor(Math.random()*20);
    bag[idx] = { icon:'🔒', fixed:true };
  }
}

function render(){
  gridEl.innerHTML = '';
  bag.forEach((cell, idx) => {
    const d = document.createElement('button');
    d.className = 'cell' + (cell ? ' filled' : '');
    d.textContent = cell ? cell.icon : '';
    d.onclick = () => placeItem(idx);
    gridEl.appendChild(d);
  });
  itemsEl.innerHTML = '';
  queue.forEach((it, idx) => {
    const b = document.createElement('button');
    b.className = 'item-btn' + (idx === selectedIdx && !it.packed ? ' active' : '');
    b.disabled = it.packed || over;
    b.innerHTML = '<span>' + it.icon + ' ' + it.name + '</span><span>+' + it.pts + '</span>';
    b.onclick = () => { selectedIdx = idx; render(); };
    itemsEl.appendChild(b);
  });
}

function placeItem(cellIdx){
  if (over || bag[cellIdx]) return;
  const item = queue[selectedIdx];
  if (!item || item.packed) return;
  bag[cellIdx] = { icon: item.icon };
  item.packed = true;
  score += item.pts;
  scoreEl.textContent = 'Score: ' + score;
  const nextUnpacked = queue.findIndex(x => !x.packed);
  if (nextUnpacked === -1){
    score += 50;
    bagNum += 1;
    timeLeft = Math.min(60, timeLeft + 10);
    scoreEl.textContent = 'Score: ' + score;
    levelEl.textContent = 'Bag #' + bagNum;
    msgEl.textContent = 'Bag packed! +50 bonus & +10s!';
    window.parent.postMessage({ type: 'pixel-games:commentary', eventType: 'big-hit', context: 'bag packed' }, '*');
    nextQueue();
  } else {
    selectedIdx = nextUnpacked;
    msgEl.textContent = 'Packed ' + item.name + '!';
  }
  render();
}

document.getElementById('reset').onclick = () => {
  score = 0; timeLeft = 45; bagNum = 1; over = false;
  scoreEl.textContent = 'Score: 0';
  levelEl.textContent = 'Bag #1';
  timerEl.textContent = 'Bus in: 45s';
  msgEl.textContent = 'Pack all required items before the school bus leaves!';
  nextQueue(); render();
};

setInterval(() => {
  if (over) return;
  timeLeft -= 1;
  timerEl.textContent = 'Bus in: ' + timeLeft + 's';
  if (timeLeft <= 0){
    over = true;
    msgEl.textContent = 'School bus left! Final Score: ' + score;
    render();
  }
}, 1000);

nextQueue();
render();
</script>
</body>
</html>`;
}

function buildLudoBoardGame(params: {
  title: string;
  accentColor: string;
  emoji: string;
}): string {
  const safeTitle = params.title.replace(/[<>&"']/g, '');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${safeTitle}</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;background:#0c0811;color:#fdf8ee;font-family:system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;padding:12px}
  .hud{display:flex;gap:14px;align-items:center;margin-bottom:10px;font-weight:700;font-size:14px;flex-wrap:wrap;justify-content:center}
  .badge{background:${params.accentColor};color:#0c0811;padding:4px 10px;border-radius:999px;font-size:12px}
  .board{display:grid;grid-template-columns:repeat(7,46px);grid-template-rows:repeat(4,46px);gap:6px;background:#1b1227;border:3px solid #ffb703;border-radius:16px;padding:12px}
  .tile{width:46px;height:46px;border-radius:10px;background:#261938;border:2px solid #3d2a56;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:800;position:relative}
  .tile.safe{border-color:#06d6a0;background:#122925}
  .tile.home{border-color:#ffb703;background:#3a2809}
  .tok{font-size:20px;line-height:1}
  .controls{display:flex;gap:12px;align-items:center;margin-top:12px}
  button{background:#ef233c;color:#fff;border:2px solid #fdf8ee;border-radius:10px;padding:9px 18px;font-weight:800;cursor:pointer;font-size:14px}
  button:disabled{opacity:.5;cursor:not-allowed}
  .msg{margin-top:10px;font-size:13px;color:#06d6a0;font-weight:700;min-height:18px;text-align:center}
</style>
</head>
<body>
  <div class="hud">
    <span class="badge">${params.emoji} ${safeTitle}</span>
    <span id="posP">You (🔴): 0/27</span>
    <span id="posA">AI (🔵): 0/27</span>
    <span id="dice">Dice: -</span>
  </div>
  <div class="board" id="board"></div>
  <div class="controls">
    <button id="rollBtn">🎲 Roll Dice</button>
    <button id="resetBtn" style="background:#261938">Reset</button>
  </div>
  <div class="msg" id="msg">Roll the dice! Reach square 27 first. Land on AI to send it back!</div>
<script>
const TOTAL = 27;
const SAFE = new Set([0, 6, 13, 20, 27]);
let p = 0, a = 0, turn = 'p', over = false;
const boardEl = document.getElementById('board');
const rollBtn = document.getElementById('rollBtn');
const msgEl = document.getElementById('msg');
const diceEl = document.getElementById('dice');

function render(){
  boardEl.innerHTML = '';
  for(let i=0;i<=TOTAL;i++){
    const t = document.createElement('div');
    t.className = 'tile' + (i===TOTAL ? ' home' : SAFE.has(i) ? ' safe' : '');
    let html = '';
    if(p===i && a===i) html = '<span class="tok">🔴🔵</span>';
    else if(p===i) html = '<span class="tok">🔴</span>';
    else if(a===i) html = '<span class="tok">🔵</span>';
    else html = i===TOTAL ? '👑' : (SAFE.has(i) ? '★' : String(i));
    t.innerHTML = html;
    boardEl.appendChild(t);
  }
  document.getElementById('posP').textContent = 'You (🔴): ' + p + '/' + TOTAL;
  document.getElementById('posA').textContent = 'AI (🔵): ' + a + '/' + TOTAL;
  rollBtn.disabled = turn !== 'p' || over;
}

function stepTurn(who){
  if (over) return;
  const roll = 1 + Math.floor(Math.random()*6);
  diceEl.textContent = 'Dice: ' + roll;
  if (who === 'p'){
    if (p + roll <= TOTAL) p += roll;
    if (p === a && !SAFE.has(p) && p > 0){
      a = 0;
      msgEl.textContent = 'You rolled ' + roll + ' and knocked AI back to Start!';
    } else {
      msgEl.textContent = 'You rolled ' + roll + '!';
    }
    if (p === TOTAL){
      over = true;
      msgEl.textContent = '🏆 YOU WIN LUDO! Reached the Crown!';
      window.parent.postMessage({ type: 'pixel-games:commentary', eventType: 'win', context: 'ludo' }, '*');
      render();
      return;
    }
    if (roll === 6){
      msgEl.textContent += ' Rolled 6 — Bonus Roll!';
      render();
      return;
    }
    turn = 'a';
    render();
    setTimeout(() => stepTurn('a'), 650);
  } else {
    if (a + roll <= TOTAL) a += roll;
    if (a === p && !SAFE.has(a) && a > 0){
      p = 0;
      msgEl.textContent = 'AI rolled ' + roll + ' and knocked you back to Start!';
    } else {
      msgEl.textContent = 'AI rolled ' + roll + '.';
    }
    if (a === TOTAL){
      over = true;
      msgEl.textContent = '💥 AI Wins Ludo! Click Reset for a rematch.';
      render();
      return;
    }
    if (roll === 6){
      render();
      setTimeout(() => stepTurn('a'), 650);
      return;
    }
    turn = 'p';
    render();
  }
}

rollBtn.onclick = () => stepTurn('p');
document.getElementById('resetBtn').onclick = () => {
  p = 0; a = 0; turn = 'p'; over = false;
  diceEl.textContent = 'Dice: -';
  msgEl.textContent = 'Roll the dice! Reach square 27 first!';
  render();
};
render();
</script>
</body>
</html>`;
}

function buildCrossingGame(params: {
  title: string;
  accentColor: string;
  emoji: string;
}): string {
  const safeTitle = params.title.replace(/[<>&"']/g, '');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${safeTitle}</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;background:#0c0811;color:#fdf8ee;font-family:system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;overflow:hidden}
  .hud{display:flex;gap:16px;align-items:center;margin-bottom:8px;font-weight:700;font-size:14px}
  .badge{background:${params.accentColor};color:#0c0811;padding:3px 10px;border-radius:999px;font-size:12px}
  canvas{border:3px solid #ffb703;border-radius:12px;background:#160f20;max-width:96vw;height:auto;touch-action:none}
  button{margin-top:8px;background:#ef233c;color:#fff;border:2px solid #fdf8ee;border-radius:8px;padding:7px 14px;font-weight:700;cursor:pointer}
</style>
</head>
<body>
  <div class="hud">
    <span class="badge">${params.emoji} ${safeTitle}</span>
    <span id="score">Crossings: 0</span>
    <span id="lives">Lives: 3</span>
  </div>
  <canvas id="c" width="700" height="400"></canvas>
  <button id="restart" style="display:none">Play Again</button>
<script>
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const livesEl = document.getElementById('lives');
const restartBtn = document.getElementById('restart');

let px = 350, py = 370, score = 0, lives = 3, over = false;
const lanes = [
  { y: 80, speed: 3.2, dir: 1, color: '#ef233c', cars: [40, 240, 480] },
  { y: 145, speed: 4.1, dir: -1, color: '#ff6b9d', cars: [100, 340, 560] },
  { y: 215, speed: 3.6, dir: 1, color: '#38bdf8', cars: [0, 220, 450] },
  { y: 285, speed: 4.6, dir: -1, color: '#ffb703', cars: [80, 300, 540] },
];

function reset(){
  px = 350; py = 370; score = 0; lives = 3; over = false;
  restartBtn.style.display = 'none';
  scoreEl.textContent = 'Crossings: 0';
  livesEl.textContent = 'Lives: 3';
}
restartBtn.onclick = reset;

window.addEventListener('keydown', e => {
  if (over) return;
  const step = 28;
  if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') py -= step;
  if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') py += step;
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') px -= step;
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') px += step;
  px = Math.max(20, Math.min(canvas.width - 20, px));
  py = Math.max(24, Math.min(canvas.height - 20, py));
});

canvas.addEventListener('pointerdown', e => {
  if (over) return;
  const r = canvas.getBoundingClientRect();
  const tx = ((e.clientX - r.left) / r.width) * canvas.width;
  const ty = ((e.clientY - r.top) / r.height) * canvas.height;
  if (Math.abs(tx - px) > Math.abs(ty - py)) {
    px += tx > px ? 32 : -32;
  } else {
    py += ty > py ? 32 : -32;
  }
  px = Math.max(20, Math.min(canvas.width - 20, px));
  py = Math.max(24, Math.min(canvas.height - 20, py));
});

function loop(){
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Safe goal zone & start zone
  ctx.fillStyle = 'rgba(6,214,160,0.18)';
  ctx.fillRect(0, 0, canvas.width, 48);
  ctx.fillRect(0, 345, canvas.width, 55);

  // Road lanes
  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.setLineDash([12, 12]);
  for (const lane of lanes){
    ctx.beginPath();
    ctx.moveTo(0, lane.y + 18);
    ctx.lineTo(canvas.width, lane.y + 18);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  if (!over){
    for (const lane of lanes){
      const boost = 1 + score * 0.08;
      for (let i = 0; i < lane.cars.length; i++){
        lane.cars[i] += lane.speed * lane.dir * boost;
        if (lane.dir === 1 && lane.cars[i] > canvas.width + 60) lane.cars[i] = -70;
        if (lane.dir === -1 && lane.cars[i] < -70) lane.cars[i] = canvas.width + 60;
        const cx = lane.cars[i];
        ctx.fillStyle = lane.color;
        ctx.beginPath();
        ctx.roundRect(cx, lane.y - 16, 62, 32, 8);
        ctx.fill();

        if (px + 12 > cx && px - 12 < cx + 62 && py + 12 > lane.y - 16 && py - 12 < lane.y + 16){
          lives = Math.max(0, lives - 1);
          livesEl.textContent = 'Lives: ' + lives;
          px = 350; py = 370;
          if (lives <= 0){
            over = true;
            restartBtn.style.display = 'inline-block';
          }
        }
      }
    }
    if (py <= 44){
      score += 1;
      scoreEl.textContent = 'Crossings: ' + score;
      window.parent.postMessage({ type: 'pixel-games:commentary', eventType: 'big-hit', context: 'crossed safely' }, '*');
      py = 370;
    }
  } else {
    for (const lane of lanes){
      for (const cx of lane.cars){
        ctx.fillStyle = lane.color;
        ctx.beginPath();
        ctx.roundRect(cx, lane.y - 16, 62, 32, 8);
        ctx.fill();
      }
    }
  }

  // Player
  ctx.fillStyle = '#06d6a0';
  ctx.beginPath();
  ctx.arc(px, py, 14, 0, Math.PI * 2);
  ctx.fill();

  if (over){
    ctx.fillStyle = 'rgba(12,8,17,0.78)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#ffb703';
    ctx.font = 'bold 34px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('GAME OVER — CROSSINGS: ' + score, canvas.width / 2, canvas.height / 2);
  }
  requestAnimationFrame(loop);
}
loop();
</script>
</body>
</html>`;
}

function buildSpellingBeeGame(params: {
  title: string;
  accentColor: string;
  emoji: string;
}): string {
  const safeTitle = params.title.replace(/[<>&"']/g, '');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${safeTitle}</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;background:#0c0811;color:#fdf8ee;font-family:system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;padding:14px}
  .hud{display:flex;gap:14px;align-items:center;margin-bottom:12px;font-weight:700;font-size:14px;flex-wrap:wrap;justify-content:center}
  .badge{background:${params.accentColor};color:#0c0811;padding:4px 10px;border-radius:999px;font-size:12px}
  .card{background:#1b1227;border:3px solid #ffb703;border-radius:16px;padding:18px 22px;text-align:center;max-width:520px;width:96%}
  .word{font-size:32px;font-weight:900;letter-spacing:10px;margin:10px 0;color:#ffb703}
  .hint{font-size:13px;color:#cabcd4;margin-bottom:14px}
  .kb{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;max-width:440px;margin:0 auto}
  .key{width:34px;height:36px;border-radius:8px;border:2px solid #3d2a56;background:#261938;color:#fdf8ee;font-weight:800;cursor:pointer}
  .key:hover:not(:disabled){border-color:#ffb703}
  .key:disabled{opacity:.3;cursor:not-allowed}
  .msg{margin-top:12px;font-size:14px;font-weight:700;color:#06d6a0;min-height:20px}
  .reset{margin-top:10px;background:#ef233c;color:#fff;border:2px solid #fdf8ee;border-radius:8px;padding:7px 14px;font-weight:700;cursor:pointer}
</style>
</head>
<body>
  <div class="hud">
    <span class="badge">${params.emoji} ${safeTitle}</span>
    <span id="score">Score: 0</span>
    <span id="lives">Lives: ❤️❤️❤️❤️❤️</span>
  </div>
  <div class="card">
    <div class="word" id="word">_ _ _ _ _</div>
    <div class="hint" id="hint">Hint: ...</div>
    <div class="kb" id="kb"></div>
    <div class="msg" id="msg">Guess the missing letters!</div>
    <button class="reset" id="reset">New Game</button>
  </div>
<script>
const WORDS = [
  { w:'ARCADE', h:'Classic place full of coin-op video games' },
  { w:'PUZZLE', h:'A brain-teasing game of logic or pieces' },
  { w:'TROPHY', h:'Golden prize awarded to a champion' },
  { w:'PIXEL', h:'Tiny square dot that makes up a retro screen' },
  { w:'JOYSTICK', h:'Classic lever used to steer arcade heroes' },
  { w:'CHAMPION', h:'Winner of the whole tournament' },
  { w:'CHECKMATE', h:'Winning final move in Chess' },
  { w:'ROCKET', h:'Fast vehicle that blasts into outer space' },
];
let idx = 0, guessed = new Set(), lives = 5, score = 0, over = false;
const wordEl = document.getElementById('word');
const hintEl = document.getElementById('hint');
const kbEl = document.getElementById('kb');
const msgEl = document.getElementById('msg');
const scoreEl = document.getElementById('score');
const livesEl = document.getElementById('lives');

function initWord(){
  const cur = WORDS[idx % WORDS.length];
  guessed = new Set([cur.w[0], cur.w[cur.w.length - 1]]);
  hintEl.textContent = 'Hint: ' + cur.h;
  render();
}

function render(){
  const cur = WORDS[idx % WORDS.length].w;
  wordEl.textContent = cur.split('').map(ch => guessed.has(ch) ? ch : '_').join(' ');
  scoreEl.textContent = 'Score: ' + score;
  livesEl.textContent = 'Lives: ' + '❤️'.repeat(Math.max(0, lives));
  kbEl.innerHTML = '';
  for (let c = 65; c <= 90; c++){
    const ch = String.fromCharCode(c);
    const b = document.createElement('button');
    b.className = 'key';
    b.textContent = ch;
    b.disabled = guessed.has(ch) || over;
    b.onclick = () => guess(ch);
    kbEl.appendChild(b);
  }
}

function guess(ch){
  if (over || guessed.has(ch)) return;
  guessed.add(ch);
  const cur = WORDS[idx % WORDS.length].w;
  if (cur.includes(ch)){
    score += 10;
    const solved = cur.split('').every(x => guessed.has(x));
    if (solved){
      score += 40;
      msgEl.textContent = '🎉 Solved ' + cur + '! +40 bonus!';
      window.parent.postMessage({ type: 'pixel-games:commentary', eventType: 'big-hit', context: cur }, '*');
      idx += 1;
      setTimeout(() => { if (!over) initWord(); }, 900);
    } else {
      msgEl.textContent = 'Nice! ' + ch + ' is in the word!';
    }
  } else {
    lives -= 1;
    msgEl.textContent = 'Oops, no ' + ch + '!';
    if (lives <= 0){
      over = true;
      msgEl.textContent = 'Game Over! Word was ' + cur + '. Score: ' + score;
    }
  }
  render();
}

window.addEventListener('keydown', e => {
  const k = e.key.toUpperCase();
  if (k.length === 1 && k >= 'A' && k <= 'Z') guess(k);
});

document.getElementById('reset').onclick = () => {
  idx = 0; lives = 5; score = 0; over = false;
  msgEl.textContent = 'Guess the missing letters!';
  initWord();
};

initWord();
</script>
</body>
</html>`;
}

function buildTypewriterGame(params: {
  title: string;
  accentColor: string;
  emoji: string;
}): string {
  const safeTitle = params.title.replace(/[<>&"']/g, '');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${safeTitle}</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;background:#0c0811;color:#fdf8ee;font-family:system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;padding:14px}
  .hud{display:flex;gap:14px;align-items:center;margin-bottom:12px;font-weight:700;font-size:14px;flex-wrap:wrap;justify-content:center}
  .badge{background:${params.accentColor};color:#0c0811;padding:4px 10px;border-radius:999px;font-size:12px}
  .paper{background:#1b1227;border:3px solid #ffb703;border-radius:16px;padding:22px;text-align:center;max-width:540px;width:96%}
  .target{font-family:ui-monospace,monospace;font-size:34px;font-weight:900;letter-spacing:4px;margin:10px 0}
  .done{color:#06d6a0}
  .rest{color:#fdf8ee}
  input{width:100%;max-width:340px;background:#0c0811;border:2px solid #ffb703;color:#fdf8ee;border-radius:10px;padding:10px 14px;font-size:18px;text-align:center;font-family:ui-monospace,monospace;outline:none}
  .msg{margin-top:12px;font-size:13px;color:#06d6a0;font-weight:700;min-height:18px}
  button{margin-top:10px;background:#ef233c;color:#fff;border:2px solid #fdf8ee;border-radius:8px;padding:7px 14px;font-weight:700;cursor:pointer}
</style>
</head>
<body>
  <div class="hud">
    <span class="badge">${params.emoji} ${safeTitle}</span>
    <span id="score">Score: 0</span>
    <span id="wpm">Words: 0</span>
    <span id="timer">Time: 45s</span>
  </div>
  <div class="paper">
    <div class="target" id="target">ARCADE</div>
    <input id="inp" type="text" placeholder="Type the word here..." autocomplete="off" autofocus />
    <div class="msg" id="msg">Type as fast as you can before the clock hits 0!</div>
    <button id="reset">Restart</button>
  </div>
<script>
const WORDS = ['ARCADE','TYPEWRITER','PIXEL','CHAMPION','KEYBOARD','ROCKET','TURBO','NEON','VICTORY','COMBO','SPEED','SHIBUYA','RALLY','CHESS','FLICK'];
let current = '', score = 0, words = 0, timeLeft = 45, over = false;
const targetEl = document.getElementById('target');
const inp = document.getElementById('inp');
const scoreEl = document.getElementById('score');
const wpmEl = document.getElementById('wpm');
const timerEl = document.getElementById('timer');
const msgEl = document.getElementById('msg');

function pickWord(){
  current = WORDS[Math.floor(Math.random()*WORDS.length)];
  inp.value = '';
  render();
}

function render(){
  const typed = inp.value.toUpperCase();
  let matchLen = 0;
  while (matchLen < typed.length && matchLen < current.length && typed[matchLen] === current[matchLen]) {
    matchLen++;
  }
  targetEl.innerHTML = '<span class="done">' + current.slice(0, matchLen) + '</span><span class="rest">' + current.slice(matchLen) + '</span>';
}

inp.addEventListener('input', () => {
  if (over) return;
  const val = inp.value.toUpperCase();
  render();
  if (val === current){
    words += 1;
    score += current.length * 5;
    scoreEl.textContent = 'Score: ' + score;
    wpmEl.textContent = 'Words: ' + words;
    msgEl.textContent = '⚡ Typed ' + current + '!';
    if (words % 3 === 0) {
      window.parent.postMessage({ type: 'pixel-games:commentary', eventType: 'big-hit', context: current }, '*');
    }
    pickWord();
  }
});

document.getElementById('reset').onclick = () => {
  score = 0; words = 0; timeLeft = 45; over = false;
  inp.disabled = false;
  scoreEl.textContent = 'Score: 0';
  wpmEl.textContent = 'Words: 0';
  timerEl.textContent = 'Time: 45s';
  msgEl.textContent = 'Type as fast as you can before the clock hits 0!';
  pickWord();
  inp.focus();
};

setInterval(() => {
  if (over) return;
  timeLeft -= 1;
  timerEl.textContent = 'Time: ' + timeLeft + 's';
  if (timeLeft <= 0){
    over = true;
    inp.disabled = true;
    msgEl.textContent = '⏰ Time up! Final Score: ' + score + ' (' + words + ' words)';
  }
}, 1000);

pickWord();
</script>
</body>
</html>`;
}

function buildHandCricketGame(params: {
  title: string;
  accentColor: string;
  emoji: string;
}): string {
  const safeTitle = params.title.replace(/[<>&"']/g, '');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${safeTitle}</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;background:#0c0811;color:#fdf8ee;font-family:system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;padding:14px}
  .hud{display:flex;gap:14px;align-items:center;margin-bottom:12px;font-weight:700;font-size:14px;flex-wrap:wrap;justify-content:center}
  .badge{background:${params.accentColor};color:#0c0811;padding:4px 10px;border-radius:999px;font-size:12px}
  .pitch{background:#1b1227;border:3px solid #ffb703;border-radius:16px;padding:20px;text-align:center;max-width:500px;width:96%}
  .hands{display:flex;justify-content:space-around;margin:14px 0;font-size:20px;font-weight:800}
  .hand-box{background:#261938;border:2px solid #3d2a56;border-radius:12px;padding:12px 18px;min-width:130px}
  .hand-val{font-size:34px;color:#ffb703;margin-top:4px}
  .btns{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin:14px 0}
  .run-btn{width:54px;height:54px;border-radius:12px;border:2px solid #fdf8ee;background:#261938;color:#fdf8ee;font-size:20px;font-weight:900;cursor:pointer}
  .run-btn:hover:not(:disabled){border-color:#06d6a0;background:#06d6a0;color:#0c0811}
  .run-btn:disabled{opacity:.35;cursor:not-allowed}
  .msg{font-size:14px;font-weight:700;color:#06d6a0;min-height:20px;margin-top:8px}
  .reset{margin-top:12px;background:#ef233c;color:#fff;border:2px solid #fdf8ee;border-radius:8px;padding:8px 16px;font-weight:700;cursor:pointer}
</style>
</head>
<body>
  <div class="hud">
    <span class="badge">${params.emoji} ${safeTitle}</span>
    <span id="innings">1st Innings: You Bat</span>
    <span id="score">You: 0/0</span>
    <span id="aiScore">AI: 0/0</span>
  </div>
  <div class="pitch">
    <div class="hands">
      <div class="hand-box"><div>Your Hand</div><div class="hand-val" id="youHand">-</div></div>
      <div class="hand-box"><div>AI Hand</div><div class="hand-val" id="aiHand">-</div></div>
    </div>
    <div class="btns" id="btns"></div>
    <div class="msg" id="msg">Pick 1, 2, 3, 4, or 6! Same number = OUT (1 wicket each)!</div>
    <button class="reset" id="reset">New Match</button>
  </div>
<script>
const RUNS = [1, 2, 3, 4, 6];
let phase = 'bat', you = 0, ai = 0, target = null, over = false;
const btnsEl = document.getElementById('btns');
const msgEl = document.getElementById('msg');

function render(){
  document.getElementById('innings').textContent = over ? 'Match Over' : (phase === 'bat' ? '1st Innings: You Bat' : '2nd Innings: You Bowl (Target ' + target + ')');
  document.getElementById('score').textContent = 'You: ' + you + (phase === 'bat' && !over ? '/0' : '/1');
  document.getElementById('aiScore').textContent = 'AI: ' + ai + (over && phase === 'bowl' && ai < target ? '/1' : '/0');
  btnsEl.innerHTML = '';
  for (const r of RUNS){
    const b = document.createElement('button');
    b.className = 'run-btn';
    b.textContent = String(r);
    b.disabled = over;
    b.onclick = () => playBall(r);
    btnsEl.appendChild(b);
  }
}

function playBall(pick){
  if (over) return;
  const aiPick = RUNS[Math.floor(Math.random()*RUNS.length)];
  document.getElementById('youHand').textContent = String(pick);
  document.getElementById('aiHand').textContent = String(aiPick);

  if (phase === 'bat'){
    if (pick === aiPick){
      target = you + 1;
      phase = 'bowl';
      msgEl.textContent = '💥 OUT! Both picked ' + pick + '! AI needs ' + target + ' to win.';
      window.parent.postMessage({ type: 'pixel-games:commentary', eventType: 'near-edge', context: 'wicket' }, '*');
    } else {
      you += pick;
      msgEl.textContent = pick === 6 ? '🔥 SIXER! +' + pick + ' runs!' : '+' + pick + ' runs!';
      if (pick >= 4) window.parent.postMessage({ type: 'pixel-games:commentary', eventType: 'big-hit', context: pick + ' runs' }, '*');
    }
  } else {
    if (pick === aiPick){
      over = true;
      msgEl.textContent = '🏆 BOWLED HIM! You win by ' + (target - 1 - ai) + ' runs!';
      window.parent.postMessage({ type: 'pixel-games:commentary', eventType: 'win', context: 'hand cricket' }, '*');
    } else {
      ai += aiPick;
      if (ai >= target){
        over = true;
        msgEl.textContent = '💥 AI chased ' + target + ' and won!';
        window.parent.postMessage({ type: 'pixel-games:commentary', eventType: 'loss', context: 'hand cricket' }, '*');
      } else {
        msgEl.textContent = 'AI scored ' + aiPick + '. Needs ' + (target - ai) + ' more!';
      }
    }
  }
  render();
}

document.getElementById('reset').onclick = () => {
  phase = 'bat'; you = 0; ai = 0; target = null; over = false;
  document.getElementById('youHand').textContent = '-';
  document.getElementById('aiHand').textContent = '-';
  msgEl.textContent = 'Pick 1, 2, 3, 4, or 6! Same number = OUT!';
  render();
};
render();
</script>
</body>
</html>`;
}

function buildMathChallengeGame(params: {
  title: string;
  accentColor: string;
  emoji: string;
}): string {
  const safeTitle = params.title.replace(/[<>&"']/g, '');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${safeTitle}</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;background:#0c0811;color:#fdf8ee;font-family:system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;padding:14px}
  .hud{display:flex;gap:14px;align-items:center;margin-bottom:12px;font-weight:700;font-size:14px;flex-wrap:wrap;justify-content:center}
  .badge{background:${params.accentColor};color:#0c0811;padding:4px 10px;border-radius:999px;font-size:12px}
  .card{background:#1b1227;border:3px solid #ffb703;border-radius:16px;padding:22px;text-align:center;max-width:460px;width:96%}
  .eq{font-size:38px;font-weight:900;color:#ffb703;margin:10px 0}
  .opts{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin:14px 0}
  .opt{background:#261938;border:2px solid #fdf8ee;color:#fdf8ee;border-radius:12px;padding:12px;font-size:20px;font-weight:800;cursor:pointer}
  .opt:hover:not(:disabled){border-color:#06d6a0;background:#06d6a0;color:#0c0811}
  .msg{font-size:13px;font-weight:700;color:#06d6a0;min-height:18px}
  .reset{margin-top:10px;background:#ef233c;color:#fff;border:2px solid #fdf8ee;border-radius:8px;padding:8px 16px;font-weight:700;cursor:pointer}
</style>
</head>
<body>
  <div class="hud">
    <span class="badge">${params.emoji} ${safeTitle}</span>
    <span id="score">Score: 0</span>
    <span id="timer">Time: 7s</span>
  </div>
  <div class="card">
    <div class="eq" id="eq">2 + 2 = ?</div>
    <div class="opts" id="opts"></div>
    <div class="msg" id="msg">Solve +, −, ×, ÷ before the 7s timer hits 0!</div>
    <button class="reset" id="reset">Restart</button>
  </div>
<script>
let score = 0, timeLeft = 7, answer = 0, over = false;
const eqEl = document.getElementById('eq');
const optsEl = document.getElementById('opts');
const msgEl = document.getElementById('msg');

function nextQ(){
  const ops = ['+', '-', '*', '/'];
  const op = ops[Math.floor(Math.random()*ops.length)];
  let a = 2 + Math.floor(Math.random()*12);
  let b = 2 + Math.floor(Math.random()*10);
  if (op === '/'){ a = a * b; }
  answer = op === '+' ? a + b : op === '-' ? a - b : op === '*' ? a * b : a / b;
  const sym = op === '*' ? '×' : op === '/' ? '÷' : op;
  eqEl.textContent = a + ' ' + sym + ' ' + b + ' = ?';

  const choices = new Set([answer]);
  while (choices.size < 4){
    choices.add(answer + Math.floor(Math.random()*9) - 4);
  }
  const arr = Array.from(choices).sort(() => Math.random() - 0.5);
  optsEl.innerHTML = '';
  arr.forEach(val => {
    const btn = document.createElement('button');
    btn.className = 'opt';
    btn.textContent = String(val);
    btn.disabled = over;
    btn.onclick = () => pick(val);
    optsEl.appendChild(btn);
  });
}

function pick(val){
  if (over) return;
  if (val === answer){
    score += 15;
    timeLeft = 7;
    document.getElementById('score').textContent = 'Score: ' + score;
    document.getElementById('timer').textContent = 'Time: 7s';
    msgEl.textContent = '⚡ Correct! +15 pts & timer reset!';
    if (score % 45 === 0) window.parent.postMessage({ type: 'pixel-games:commentary', eventType: 'big-hit', context: 'math streak' }, '*');
    nextQ();
  } else {
    over = true;
    msgEl.textContent = '💥 Wrong! Answer was ' + answer + '. Final Score: ' + score;
    nextQ();
  }
}

document.getElementById('reset').onclick = () => {
  score = 0; timeLeft = 7; over = false;
  document.getElementById('score').textContent = 'Score: 0';
  document.getElementById('timer').textContent = 'Time: 7s';
  msgEl.textContent = 'Solve +, −, ×, ÷ before the 7s timer hits 0!';
  nextQ();
};

setInterval(() => {
  if (over) return;
  timeLeft -= 1;
  document.getElementById('timer').textContent = 'Time: ' + timeLeft + 's';
  if (timeLeft <= 0){
    over = true;
    msgEl.textContent = '⏰ Time up! Final Score: ' + score;
    nextQ();
  }
}, 1000);

nextQ();
</script>
</body>
</html>`;
}

function buildBuiltinHtmlGame(params: {
  prompt: string;
  title: string;
  category: GameCategory;
  accentColor: string;
  emoji: string;
}): string {
  const lower = params.prompt.toLowerCase();
  if (/math|add|sub|multiply|divide|arithmetic|equation/.test(lower)) {
    return buildMathChallengeGame(params);
  }
  if (/cricket|wicket|bat|bowl|sixer|runs/.test(lower)) {
    return buildHandCricketGame(params);
  }
  if (/type|typing|typewriter|keyboard|wpm/.test(lower)) {
    return buildTypewriterGame(params);
  }
  if (/spell|word|hangman|guess|vocab|letter/.test(lower)) {
    return buildSpellingBeeGame(params);
  }
  if (/cross|road|frogger|traffic|highway|street|bridge/.test(lower)) {
    return buildCrossingGame(params);
  }
  if (/ludo|dice|board|snakes|monopoly|token/.test(lower)) {
    return buildLudoBoardGame(params);
  }
  if (/pack|bag|backpack|school|luggage|organi|box|inventory|puzzle/.test(lower)) {
    return buildPackingPuzzleGame(params);
  }
  const safeTitle = params.title.replace(/[<>&"']/g, '');
  const isSports = params.category === 'sports';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${safeTitle}</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;background:#0c0811;color:#fdf8ee;font-family:system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;overflow:hidden}
  .hud{display:flex;gap:18px;align-items:center;margin-bottom:8px;font-weight:700;font-size:15px}
  .badge{background:${params.accentColor};color:#0c0811;padding:3px 10px;border-radius:999px;font-size:12px;text-transform:uppercase}
  canvas{border:3px solid ${params.accentColor};border-radius:12px;background:#160f20;max-width:96vw;height:auto;touch-action:none;cursor:crosshair}
  button{margin-top:8px;background:#ef233c;color:#fff;border:2px solid #fdf8ee;border-radius:8px;padding:7px 14px;font-weight:700;cursor:pointer}
</style>
</head>
<body>
  <div class="hud">
    <span class="badge">${params.emoji} ${safeTitle}</span>
    <span id="score">Score: 0</span>
    <span id="lives">${isSports ? 'Misses Left: 5' : 'Shield: 3'}</span>
  </div>
  <canvas id="c" width="700" height="400"></canvas>
  <button id="restart" style="display:none">Play Again</button>
<script>
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const livesEl = document.getElementById('lives');
const restartBtn = document.getElementById('restart');
const isSports = ${isSports ? 'true' : 'false'};
let px = 350, py = 355, score = 0, lives = isSports ? 5 : 3, over = false;
let items = [], keys = {};

function reset(){
  px = 350; score = 0; lives = isSports ? 5 : 3; over = false; items = [];
  restartBtn.style.display = 'none';
  scoreEl.textContent = 'Score: 0';
  livesEl.textContent = (isSports ? 'Misses Left: ' : 'Shield: ') + lives;
}
restartBtn.onclick = reset;

window.addEventListener('keydown', e => keys[e.key] = true);
window.addEventListener('keyup', e => keys[e.key] = false);
canvas.addEventListener('pointermove', e => {
  const r = canvas.getBoundingClientRect();
  px = ((e.clientX - r.left) / r.width) * canvas.width;
});

function spawn(){
  if (over) return;
  const good = isSports ? true : Math.random() < 0.35;
  items.push({
    x: 24 + Math.random() * (canvas.width - 48),
    y: -18,
    vy: 2.6 + Math.random() * 2.4 + Math.min(3, score * 0.04),
    r: good ? 14 : 16,
    good
  });
}
setInterval(spawn, 520);

function loop(){
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (keys['ArrowLeft'] || keys['a'] || keys['A']) px -= 7;
  if (keys['ArrowRight'] || keys['d'] || keys['D']) px += 7;
  px = Math.max(42, Math.min(canvas.width - 42, px));

  // Player paddle / ship
  ctx.fillStyle = '${params.accentColor}';
  ctx.beginPath();
  ctx.roundRect(px - 42, py - 10, 84, 20, 10);
  ctx.fill();

  for (let i = items.length - 1; i >= 0; i--){
    if (over) break;
    const it = items[i];
    it.y += it.vy;
    ctx.fillStyle = it.good ? '#06d6a0' : '#ef233c';
    ctx.beginPath();
    ctx.arc(it.x, it.y, it.r, 0, Math.PI * 2);
    ctx.fill();

    if (Math.abs(it.x - px) < 46 + it.r && Math.abs(it.y - py) < 14 + it.r){
      if (it.good){
        score += 10;
      } else {
        lives = Math.max(0, lives - 1);
      }
      items.splice(i, 1);
      scoreEl.textContent = 'Score: ' + score;
      livesEl.textContent = (isSports ? 'Misses Left: ' : 'Shield: ') + lives;
      if (lives <= 0) { over = true; restartBtn.style.display = 'inline-block'; }
      continue;
    }

    if (it.y > canvas.height + 20){
      if (isSports && it.good){
        lives = Math.max(0, lives - 1);
        livesEl.textContent = 'Misses Left: ' + lives;
        if (lives <= 0) { over = true; restartBtn.style.display = 'inline-block'; }
      } else if (!isSports && !it.good) {
        score += 2;
        scoreEl.textContent = 'Score: ' + score;
      }
      items.splice(i, 1);
    }
  }

  if (over){
    ctx.fillStyle = 'rgba(12,8,17,0.78)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#ffb703';
    ctx.font = 'bold 34px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('GAME OVER — SCORE ' + score, canvas.width / 2, canvas.height / 2);
  }
  requestAnimationFrame(loop);
}
loop();
</script>
</body>
</html>`;
}

function inferCategoryFromPrompt(prompt: string): {
  category: GameCategory;
  emoji: string;
  accentColor: string;
} {
  const lower = prompt.toLowerCase();
  if (/soccer|football|tennis|basket|goal|catch|hockey|cricket|ping|ball|sport|golf|baseball/.test(lower)) {
    return { category: 'sports', emoji: '⚽', accentColor: '#06d6a0' };
  }
  if (/type|typing|typewriter|keyboard|wpm/.test(lower)) {
    return { category: 'puzzle', emoji: '⌨️', accentColor: '#38bdf8' };
  }
  if (/spell|word|hangman|guess|vocab|letter/.test(lower)) {
    return { category: 'puzzle', emoji: '🐝', accentColor: '#ffb703' };
  }
  if (/pack|bag|backpack|school|luggage|organi|puzzle|match|tetris|sudoku|maze|riddle|logic|brain/.test(lower)) {
    return {
      category: 'puzzle',
      emoji: /bag|backpack|school/.test(lower) ? '🎒' : '🧩',
      accentColor: '#a78bfa',
    };
  }
  if (/race|racing|car|drift|speed|track|rally|bike|formula/.test(lower)) {
    return { category: 'racing', emoji: '🏎️', accentColor: '#ff6b9d' };
  }
  if (/strategy|chess|tower|defense|empire|tactic|card|deck/.test(lower)) {
    return { category: 'strategy', emoji: '🧠', accentColor: '#38bdf8' };
  }
  if (/shoot|space|laser|alien|blaster|bullet|galaxy|asteroid/.test(lower)) {
    return { category: 'shooter', emoji: '🚀', accentColor: '#ef233c' };
  }
  if (/rhythm|music|beat|dance|piano|drum/.test(lower)) {
    return { category: 'rhythm', emoji: '🎵', accentColor: '#f472b6' };
  }
  if (/platform|jump|run|runner|climb/.test(lower)) {
    return { category: 'platformer', emoji: '🏃', accentColor: '#fb923c' };
  }
  if (/type|typing|typewriter|keyboard|wpm/.test(lower)) {
    return { category: 'puzzle', emoji: '⌨️', accentColor: '#38bdf8' };
  }
  return { category: 'action', emoji: '⚡', accentColor: '#ffb703' };
}

export async function generatePlayableGame(
  prompt: string,
): Promise<GeneratedGameResult> {
  const cleanPrompt = prompt.trim() || 'Neon arcade dodge challenge';

  if (TOO_BIG_PATTERN.test(cleanPrompt)) {
    return {
      title: 'Under Construction',
      description:
        'This large-scale game concept is under construction and will be featured in a future update.',
      rules:
        'Try a focused 2D arcade, puzzle, board, or sports prompt for instant browser play!',
      category: 'action',
      thumbnailEmoji: '🚧',
      accentColor: '#ffb703',
      htmlCode: '',
      source: 'builtin',
      underConstruction: true,
      message:
        '🚧 Under Construction: This game is too large for the current prototype and will be featured in a future update. Try a focused 2D game idea!',
    };
  }

  const inferred = inferCategoryFromPrompt(cleanPrompt);

  const llm = await callOpenAiCompatible(
    `You are an expert 2D browser game builder for Pixel Games (like Pen Fight, Table Tennis, and Chess).
Build a COMPLETE, genuinely fun, bug-free, self-contained HTML5 game tailored specifically to the user's prompt.
Style it in our dark lacquer arcade theme: background #0c0811, card #1b1227, gold #ffb703 borders, crimson #ef233c buttons, jade #06d6a0 highlights, cream #fdf8ee text, top HUD scoreboard, interactive controls (mouse/touch + keyboard), and a Play Again / Reset button.

Reply in this EXACT format (no markdown fences around the whole reply):
TITLE: <short game title>
CATEGORY: <single lowercase word like action, sports, puzzle, board, racing, strategy, shooter, rhythm>
EMOJI: <1 emoji>
COLOR: <#hex color>
DESCRIPTION: <1 sentence under 150 chars>
RULES: <1 sentence under 200 chars>
---HTML---
<!doctype html>
<html lang="en">
...complete playable game...
</html>`,
    `Create a real, playable 2D browser game for this prompt: ${cleanPrompt}`,
    2200,
  );

  let fallbackReason = llm.error;
  if (llm.text) {
    // 1. Try delimited ---HTML--- format (most reliable, no JSON escaping bugs)
    const htmlMarkerIdx = llm.text.indexOf('---HTML---');
    if (htmlMarkerIdx !== -1) {
      const headerPart = llm.text.slice(0, htmlMarkerIdx);
      const rawHtml = llm.text
        .slice(htmlMarkerIdx + '---HTML---'.length)
        .replace(/^```html\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```\s*$/i, '')
        .trim();

      const getField = (key: string): string => {
        const m = headerPart.match(new RegExp(`^${key}:\\s*(.+)$`, 'im'));
        return m ? m[1].trim() : '';
      };

      if (
        rawHtml.toLowerCase().includes('<script') &&
        rawHtml.toLowerCase().includes('</html>')
      ) {
        const catRaw = getField('CATEGORY')
          .toLowerCase()
          .replace(/[^a-z0-9-]+/g, '-')
          .replace(/^-|-$/g, '')
          .slice(0, 24);
        return {
          title: (getField('TITLE') || cleanPrompt).slice(0, 60),
          description: (
            getField('DESCRIPTION') ||
            `Playable ${cleanPrompt} generated by AI.`
          ).slice(0, 200),
          rules: (
            getField('RULES') || 'Use mouse or keyboard controls to play!'
          ).slice(0, 260),
          category: catRaw || inferred.category,
          thumbnailEmoji: getField('EMOJI').slice(0, 4) || inferred.emoji,
          accentColor: /^#[0-9a-f]{6}$/i.test(getField('COLOR'))
            ? getField('COLOR')
            : inferred.accentColor,
          htmlCode: rawHtml,
          source: 'llm',
        };
      }
    }

    // 2. Fallback: try JSON format or raw HTML if model ignored delimiter
    try {
      const start = llm.text.indexOf('{');
      const end = llm.text.lastIndexOf('}');
      const cleaned =
        start !== -1 && end > start
          ? llm.text.slice(start, end + 1)
          : llm.text.trim();
      const parsed = JSON.parse(cleaned) as Partial<GeneratedGameResult>;
      if (
        parsed.title &&
        parsed.description &&
        parsed.htmlCode &&
        (parsed.htmlCode.toLowerCase().includes('<canvas') ||
          parsed.htmlCode.toLowerCase().includes('<script'))
      ) {
        const cleanCat =
          parsed.category
            ?.trim()
            .toLowerCase()
            .replace(/[^a-z0-9-]+/g, '-')
            .replace(/^-|-$/g, '')
            .slice(0, 24) || inferred.category;
        return {
          title: parsed.title.slice(0, 60),
          description: parsed.description.slice(0, 200),
          rules: (parsed.rules || 'Use mouse or arrow keys to play!').slice(
            0,
            260,
          ),
          category: cleanCat,
          thumbnailEmoji: parsed.thumbnailEmoji?.slice(0, 4) || inferred.emoji,
          accentColor: parsed.accentColor || inferred.accentColor,
          htmlCode: parsed.htmlCode,
          source: 'llm',
        };
      }
      fallbackReason = 'LLM response missing complete HTML game';
    } catch {
      fallbackReason = 'LLM output format could not be parsed';
    }
  }

  const meta = await assistCreatorMetadata(cleanPrompt);
  const htmlCode = buildBuiltinHtmlGame({
    prompt: cleanPrompt,
    title: meta.title,
    category: inferred.category,
    accentColor: inferred.accentColor,
    emoji: inferred.emoji,
  });

  const isCricket = /cricket|wicket|bat|bowl|sixer|runs/.test(
    cleanPrompt.toLowerCase(),
  );
  const isTypewriter = /type|typing|typewriter|keyboard|wpm/.test(
    cleanPrompt.toLowerCase(),
  );
  const isLudo = /ludo|dice|board|snakes|monopoly|token/.test(
    cleanPrompt.toLowerCase(),
  );
  const isPacking = /pack|bag|backpack|school|luggage|organi|box|inventory/.test(
    cleanPrompt.toLowerCase(),
  );

  return {
    title: meta.title,
    description: meta.description,
    rules: isCricket
      ? 'Pick 1, 2, 3, 4, or 6 to bat! Same number as AI = OUT (1 wicket each). Defend your target in the 2nd innings!'
      : isTypewriter
        ? 'Type each displayed word as fast as you can on your keyboard before the 45-second timer runs out!'
        : isLudo
          ? 'Click Roll Dice to race your red token to square 27! Roll a 6 for a bonus roll, and land on AI to send it back to Start.'
          : isPacking
            ? 'Select each school item from the tray and click an open pocket in your backpack before the school bus timer runs out!'
            : inferred.category === 'sports'
              ? 'Move with your Mouse or Arrow Left/Right (A/D) to catch every incoming ball before it drops!'
              : 'Move with your Mouse or Arrow Left/Right (A/D) to score points and beat the high score!',
    category: isLudo ? 'board' : inferred.category,
    thumbnailEmoji: isCricket ? '🏏' : isLudo ? '🎲' : inferred.emoji,
    accentColor: inferred.accentColor,
    htmlCode,
    source: 'builtin',
    message: fallbackReason
      ? `Arcade Engine fallback (${fallbackReason})`
      : undefined,
  };
}

export async function refinePlayableGame(
  currentHtml: string,
  instruction: string,
): Promise<{ htmlCode: string; source: 'llm' | 'builtin'; message?: string }> {
  const cleanInst = instruction.trim();
  if (!cleanInst || !currentHtml.trim()) {
    return { htmlCode: currentHtml, source: 'builtin' };
  }

  const llm = await callOpenAiCompatible(
    'You are an expert 2D HTML5 game developer. Modify the provided single-file HTML5 game according to the user instruction. Return ONLY the complete updated <!doctype html>...</html> code with no markdown fences.',
    `Instruction: ${cleanInst}\n\nCurrent HTML:\n${currentHtml.slice(0, 12000)}`,
    2200,
  );

  if (llm.text) {
    const cleaned = llm.text
      .replace(/^```html\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```\s*$/i, '')
      .trim();
    if (
      cleaned.toLowerCase().includes('<script') &&
      cleaned.toLowerCase().includes('</html>')
    ) {
      return { htmlCode: cleaned, source: 'llm' };
    }
  }

  return {
    htmlCode: currentHtml,
    source: 'builtin',
    message: llm.error
      ? `Could not refine via LLM (${llm.error}); you can edit the code directly in the Code tab.`
      : 'Edit the code directly in the Code tab.',
  };
}
