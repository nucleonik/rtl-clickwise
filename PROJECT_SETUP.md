# Security Awareness Training Portal — Complete Setup Guide

A KnowBe4-style Security Awareness Training Portal built with **Next.js (App Router) + TypeScript + Tailwind CSS + Prisma**.

## Features Implemented
- **Invite-Only Employee Onboarding:** Admins send single or bulk CSV invitations with expiring secure tokens (`/invite/[token]`). Public sign-up is disabled.
- **Employee Dashboard (`/dashboard`):** Displays pending/due trainings, watch progress, past training reports, quiz scores, and printable Certificates of Completion.
- **Anti-Skip YouTube Video Player:** Uses the YouTube IFrame Player API with native controls disabled, a pointer-events shield overlay, custom Play/Pause-only controls (optional backward rewind toggle per training), 1x speed lock, optional tab-blur auto-pause, and server-side elapsed-time heartbeat validation.
- **Editable MCQ Assessment Module:** Full Admin editor to add, edit, reorder, and delete multiple-choice questions and answer options, configure passing score %, max attempts, and question shuffling. Quiz stays locked until the server verifies video completion.
- **Publish & Email Notification Engine:** Publish trainings to All Employees, specific Departments, or selected users with automated email notifications + one-click overdue reminders.
- **Admin Dashboard & Compliance Reports (`/admin`):** Organization-wide completion KPIs, per-training and per-employee progress tracking, Email Outbox log, and audit-ready CSV export.

---

## What Is Required From Your Side for Production

| Component | Required? | Setup |
| :--- | :--- | :--- |
| **Database** | Yes | Default local dev uses **SQLite** (`file:./dev.db`) with zero setup. For production, switch `prisma/schema.prisma` datasource `provider` from `"sqlite"` to `"postgresql"` and set `DATABASE_URL` to your **Neon**, **Supabase**, or self-hosted PostgreSQL URL. |
| **Video Storage** | **No** | Videos are hosted on **YouTube** (upload as **Unlisted** with **"Allow embedding"** enabled) and pasted into the Admin Training Builder. |
| **Email Service** | Yes | Set `EMAIL_PROVIDER="resend"` (with `RESEND_API_KEY`) **or** `EMAIL_PROVIDER="smtp"` (Microsoft 365 / Google Workspace / AWS SES). In local dev, `EMAIL_PROVIDER="console"` logs emails and displays invite links in Admin → Email Log. |
| **Hosting** | Yes | Deploy directly on **Vercel** or run via `npm run build && npm start` on an internal server. |

---

## Local Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Initialize database & seed default Admin + sample training
npm run db:setup

# 3. Start the development server
npm run dev
```

Open `http://localhost:3000`:
- **Default Admin:** `admin@company.com` / `AdminPassword123!`
- **Demo Employee:** `employee@company.com` / `Employee123!`

> Change `AUTH_SECRET`, `SEED_ADMIN_EMAIL`, and `SEED_ADMIN_PASSWORD` in `.env` before deploying to production.
