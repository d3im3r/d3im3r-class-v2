<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/brand/d3im3r/horizontal-dark.svg" />
    <img src="public/brand/d3im3r/horizontal-light.svg" alt="d3im3r owl-chip signature" width="360" />
  </picture>
  <h1>d3im3r Class · Aula</h1>
  <p>Interactive academic platform for LaTeX Beamer lessons, hybrid TikZ vector diagrams, cohort management, and role-based classroom tools.</p>
  <p>Created by <a href="https://github.com/d3im3r">d3im3r</a></p>
  <p>
    <a href="https://github.com/d3im3r/d3im3r-class"><img src="https://img.shields.io/badge/version-v0.0.1--beta-facc15?style=flat" alt="Version 0.0.1-beta" /></a>
    <a href="https://github.com/d3im3r/d3im3r-class/actions/workflows/ci.yml"><img src="https://img.shields.io/badge/CI-GitHub%20Actions-2088ff?style=flat&amp;logo=githubactions&amp;logoColor=white" alt="CI" /></a>
    <a href="https://nodejs.org/"><img src="https://img.shields.io/badge/Node.js-22-5fa04e?style=flat&amp;logo=nodedotjs&amp;logoColor=white" alt="Node.js 22" /></a>
  </p>
  <p>
    <a href="https://nextjs.org/"><img src="https://img.shields.io/badge/Next.js-16-000000?style=flat&amp;logo=nextdotjs&amp;logoColor=white" alt="Next.js 16" /></a>
    <a href="https://react.dev/"><img src="https://img.shields.io/badge/React-19-149eca?style=flat&amp;logo=react&amp;logoColor=white" alt="React 19" /></a>
    <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-5-3178c6?style=flat&amp;logo=typescript&amp;logoColor=white" alt="TypeScript 5" /></a>
    <a href="https://tailwindcss.com/"><img src="https://img.shields.io/badge/Tailwind%20CSS-4-06b6d4?style=flat&amp;logo=tailwindcss&amp;logoColor=white" alt="Tailwind CSS 4" /></a>
    <a href="https://ui.shadcn.com/"><img src="https://img.shields.io/badge/Radix%20%2F%20shadcn%2Fui-18181b?style=flat&amp;logo=shadcnui&amp;logoColor=white" alt="shadcn/ui" /></a>
  </p>
  <p>
    <a href="https://supabase.com/"><img src="https://img.shields.io/badge/PostgreSQL-Supabase-3ecf8e?style=flat&amp;logo=supabase&amp;logoColor=white" alt="PostgreSQL Supabase" /></a>
    <a href="https://better-auth.com/"><img src="https://img.shields.io/badge/Better%20Auth-RBAC%20%2B%20OAuth-000000?style=flat" alt="Better Auth RBAC" /></a>
    <a href="https://katex.org/"><img src="https://img.shields.io/badge/TikZ%20%26%20KaTeX-LaTeX-008080?style=flat&amp;logo=latex&amp;logoColor=white" alt="TikZ &amp; KaTeX" /></a>
    <a href="https://codemirror.net/"><img src="https://img.shields.io/badge/CodeMirror-6-d35400?style=flat" alt="CodeMirror 6" /></a>
  </p>
</div>

> **Beta Release (`v0.0.1-beta`)**: First deployment-ready beta featuring multi-institution branding, Instructor Studio, cohort drip scheduling, classroom tools, course analytics, announcements, institutional settings, and PWA support.

**d3im3r Class · Aula** transforms teaching material written in LaTeX Beamer into a modern, interactive web learning environment. It combines fast KaTeX math rendering, full-screen live slide presentations, hybrid TikZ vector compilation, an interactive classroom tools hub, and a complete multi-institution RBAC campus suite.

![Aula · Interactive Reading](docs/previews/reading.jpg)

---

## Key Features

### Dual Pedagogical Reader
- **Continuous Reading Mode:** Responsive reading layout for mobile, tablet, and desktop with navigable section index, dynamic pagination for tables and blocks, progress tracking per block, and comfortable technical typography.
- **Live Presentation Mode:** Full-screen Beamer-style slide deck with keyboard navigation (`←` / `→`, `Space`, `PageUp` / `PageDown`, `Home` / `End`, `Escape`), direct slide jump selector, and auditorium scaling.
- **Semantic Teaching Blocks:** Distinct styling for definitions, key ideas, theorems, results, examples, practice activities, warnings, comparisons, guiding questions, and structured pseudocode (`algorithm` / `algorithmic`).

### Hybrid TikZ Compilation Engine
- **Native Vector Pipeline:** High-fidelity compilation using XeLaTeX, `dvisvgm`, and Inkscape with accurate `viewBox` cropping during lesson import.
- **Autonomous WebAssembly Fallback:** Automatically falls back to `node-tikzjax` in environments without a system TeX installation (such as Vercel, Docker slim images, or GitHub Actions).
- **Sandboxed Compilation & Diagnostics:** Allow-listed LaTeX environments that explicitly block unsafe TeX primitives (`\input`, `\openout`, `\write`, `^^`, etc.), accompanied by syntax diagnostics during upload.

### Interactive Classroom Tools Hub
- **On-Demand Code Sandbox (CodeMirror 6 + Shiki):** Lightweight code editor loaded lazily with syntax highlighting for Python, JavaScript, HTML, CSS, and SQL. Disabled per lesson by default so instructors choose when to enable hands-on experimentation.
- **Classroom Roulette:** Random student picker synced with real active roster members by subject and cohort (excluding banned students and instructors), or manual lists.
- **Balanced Group Generator:** Splits students into balanced teams by group count or maximum team size, supports drag/move adjustments, and exports team lists.

### Multi-Institution Campus & Cohort Management
- **Multi-Level Hierarchy:** Structured across **Institutions → Subjects → Topics & Cohorts/Groups → Lessons**.
- **Rich Visual Branding:**
  - **12 institutional visual color identifiers** and integrated **logo upload with live preview** during creation and editing (supports PNG, JPG, WebP, and sanitized SVG with sandboxed CSP headers).
  - **14 subject visual areas** (Web Development, Robotics, AI & Data, Databases, Networks & Security, Electronics, Math, Physics, Science, Design, Business, Languages, Humanities, Health) with custom icons and themed catalog artwork.
- **Independent Cohorts & Drip Scheduling:** Reuse the same subject curriculum across multiple cohorts/groups with independent release schedules (`publishAt` / group lesson releases) and per-cohort enrollment codes or `/join/[token]` links.
- **Scalable Student Directory:** Filter students by institution, subject, cohort/group, or accent-insensitive search; organize into collapsible sections by subject or cohort with per-section bulk selection and automatic pagination (20 students/page).
- **Bulk Excel (`.xlsx`) Import & Export:** Smart header detection (`Aprendiz`, `Cédula`, `Documento`), strict preservation of leading zeros in IDs, row-level validation preview, and roster exports.

### Instructor Studio, Analytics & Governance
- **Instructor Studio (`/instructor`):** Unified curriculum tree, cohort scheduler, and downloadable support resources (files and external links).
- **Course Analytics:** Real-time completion metrics, student levels, and progress breakdown excluding banned accounts.
- **Scoped Announcements:** Institutional, subject-level, and cohort-level notices enforced by RBAC.
- **Institutional Settings & Onboarding:** Configurable platform parameters (including live rate-limiter sync) and optional profile completion / data-consent verification.
- **PWA & Theme Engine:** Installable web app with Service Worker, offline connectivity indicator, multiple color palettes, light/dark mode, and zero-flash boot script via `next/script`.

### Security & Granular RBAC
- **Better Auth (`v1.7`):** Email/password authentication and optional Google OAuth with dynamic multi-host `baseURL` validation (`localhost`, `127.0.0.1`, Vercel previews, custom production domains).
- **Principle of Least Privilege:** Students only view enrolled subjects, active cohorts, and published lessons.
- **Source Protection:** Original `.tex` files, preambles, and internal assets are never exposed to student accounts; resource downloads are authorized server-side via `/api/materials/[lessonId]/[key]`.
- **Classroom-Aware Rate Limiting:** Perimeter middleware (`src/proxy.ts`) and `Account + IP` rate limiting prevent brute-force attacks without locking out classrooms sharing a single institutional NAT IP.

---

## Visual Gallery

| Interactive Reading | Instructor & Admin Panel |
|:---:|:---:|
| ![Reading](docs/previews/reading.jpg) | ![Admin Panel](docs/previews/docente.jpg) |

| Live Beamer Presentation | Student Catalog |
|:---:|:---:|
| ![Presentation](docs/previews/presentation.jpg) | ![Student Catalog](docs/previews/alumno.jpg) |

| Bulk Excel Student Import | Dark Mode |
|:---:|:---:|
| ![Excel Import](docs/previews/excel-import.jpg) | ![Dark Mode](docs/previews/dark-mode.jpg) |

---

## Role & Permission Matrix

All actions and file downloads are enforced strictly on the server. Client-side modifications cannot grant unauthorized access.

| Capability | Super Admin | Instructor | Enrolled Student | Unassigned / Public |
|:---|:---:|:---:|:---:|:---:|
| View assigned catalog & published lessons | ✅ | ✅ | ✅ | ❌ |
| Live presentation mode & code sandbox | ✅ | ✅ | ✅ | ❌ |
| Download support materials & PDFs | ✅ | ✅ | ✅ | ❌ |
| View drafts, review queue & `.tex` source files | ✅ | ✅ (assigned) | ❌ | ❌ |
| Create/edit subjects, topics, cohorts & lessons | ✅ | ✅ (assigned) | ❌ | ❌ |
| Bulk Excel student import & `/join` invite links | ✅ | ✅ (assigned) | ❌ | ❌ |
| Announcements, classroom tools & course analytics | ✅ | ✅ (assigned) | Read-only (announcements) | ❌ |
| Manage institutions, logos, instructors & system settings | ✅ | ❌ | ❌ | ❌ |

---

## Local Development Setup

Requires **Node.js 22+** and **npm**.

### 1. Clone and install dependencies

```bash
git clone https://github.com/d3im3r/d3im3r-class.git
cd d3im3r-class
npm ci
```

### 2. Configure environment variables

Copy `.env.example` to `.env.local` and fill in your credentials:

```bash
cp .env.example .env.local
```

```env
# PostgreSQL / Supabase (use the IPv4 Session or Transaction Pooler if your network lacks IPv6)
DATABASE_URL="postgresql://postgres.[PROJECT_REF]:[PASSWORD]@aws-0-[REGION].pooler.supabase.com:5432/postgres?sslmode=require"

# Better Auth
BETTER_AUTH_SECRET="replace-with-a-random-32-char-secret"
BETTER_AUTH_URL="http://localhost:3102"
NEXT_PUBLIC_APP_URL="http://localhost:3102"

# Optional: Supabase Storage (for logos, lesson materials, and support files; falls back to DB if omitted)
SUPABASE_URL="https://[PROJECT_REF].supabase.co"
SUPABASE_ANON_KEY="your-anon-key"
SUPABASE_SERVICE_ROLE_KEY="your-service-role-key"

# Optional: Google OAuth
GOOGLE_CLIENT_ID="your-client-id.apps.googleusercontent.com"
GOOGLE_CLIENT_SECRET="your-client-secret"
```

> **Supabase Networking Tip:** Direct Supabase connections (`db.<ref>.supabase.co`) require IPv6. On IPv4-only networks or standard cloud hosts, always use the **Session Pooler** (`port 5432`) or **Transaction Pooler** (`port 6543`) URL (`*.pooler.supabase.com`).

### 3. Start the development server

```bash
npm run dev
```

Open [http://127.0.0.1:3102](http://127.0.0.1:3102) (or [http://localhost:3102](http://localhost:3102)). On first boot with an empty database, the app automatically initializes its base schema and guides you through creating the initial Super Admin account.

---

## Production Deployment (`v0.0.1-beta`)

### 1. Database & Supabase Setup
1. Provision a PostgreSQL database (Supabase recommended) and copy its **Session/Transaction Pooler** `DATABASE_URL`.
2. The application auto-creates base tables on first query, and you should apply the SQL migration files in `supabase/migrations/` for production indexes and Phase 3 institutional tables:
   - [`supabase/migrations/20261126_production_indexes.sql`](supabase/migrations/20261126_production_indexes.sql)
   - [`supabase/migrations/20261201_phase3_institutional.sql`](supabase/migrations/20261201_phase3_institutional.sql)
3. *(Optional)* Create Supabase Storage buckets (`logos`, `materials`) and provide `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` for object storage.

### 2. Required Production Environment Variables
- `DATABASE_URL`: PostgreSQL / Supabase Pooler connection string with SSL enabled.
- `BETTER_AUTH_SECRET`: Strong random secret (`openssl rand -base64 32`). Required in production.
- `BETTER_AUTH_URL` and `NEXT_PUBLIC_APP_URL`: Canonical HTTPS origin (e.g., `https://aula.yourdomain.com`).
- `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET` *(optional)*: Register `https://aula.yourdomain.com/api/auth/callback/google` as an Authorized Redirect URI in Google Cloud Console.

### 3. Deploy to Vercel or Node.js PaaS (Railway / Render / Coolify / VPS)
- **Vercel:** Import the repository, set the environment variables above, and deploy. Build command: `npm run build`.
- **Node.js / Container / VPS:**
  ```bash
  npm ci
  npm run build
  PORT=3102 npm start
  ```
- **Health Check:** Verify live app and database connectivity via `GET /api/health` (returns HTTP `200` with `{ "status": "ok", "version": "0.0.1-beta", "database": "connected" }`).

---

## Quality Pipeline & Automated Tests (CI)

Continuous integration runs on GitHub Actions (`.github/workflows/ci.yml`):

```bash
# 1. Check formatting with Prettier
npm run format:check

# 2. Run strict TypeScript typechecking
npm run typecheck

# 3. Run the automated test suite
npm test

# 4. Run the production build
npm run build
```

The test suite runs **76 automated unit and integration tests** covering:
- RBAC enforcement, least-privilege access, and operational roles (Admin / Instructor / Student).
- Initial admin setup, Better Auth sessions, and `Account + IP` rate limiting.
- LaTeX Beamer parser, math blocks, structured algorithms, and TikZ fallback compilation.
- Cohort drip scheduling, enrollment codes, and support resources.
- Institutional settings, onboarding consent flow, scoped announcements, and real course analytics.
- Excel student import edge cases (leading zeros, heterogeneous headers, duplicate detection).
- Institution visual identifiers (12 colors), subject visual areas (14 areas), student filtering/grouping/pagination, classroom tools, and timezone-safe date utilities.

---

## Feature-First Architecture

```text
src/
├── proxy.ts                # Next.js 16 edge/perimeter proxy (session fast-path & rate limiting)
├── app/                    # Next.js App Router (pages, layouts, error boundary, API routes)
│   ├── api/                # REST endpoints (admin, analytics, announcements, auth, catalog,
│   │                       #   health, instructor, invite, logos, materials, profile, progress,
│   │                       #   settings, support-resources)
│   ├── instructor/         # Instructor Studio workspace
│   └── join/[token]/       # Self-enrollment invite route
├── features/
│   ├── administration/     # Admin panel, student filters/roster, DB schema, Excel import/export
│   ├── analytics/          # Course progress & engagement analytics
│   ├── announcements/      # Institutional, subject, and cohort announcements
│   ├── auth/               # Better Auth config, RBAC permissions, login, profile onboarding
│   ├── catalog/            # Campus workspace, institution branding, 14 subject visual areas
│   ├── cohorts/            # Cohort scheduling & drip release tests/logic
│   ├── instructor/         # Instructor Studio UI (curriculum tree, scheduler, support resources)
│   ├── latex-import/       # Beamer (.tex) lexical & syntactic parser
│   ├── learning/           # Student progress tracking & access rules
│   ├── reader/             # Continuous reader, slide deck, KaTeX, TikZ, Shiki code blocks
│   ├── settings/           # System settings panel & persistence
│   ├── theme/              # Theme provider, palette switcher, zero-flash script, d3im3r brand
│   └── tools/              # Classroom Tools Hub (CodeMirror sandbox, Roulette, Group Generator)
├── components/ui/          # Reusable Radix / shadcn/ui primitives & widgets
├── shared/                 # Shared layouts, PWA registration, network status, role help
└── lib/                    # Rate limiter, date utils, refresh bus, confetti, class utilities
```

---

## Author

**Deimer Miranda Montoya** · [@d3im3r](https://github.com/d3im3r)

## Brand & License

The official **d3im3r owl-chip** (`{o⌄o}`) vector emblem is available in `public/brand/d3im3r/` in light and dark variants. Please preserve its proportions and usage guidelines documented in [BRAND.md](public/brand/d3im3r/BRAND.md); it is distributed under [its permissive brand license](public/brand/d3im3r/LICENSE).
