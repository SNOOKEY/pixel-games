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
    'CRACK! That pen just saw its life flash before its cap!',
    'Pure classroom physics—no mercy on the wooden desk!',
    'What a flick! That ink cartridge is rattled!',
  ],
  'pen-fight:knockoff': [
    'DOWN IT GOES! Straight off the edge of the desk!',
    'Gravity: 1. Opponent pen: 0.',
    'Clean sweep! Somebody call the hall monitor!',
  ],
  'pen-fight:near-edge': [
    'Teetering on the cliff! One sneeze and it is over!',
    'Living on the edge—literally hanging by the clip!',
  ],
  'pen-fight:win': [
    'Undisputed Desk Champion! Pack up your pencil case!',
    'Victory! That flick belongs in the classroom hall of fame.',
  ],
  'pen-fight:loss': [
    'Out-flicked! Time to practice your wrist spin.',
    'The AI sends your pen packing. Rematch?',
  ],
  'table-tennis:score-player': [
    'Whipped past the paddle! Unreturnable angle!',
    'Ping, pong, GONE! Clinical placement!',
    'That spin had the AI guessing!',
  ],
  'table-tennis:score-ai': [
    'AI reads the bounce like a book!',
    'Too fast on the counter—stay sharp!',
    'Corner pocket! The robot has warm-up complete.',
  ],
  'table-tennis:rally': [
    'Blistering rally! Both paddles are smoking!',
    'Back and forth at lightspeed—who blinks first?',
  ],
  'table-tennis:win': [
    'Match point converted! Total table domination!',
    'Game, set, paddle drop! Clean win.',
  ],
  'table-tennis:loss': [
    'The AI takes this set. Dial up your angles!',
    'Close! One more spin serve and you have got it.',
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
    'You are an energetic, playful 2D arcade commentator. Reply with ONE punchy, family-friendly one-liner (max 16 words).',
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
