# Pixel Games — Project Explainer

A lightweight, web-only **2D Gaming & AI-Assisted Creator Platform** (inspired by Astrocade) built with React, TypeScript, Express, and Neon Postgres.

---

## 1. What It Does

- **Instant Browser Play:** Players can sign in with Email/Password or jump straight in with **Quick Guest Play**—no downloads required.
- **5 Built-in Games:**
  - **Pen Fight** *(Action)* — Wooden desk drag-and-flick physics, spin, screen shake, and *Easy / Medium / Hard* AI.
  - **Table Tennis** *(Sports)* — 60fps ping pong with mouse/keyboard controls, angled returns, ball trail, and trajectory-predicting AI.
  - **Chess** *(Sports)* — Full 8×8 rules (castling, en passant, promotion, checkmate) against a minimax AI.
  - **School Bag Packing** *(Puzzle)* — 6×5 backpack grid puzzle where you rotate and fit Laptop, Tiffin, Books, and Bottle before the bus timer ends.
  - **Japanese Sudoko** *(Puzzle)* — 9×9 Japanese lacquer board with a built-in **Assist Calculator** and row missing-digit helper.
- **AI-Assisted Creator Studio (`+ Post Game`):**
  - Creators describe a 2D game idea (min 100 chars), and the AI generates a playable HTML5 game, picks an apt icon, and **auto-creates/assigns its category** on the Home Feed.
  - Includes **▶ Live Preview**, **✨ Refine** follow-up tweaking, **`</>` Code Editor**, and **AI Content Moderation** before publishing.
- **Immersive Arcade Experience:**
  - **Japanese-Styled Maximalist UI** with a draggable **Liquid Glass** backdrop.
  - **Fullscreen / Fixed Play Mode** (prevents accidental page scrolling while playing).
  - **Live AI Voice Commentary** (`Ana-Style` and `Weeknd-Style` English voice packs with situation-aware pitch & pauses), **unique Web Audio music per game**, and **Win/Loss celebration effects**.
- **Admin Controls:**
  - An **Admin** role (`admin@pixelgames.local` or env-configured) can edit, hide, or delete any game from the feed.

---

## 2. Tech Stack

- **Frontend:** Vite + React + TypeScript + HTML5 Canvas + Web Audio & Web Speech APIs (Render Static Site)
- **Backend:** Node.js + Express + TypeScript (Render Web Service)
- **Database:** **Neon Postgres** (`users`, `games`, `scores` tables with auto-migration; falls back to local JSON for offline dev)
- **CI/CD:** GitHub Actions (typechecks, tests, builds) + Render Deploy Hooks

---

## 3. Current Limitations (Prototype Scope)

1. **2D / Pixel Games Only (Due to AI Credit Limits):** Because of limited AI credits and token budgets, the platform cannot generate more advanced, large-scale, or 3D/AAA/MMO games—it is intentionally scoped to lightweight 2D pixel-style arcade, puzzle, and board games. Prompts for oversized games are flagged as **Under Construction** for future phases.
2. **Solo vs. AI Only (No Live PvP Yet):** Matches are currently single-player against Smart AI and global high-score leaderboards; real-time WebSocket multiplayer is not yet implemented.
3. **Free-Tier LLM Rate Limits:** Rapid back-to-back AI game generations on free-tier providers (e.g., Groq) can hit per-minute token limits (`HTTP 429`). When rate-limited or offline, the platform falls back to built-in game templates (Spelling Bee, Ludo, Road Crossing, Typewriter, Math Challenge, Hand Cricket, School Bag Packing).
4. **Cloud LLM Requires a Public Endpoint:** Local desktop LLM servers (`127.0.0.1`) work in local dev but cannot be reached by Render's cloud servers—production requires a public `https://` API (Groq, Gemini, OpenRouter, or Mistral).
5. **Browser TTS Voice Variation:** Voice commentary uses the visitor's built-in browser/OS `speechSynthesis` voices rather than a paid voice-cloning API, so voice tone varies across devices and browsers.
6. **Render Free-Tier Cold Starts:** On Render's free plan, the backend sleeps after ~15 minutes of inactivity and takes ~30–50 seconds to wake up on the first request.
