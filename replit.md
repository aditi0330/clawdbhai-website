# replit.md

## Overview

**clawdbhai** is a newsletter landing page for an AI-focused newsletter targeting solopreneurs and builders. It's a single-page application with an email subscription form. The app collects subscriber emails via a simple form and stores them in a PostgreSQL database. The frontend features a clean, minimal design with ASCII art decorations, animations, and a monospace/technical aesthetic.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Full-Stack Structure

The project follows a monorepo pattern with three main directories:

- **`client/`** — React frontend (SPA)
- **`server/`** — Express backend (API server)
- **`shared/`** — Shared types, schemas, and route definitions used by both client and server

### Frontend

- **Framework:** React with TypeScript
- **Routing:** Wouter (lightweight React router)
- **Styling:** Tailwind CSS with CSS variables for theming, shadcn/ui component library (new-york style)
- **Animations:** Framer Motion for reveal effects
- **State/Data:** TanStack React Query for server state management
- **Build tool:** Vite
- **Fonts:** Inter (body), Space Mono (monospace), VT323 (pixel art headers) via Google Fonts
- **Path aliases:** `@/` maps to `client/src/`, `@shared/` maps to `shared/`, `@assets/` maps to `attached_assets/`

The frontend is a simple single-page app with two routes: Home (landing page with subscribe form) and a 404 page.

### Backend

- **Framework:** Express 5 on Node.js
- **Language:** TypeScript, run with `tsx` in development
- **API pattern:** RESTful, single endpoint `POST /api/subscribe`
- **Build:** esbuild bundles the server for production into `dist/index.cjs`
- **Dev server:** Vite dev server is integrated as middleware during development (see `server/vite.ts`)
- **Production:** Static files served from `dist/public/` with SPA fallback

### Database

- **Database:** PostgreSQL (required, connection via `DATABASE_URL` environment variable)
- **ORM:** Drizzle ORM with `drizzle-zod` for schema-to-validation integration
- **Schema location:** `shared/schema.ts`
- **Migrations:** Generated via `drizzle-kit` into `./migrations/` directory
- **Push command:** `npm run db:push` to sync schema to database

**Database schema:**
- `subscribers` table: `id` (serial PK), `email` (text, unique, not null), `created_at` (timestamp, default now)

### Shared Layer

The `shared/` directory contains:
- **`schema.ts`** — Drizzle table definitions and Zod validation schemas (e.g., `insertSubscriberSchema`)
- **`routes.ts`** — API route definitions with paths, methods, input schemas, and response schemas. This creates a typed contract between frontend and backend.

### Key Design Decisions

1. **Shared schema validation:** Zod schemas generated from Drizzle tables via `drizzle-zod` are used on both client and server, ensuring consistent validation.
2. **No authentication:** This is a public-facing landing page; no auth is needed. The only interaction is email subscription.
3. **Database-only storage:** No in-memory fallback — the app requires PostgreSQL via `DATABASE_URL`.
4. **SPA with server-side API:** The Express server serves both the API and the built frontend assets in production.

### Scripts

- `npm run dev` — Start development server with Vite HMR
- `npm run build` — Build client (Vite) and server (esbuild) for production
- `npm start` — Run the production build
- `npm run db:push` — Push Drizzle schema to PostgreSQL
- `npm run check` — TypeScript type checking

## External Dependencies

### Required Services
- **PostgreSQL database** — Connection string must be provided via `DATABASE_URL` environment variable. The app will crash on startup without it.

### Key NPM Packages
- **drizzle-orm / drizzle-kit** — ORM and migration tooling for PostgreSQL
- **express** — HTTP server framework
- **@tanstack/react-query** — Client-side data fetching and caching
- **shadcn/ui + Radix UI** — UI component primitives (extensive set installed)
- **framer-motion** — Animation library for the landing page
- **zod** — Runtime schema validation (shared between client and server)
- **wouter** — Lightweight client-side routing
- **connect-pg-simple** — PostgreSQL session store (installed but not actively used currently)

### Fonts (External CDN)
- Google Fonts: Inter, Space Mono, VT323, DM Sans, Fira Code, Geist Mono, Architects Daughter