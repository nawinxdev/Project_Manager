# Project Manager — Project Plan & Setup Guide

## Overview

Personal **Project Manager** web application built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Prisma ORM (`7.10.1`)**, **Supabase PostgreSQL**, and **Google Gemini (`gemini-2.5-flash`)**.

## Core Features

1. **Plan & Track Active Builds**
   - Add a **Project Title**, **What I Should Learn** checklist, and **Pending List** checklist.
   - Toggle and add items inline with real-time persistence to Supabase PostgreSQL.
2. **Finish Project & Connect GitHub**
   - Clicking **Finish project** opens a modal asking for your **GitHub repository URL** (plus an optional token for private repositories).
3. **AI Repository Analysis (Google Gemini)**
   - Fetches repo metadata, languages, `README.md`, file tree, and manifest (`package.json`, `pyproject.toml`, etc.) from the GitHub REST API.
   - Uses `gemini-2.5-flash` to generate a structured **Project Overview**, **Tech Stack**, and **Detailed Project Explanation** in Markdown.
4. **Completed Repositories Grid View & Dossier**
   - Displays finished repositories in a responsive grid with the **GitHub repo logo**, `owner/repo` link, **Project Title**, **Project Overview**, and tech stack tags.
   - Clicking **Open dossier** opens `/projects/[id]` where the full project explanation text is stored, previewed as Markdown, and editable inline.
5. **Automatic Markdown (`.md`) Persistence**
   - Every create, update, checklist toggle, or AI analysis automatically writes/updates `data/markdown/<slug>.md`.
   - Includes one-click **Download `.md`** and **Copy Markdown** buttons.

## Tech Stack

- **Frontend**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, `lucide-react`, `react-markdown`, `remark-gfm`
- **Backend**: Next.js Route Handlers (layered `repositories/` → `services/` → `api/` architecture), Zod validation, custom error classes
- **Database**: Supabase PostgreSQL + Prisma ORM `7.10.1` (`@prisma/adapter-pg` + `pg.Pool`)
- **AI Model**: Google Gemini API (`gemini-2.5-flash` via `@google/genai`)

## Quick Setup

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Fill in your environment variables in `.env`:
   - `DATABASE_URL` — Supabase Transaction Pooler URL (port `6543`, `?pgbouncer=true`)
   - `DIRECT_URL` — Supabase Direct / Session URL (port `5432`)
   - `GEMINI_API_KEY` — Google Gemini API key from Google AI Studio
   - `GITHUB_TOKEN` *(optional)* — For private GitHub repos or higher API rate limits
3. Run the initial Prisma migration against Supabase:
   ```bash
   npx prisma migrate dev --name init
   ```
4. Start the development server:
   ```bash
   npm run dev
   ```
5. Open `http://localhost:3000`.
