# Deals Tracker

Lightweight Generic Website Deal Tracker — scrape sites you configure and track price changes.

Quick start

1. Copy `.env.example` to `.env` and update values.
2. Install dependencies: `npm install` at repo root (uses workspaces) or run per package.
3. Run Prisma migrate/seed and start backend and frontend (see Docker compose for easy start).

Run locally without Docker

- cd backend
- npm install
- npx prisma generate
- npx prisma db push
- npm run seed
- npm run dev

Run a single scrape (after building backend):

- node backend/scripts/run-scrape.js

Disclaimer: This tool scrapes websites and must be used responsibly. Respect `robots.txt` and terms of service.

This repository contains:
- `backend/` - Node.js + Express + Playwright scraper
- `frontend/` - React + Vite UI
- `prisma/` - Prisma schema and migrations
- `docker-compose.yml` - container setup

Disclaimer: Use for personal purposes only and respect each site's `robots.txt`.
