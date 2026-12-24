# Pixel Games

A lightweight, web-only creator-and-player gaming platform built around **Pen Fight** and **Table Tennis**, with an AI commentary/creator/moderation layer, Neon Postgres persistence, and automated CI/CD for Render.

## Architecture

- **`frontend/`**: Vite + React + TypeScript
  - **Login Dashboard**: Email/Password sign-in & registration + instant **Quick Guest Play**
  - **Home Feed**: Arcade grid featuring **Pen Fight**, **Table Tennis**, and community-published games with compact high-score leaderboards
  - **Bottom-Left Creator Button** (`+ Post Game / Switch to Creator`): Publish new browser games with **AI Creator Assistant** and **AI Content Moderation**
  - **Launch Games**:
    - **Pen Fight**: Wooden desk theme, drag-and-flick physics, spin, screen shake, Web Audio clacks, Smart AI (*Easy/Medium/Hard*)
    - **Table Tennis**: 60fps Canvas ping pong, mouse + keyboard (`↑`/`↓` or `W`/`S`), angled returns, ball trail, Web Audio pings, Smart AI (*Easy/Medium/Hard*)
- **`backend/`**: Node.js + Express + TypeScript
  - REST API for auth (`/api/auth`), games (`/api/games`), leaderboards (`/api/scores`), and AI features (`/api/ai`)
  - **Database**: Connects to **Neon Postgres** via `DATABASE_URL` (auto-applies `src/db/schema.sql` and seeds launch games), with an automatic local JSON fallback (`backend/data/local-db.json`) when `DATABASE_URL` is not set.
- **`render.yaml`** & **`.github/workflows/ci.yml`**: Automated typecheck, unit tests, builds, and Render deploy hook triggers on pushes to `main`.

## Quick Start (Local)

```bash
# 1. Install dependencies for backend and frontend
npm run install:all

# 2. Start backend (http://localhost:4000)
npm run dev:backend

# 3. Start frontend in a second terminal (http://localhost:5173)
npm run dev:frontend
```

## Verification

```bash
npm run typecheck
npm test
npm run build
```

## Deployment (Neon Postgres + Render + GitHub Actions)

1. Create a **Neon Postgres** database and copy its `DATABASE_URL`.
2. Connect the repository to **Render** using `render.yaml` (Blueprint) and set `DATABASE_URL`, `CORS_ORIGIN`, `VITE_API_URL`, and optionally `AI_API_KEY`.
3. Add `RENDER_BACKEND_DEPLOY_HOOK` and `RENDER_FRONTEND_DEPLOY_HOOK` to GitHub repository secrets so `.github/workflows/ci.yml` deploys automatically on every passing push to `main`.
