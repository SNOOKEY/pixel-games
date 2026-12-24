import { CreatorAssistResult, GameCategory, ModerationResult } from '../types.js';

export interface GeneratedGameResult {
  title: string;
  description: string;
  rules: string;
  category: GameCategory;
  thumbnailEmoji: string;
  accentColor: string;
  htmlCode: string;
  source: 'llm' | 'builtin';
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
): Promise<string | null> {
  const apiKey = process.env.AI_API_KEY?.trim();
  if (!apiKey) return null;

  const model = process.env.AI_MODEL?.trim() || 'gpt-4o-mini';
  const baseUrl =
    process.env.AI_BASE_URL?.trim() || 'https://api.openai.com/v1';

  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.7,
        max_tokens: 180,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    return json.choices?.[0]?.message?.content?.trim() ?? null;
  } catch {
    return null;
  }
}

export async function generateCommentary(
  gameSlug: string,
  eventType: string,
  context?: string,
): Promise<{ line: string; source: 'llm' | 'builtin' }> {
  const llmText = await callOpenAiCompatible(
    'You are an electrifying, catchy, hooky English esports arcade caster. Reply with ONE punchy, memorable one-liner (max 14 words) that sounds great spoken aloud.',
    `Game: ${gameSlug}. Event: ${eventType}. Details: ${context ?? 'none'}.`,
  );
  if (llmText) {
    return { line: llmText.replace(/^"|"$/g, ''), source: 'llm' };
  }

  const key = `${gameSlug}:${eventType}`;
  const pool = COMMENTARY_LINES[key] ?? [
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
  const llmText = await callOpenAiCompatible(
    'You help indie game creators write arcade game metadata. Return strict JSON with keys: title, description (max 160 chars), rules (max 220 chars).',
    `Game idea: ${cleanIdea}. Preferred title: ${preferredTitle ?? 'none'}.`,
  );

  if (llmText) {
    try {
      const parsed = JSON.parse(llmText) as Partial<CreatorAssistResult>;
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

  if (llmCheck && llmCheck.toUpperCase().startsWith('REJECT:')) {
    const reason = llmCheck.slice(7).trim() || 'Flagged by AI moderator.';
    return { approved: false, reason, flags: [reason] };
  }

  return {
    approved: true,
    reason: 'Passed safety and quality checks.',
    flags: [],
  };
}

function buildBuiltinHtmlGame(params: {
  title: string;
  category: GameCategory;
  accentColor: string;
  emoji: string;
}): string {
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
        lives -= 1;
      }
      items.splice(i, 1);
      scoreEl.textContent = 'Score: ' + score;
      livesEl.textContent = (isSports ? 'Misses Left: ' : 'Shield: ') + lives;
      if (lives <= 0) { over = true; restartBtn.style.display = 'inline-block'; }
      continue;
    }

    if (it.y > canvas.height + 20){
      if (isSports && it.good){
        lives -= 1;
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
  if (/puzzle|match|tetris|sudoku|word|maze|riddle|logic|brain/.test(lower)) {
    return { category: 'puzzle', emoji: '🧩', accentColor: '#a78bfa' };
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
  return { category: 'action', emoji: '⚡', accentColor: '#ffb703' };
}

export async function generatePlayableGame(
  prompt: string,
): Promise<GeneratedGameResult> {
  const cleanPrompt = prompt.trim() || 'Neon arcade dodge challenge';
  const inferred = inferCategoryFromPrompt(cleanPrompt);

  const llmRaw = await callOpenAiCompatible(
    'You are an HTML5 Canvas 2D game generator. Return ONLY valid JSON with keys: title, description (max 150 chars), rules (max 200 chars), category (single lowercase word like action, sports, puzzle, racing, strategy, shooter, rhythm, platformer — create a fitting new 1-word category if needed), thumbnailEmoji (1 emoji), accentColor (hex like #ffb703), htmlCode (complete self-contained single-file <!doctype html> HTML5 Canvas game with keyboard/mouse controls and score).',
    `Build a fun, fast 2D browser game for this prompt: ${cleanPrompt}`,
  );

  if (llmRaw) {
    try {
      const cleaned = llmRaw
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```$/i, '')
        .trim();
      const parsed = JSON.parse(cleaned) as Partial<GeneratedGameResult>;
      if (
        parsed.title &&
        parsed.description &&
        parsed.htmlCode &&
        parsed.htmlCode.toLowerCase().includes('<canvas')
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
    } catch {
      // Fall back to deterministic playable game generator
    }
  }

  const meta = await assistCreatorMetadata(cleanPrompt);
  const htmlCode = buildBuiltinHtmlGame({
    title: meta.title,
    category: inferred.category,
    accentColor: inferred.accentColor,
    emoji: inferred.emoji,
  });

  return {
    title: meta.title,
    description: meta.description,
    rules:
      inferred.category === 'sports'
        ? 'Move with your Mouse or Arrow Left/Right (A/D) to catch every incoming ball before it drops!'
        : 'Move with your Mouse or Arrow Left/Right (A/D) to dodge red hazards and collect green power orbs!',
    category: inferred.category,
    thumbnailEmoji: inferred.emoji,
    accentColor: inferred.accentColor,
    htmlCode,
    source: 'builtin',
  };
}
