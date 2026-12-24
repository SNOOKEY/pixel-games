import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createApp } from '../src/app.ts';
import { LocalJsonStore } from '../src/db/store.ts';
import {
  assistCreatorMetadata,
  generateCommentary,
  generatePlayableGame,
  moderateSubmission,
} from '../src/services/ai.ts';

test('AI moderation blocks unsafe URLs and banned terms', async () => {
  const badUrl = await moderateSubmission({
    title: 'Cool Game',
    description: 'Fun arcade game for everyone',
    rules: 'Use arrow keys',
    playUrl: 'javascript:alert(1)',
  });
  assert.equal(badUrl.approved, false);

  const badTerm = await moderateSubmission({
    title: 'Free Casino Hack',
    description: 'Win big prizes now',
    rules: 'Click fast',
    playUrl: 'https://example.com/game',
  });
  assert.equal(badTerm.approved, false);

  const good = await moderateSubmission({
    title: 'Pixel Runner',
    description: 'Jump over obstacles in retro style.',
    rules: 'Press space to jump.',
    playUrl: 'https://example.com/pixel-runner',
  });
  assert.equal(good.approved, true);
});

test('AI commentary and creator assistant return valid outputs', async () => {
  const comm = await generateCommentary('pen-fight', 'knockoff');
  assert.ok(comm.line.length > 5);

  const meta = await assistCreatorMetadata('space asteroid dodger');
  assert.ok(meta.title.length > 0);
  assert.ok(meta.description.length > 10);
  assert.ok(meta.rules.length > 10);

  const aiSport = await generatePlayableGame('fast soccer ball catcher');
  assert.equal(aiSport.category, 'sports');
  assert.ok(aiSport.htmlCode.includes('<canvas'));

  const aiPacking = await generatePlayableGame('school bag packaging game');
  assert.equal(aiPacking.category, 'puzzle');
  assert.ok(aiPacking.htmlCode.includes('Math Book'));
  assert.ok(aiPacking.htmlCode.includes('Pencil Case'));

  const aiLudo = await generatePlayableGame('ludo game');
  assert.equal(aiLudo.category, 'board');
  assert.ok(aiLudo.htmlCode.includes('Roll Dice'));

  const aiSpell = await generatePlayableGame('build a spellbee game');
  assert.equal(aiSpell.category, 'puzzle');
  assert.ok(aiSpell.htmlCode.includes('ARCADE'));
  assert.ok(aiSpell.htmlCode.includes('Guess the missing letters'));

  const aiType = await generatePlayableGame('typewriter speed game');
  assert.equal(aiType.category, 'puzzle');
  assert.ok(aiType.htmlCode.includes('TYPEWRITER'));

  const aiCricket = await generatePlayableGame('hand cricket game with 1,2,3,4,6 and 1 wicket');
  assert.equal(aiCricket.category, 'sports');
  assert.ok(aiCricket.htmlCode.includes('1st Innings'));

  const tooBig = await generatePlayableGame('3D open world GTA battle royale');
  assert.equal(tooBig.underConstruction, true);
  assert.equal(tooBig.htmlCode, '');
});

test('API end-to-end: health, guest auth, games feed, publish, and scores', async () => {
  const tmpFile = path.join(os.tmpdir(), `pixel-games-test-${Date.now()}.json`);
  const store = new LocalJsonStore(tmpFile);
  await store.init();
  const app = createApp(store);

  const server = app.listen(0);
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);

    const guestRes = await fetch(`${baseUrl}/api/auth/guest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'Tester' }),
    });
    assert.equal(guestRes.status, 200);
    const guestJson = (await guestRes.json()) as {
      token: string;
      user: { username: string };
    };
    assert.equal(guestJson.user.username, 'Tester');

    const gamesRes = await fetch(`${baseUrl}/api/games`);
    assert.equal(gamesRes.status, 200);
    const gamesJson = (await gamesRes.json()) as {
      games: Array<{ slug: string }>;
    };
    assert.ok(gamesJson.games.some((g) => g.slug === 'pen-fight'));
    assert.ok(gamesJson.games.some((g) => g.slug === 'table-tennis'));

    const pubRes = await fetch(`${baseUrl}/api/games`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${guestJson.token}`,
      },
      body: JSON.stringify({
        title: 'Neon Hopper',
        description: 'Hop across neon tiles before they vanish.',
        rules: 'Use WASD to hop.',
        playUrl: 'https://example.com/neon-hopper',
      }),
    });
    assert.equal(pubRes.status, 201);

    const scoreRes = await fetch(`${baseUrl}/api/scores/pen-fight`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${guestJson.token}`,
      },
      body: JSON.stringify({
        score: 450,
        difficulty: 'hard',
        outcome: 'win',
      }),
    });
    assert.equal(scoreRes.status, 201);
    const scoreJson = (await scoreRes.json()) as {
      leaderboard: Array<{ score: number; username: string }>;
    };
    assert.equal(scoreJson.leaderboard[0].username, 'Tester');
    assert.equal(scoreJson.leaderboard[0].score, 450);

    // Non-admin cannot delete a game
    const pubJson = (await pubRes.json()) as { game: { id: string } };
    const forbiddenDel = await fetch(`${baseUrl}/api/games/${pubJson.game.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${guestJson.token}` },
    });
    assert.equal(forbiddenDel.status, 403);

    // Admin login, edit, and delete
    const adminLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin@pixelgames.local',
        password: 'Admin@1234',
      }),
    });
    assert.equal(adminLoginRes.status, 200);
    const adminJson = (await adminLoginRes.json()) as {
      token: string;
      user: { role: string };
    };
    assert.equal(adminJson.user.role, 'admin');

    const patchRes = await fetch(`${baseUrl}/api/games/${pubJson.game.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminJson.token}`,
      },
      body: JSON.stringify({ title: 'Neon Hopper Pro' }),
    });
    assert.equal(patchRes.status, 200);

    const delRes = await fetch(`${baseUrl}/api/games/${pubJson.game.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminJson.token}` },
    });
    assert.equal(delRes.status, 200);
  } finally {
    server.close();
    if (fs.existsSync(tmpFile)) {
      fs.unlinkSync(tmpFile);
    }
  }
});
