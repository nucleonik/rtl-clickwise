# RTL ClickWise — Security Awareness Training Portal

A KnowBe4-style Security Awareness Training Portal built with **Next.js (App Router) + TypeScript + Tailwind CSS + Cloud Firestore (`firebase-admin`)**.

## Features Implemented
- **Invite-Only Employee Onboarding:** Admins send single or bulk CSV invitations with expiring SHA-256 hashed tokens (`/invite/[token]`). Public sign-up is disabled.
- **Employee Dashboard (`/dashboard`):** Displays pending/due trainings, watch progress, past training reports, quiz scores, and printable Certificates of Completion.
- **Anti-Skip YouTube Video Player:** Uses the YouTube IFrame Player API with native controls disabled, a pointer-events shield overlay, custom Play/Pause-only controls (optional backward rewind toggle per training), `1x` speed lock, optional tab-blur auto-pause, and server-side elapsed-time heartbeat validation.
- **Editable MCQ Assessment Module:** Full Admin editor to add, edit, reorder, and delete multiple-choice questions and answer options, configure passing score %, max attempts, and question shuffling. Quiz stays locked until the server verifies video completion.
- **Publish & Email Notification Engine:** Publish trainings to All Employees, specific Departments, or selected users with automated email notifications + one-click overdue reminders.
- **Admin Dashboard & Compliance Reports (`/admin`):** Organization-wide completion KPIs, per-training and per-employee progress tracking, Email Outbox log, and audit-ready CSV export.

---

## Cloud Firestore Collections
All data is accessed strictly server-side via `firebase-admin` (keep Firestore Security Rules locked to `allow read, write: if false;` for client browsers):
- `users` — Admin and Employee accounts
- `invitations` — Single-use expiring invite tokens (SHA-256 hashed)
- `trainings` — Training modules with embedded MCQ `questions` & `options`
- `assignments` — Per-employee training state (`${userId}_${trainingId}`) with embedded quiz `attempts`
- `emailLogs` — Email delivery audit log

---

## Production Environment Variables (Vercel)
- `FIREBASE_SERVICE_ACCOUNT_BASE64` *(recommended single Sensitive env var — base64-encoded service account JSON)* **or** `FIREBASE_PROJECT_ID` + `FIREBASE_CLIENT_EMAIL` + `FIREBASE_PRIVATE_KEY`
- `APP_URL`, `NEXT_PUBLIC_ORG_NAME`, `AUTH_SECRET`
- `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_ADMIN_NAME`
- `EMAIL_PROVIDER` (`smtp` | `resend` | `console`), `EMAIL_FROM`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`

## Local Quick Start
```bash
npm install
npm run db:seed
npm run dev
```
