class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;
  public musicEnabled = true;
  public voiceEnabled = true;

  private musicTimer: number | null = null;
  private musicStep = 0;
  private activeSong: string | null = null;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private speechQueueTimer: number | null = null;

  speakCommentary(text: string, eventType = 'default'): string | null {
    if (
      this.muted ||
      !this.voiceEnabled ||
      typeof window === 'undefined' ||
      !('speechSynthesis' in window)
    ) {
      return null;
    }
    try {
      this.stopVoice();
      const packs = [
        {
          label: 'Ana-Style',
          basePitch: 1.15,
          baseRate: 1.01,
          keywords: [
            'natural',
            'aria',
            'jenny',
            'samantha',
            'victoria',
            'karen',
            'zira',
            'google us english',
            'female',
          ],
        },
        {
          label: 'Weeknd-Style',
          basePitch: 0.9,
          baseRate: 0.97,
          keywords: [
            'natural',
            'guy',
            'ryan',
            'daniel',
            'alex',
            'david',
            'mark',
            'google uk english male',
            'male',
          ],
        },
      ] as const;

      // Situation-based pitch & energy adjustments
      const moodMap: Record<string, { pitchDelta: number; rateDelta: number; pauseMs: number }> = {
        win: { pitchDelta: 0.14, rateDelta: 0.1, pauseMs: 130 },
        knockoff: { pitchDelta: 0.13, rateDelta: 0.08, pauseMs: 150 },
        'big-hit': { pitchDelta: 0.09, rateDelta: 0.08, pauseMs: 120 },
        'score-player': { pitchDelta: 0.1, rateDelta: 0.07, pauseMs: 120 },
        rally: { pitchDelta: 0.07, rateDelta: 0.05, pauseMs: 110 },
        'near-edge': { pitchDelta: 0.06, rateDelta: -0.04, pauseMs: 220 },
        'score-ai': { pitchDelta: -0.05, rateDelta: -0.02, pauseMs: 160 },
        loss: { pitchDelta: -0.09, rateDelta: -0.06, pauseMs: 200 },
      };
      const mood = moodMap[eventType] ?? { pitchDelta: 0.03, rateDelta: 0.02, pauseMs: 140 };

      const pack = packs[Math.floor(Math.random() * packs.length)];
      const voices = window.speechSynthesis
        .getVoices()
        .filter((v) => v.lang.startsWith('en'));

      // Prefer Natural/Google voices first for human-like delivery
      const matchedVoice =
        voices.find(
          (v) =>
            (v.name.toLowerCase().includes('natural') ||
              v.name.toLowerCase().includes('google')) &&
            pack.keywords.some((kw) => v.name.toLowerCase().includes(kw)),
        ) ??
        voices.find((v) =>
          pack.keywords.some((kw) => v.name.toLowerCase().includes(kw)),
        ) ??
        voices[0];

      // Split into natural phrases for human pauses & pitch variation
      const rawChunks = text
        .split(/(?<=[!?—.,])\s+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const chunks = rawChunks.length > 0 ? rawChunks : [text];

      const speakChunk = (index: number) => {
        if (index >= chunks.length || this.muted || !this.voiceEnabled) return;
        const chunk = chunks[index];
        const isExcited = chunk.includes('!') || index === 0;
        const utterance = new SpeechSynthesisUtterance(chunk);
        utterance.lang = 'en-US';
        utterance.pitch = Math.max(
          0.65,
          Math.min(1.5, pack.basePitch + mood.pitchDelta + (isExcited ? 0.06 : -0.03)),
        );
        utterance.rate = Math.max(
          0.8,
          Math.min(1.28, pack.baseRate + mood.rateDelta + (index === 0 ? 0.03 : 0)),
        );
        utterance.volume = 0.94;
        if (matchedVoice) {
          utterance.voice = matchedVoice;
        }
        utterance.onend = () => {
          if (index + 1 < chunks.length) {
            this.speechQueueTimer = window.setTimeout(() => {
              speakChunk(index + 1);
            }, mood.pauseMs);
          }
        };
        window.speechSynthesis.speak(utterance);
      };

      speakChunk(0);
      return pack.label;
    } catch {
      return null;
    }
  }

  stopVoice(): void {
    if (this.speechQueueTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.speechQueueTimer);
      this.speechQueueTimer = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  startGameMusic(slug: string): void {
    if (this.activeSong === slug && this.musicTimer !== null) return;
    this.stopGameMusic();
    this.activeSong = slug;
    if (this.muted || !this.musicEnabled || typeof window === 'undefined') {
      return;
    }

    const patterns: Record<
      string,
      { tempoMs: number; notes: number[]; bass: number[]; wave: OscillatorType }
    > = {
      'pen-fight': {
        // Playful classroom arcade groove
        tempoMs: 210,
        notes: [523.25, 0, 659.25, 587.33, 523.25, 0, 783.99, 659.25],
        bass: [130.81, 130.81, 164.81, 146.83, 130.81, 130.81, 196.0, 164.81],
        wave: 'triangle',
      },
      'table-tennis': {
        // Fast 140-BPM synth-pop rally beat
        tempoMs: 155,
        notes: [440, 523.25, 659.25, 523.25, 880, 783.99, 659.25, 587.33],
        bass: [110, 110, 146.83, 146.83, 130.81, 130.81, 164.81, 196.0],
        wave: 'square',
      },
      chess: {
        // Chill tactical neo-Tokyo lo-fi loop
        tempoMs: 320,
        notes: [392.0, 493.88, 587.33, 0, 440.0, 523.25, 659.25, 0],
        bass: [98.0, 98.0, 110.0, 110.0, 123.47, 123.47, 98.0, 98.0],
        wave: 'sine',
      },
      default: {
        tempoMs: 200,
        notes: [440, 554.37, 659.25, 880, 659.25, 554.37, 440, 0],
        bass: [110, 110, 164.81, 164.81, 146.83, 146.83, 110, 110],
        wave: 'triangle',
      },
    };

    const song = patterns[slug] ?? patterns.default;
    this.musicStep = 0;

    this.musicTimer = window.setInterval(() => {
      if (this.muted || !this.musicEnabled) return;
      const ctx = this.ensureContext();
      if (!ctx) return;

      const idx = this.musicStep % song.notes.length;
      const leadFreq = song.notes[idx];
      const bassFreq = song.bass[idx];
      const now = ctx.currentTime;

      if (leadFreq > 0) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = song.wave;
        osc.frequency.setValueAtTime(leadFreq, now);
        gain.gain.setValueAtTime(0.035, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + song.tempoMs / 1100);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + song.tempoMs / 1000);
      }

      if (bassFreq > 0) {
        const bOsc = ctx.createOscillator();
        const bGain = ctx.createGain();
        bOsc.type = 'triangle';
        bOsc.frequency.setValueAtTime(bassFreq, now);
        bGain.gain.setValueAtTime(0.045, now);
        bGain.gain.exponentialRampToValueAtTime(0.001, now + song.tempoMs / 950);
        bOsc.connect(bGain);
        bGain.connect(ctx.destination);
        bOsc.start(now);
        bOsc.stop(now + song.tempoMs / 900);
      }

      this.musicStep += 1;
    }, song.tempoMs);
  }

  stopGameMusic(): void {
    if (this.musicTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.activeSong = null;
  }

  playClack(intensity = 0.7): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = 260 + intensity * 240;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(85, now + 0.075);

    gain.gain.setValueAtTime(Math.min(0.45, 0.15 + intensity * 0.25), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playFlick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.08);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  playKnockoff(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.28);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  playPing(isPlayer = true): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isPlayer ? 680 : 520, now);
    osc.frequency.exponentialRampToValueAtTime(isPlayer ? 820 : 440, now + 0.045);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  playWallBounce(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, now);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  playWin(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const now = ctx.currentTime + idx * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
    });
  }

  playLoss(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const notes = [349.23, 311.13, 277.18, 220.0];
    notes.forEach((freq, idx) => {
      const now = ctx.currentTime + idx * 0.11;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.26);
    });
  }
}

export const sound = new SoundEngine();
