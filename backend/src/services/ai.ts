import { CreatorAssistResult, ModerationResult } from '../types.js';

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
