# MUSCLE-FREAKS

A responsive gym website and membership-management portal built with React, Vite, TypeScript, Tailwind CSS, Supabase, React Router, React Hook Form, Zod, Lucide and Recharts.

## What is implemented

- Branded public home, about, memberships and contact pages.
- Student registration with database-enforced student role; owner, worker and student login experiences.
- Email password-reset requests and a recovery-session-only password update page.
- Role-protected dashboards backed by Supabase queries and database Row Level Security.
- Owner membership review, student invitations/edit/deactivation, worker invitations/edit/deactivation and assignments, task management, payment verification/refund recording, announcements, contact messages, gym settings, pricing and revenue reporting.
- Worker assigned-student view, staff/QR attendance, assigned tasks and workout-plan publishing.
- Student membership request/cancellation workflow, membership status/history, QR membership ID, attendance history, trainer-session requests, workout plans, payment history, downloadable text receipts and feedback submission.
- Demo payment submissions are always recorded as **pending**. No real payment is made and no fake successful transaction is shown.
- A Supabase migration defines the schema, seeded plan prices, RLS policies and transactional booking/attendance/payment-review functions.

This repository does not include credentials for a live Supabase project. Configure one to use authentication and database features. No local fake database or hardcoded demo accounts are provided.

## Local development

1. Install Node.js 20.19+ or 22.12+.
2. Install dependencies:

   ```sh
   npm install
   ```

3. Create a Supabase project. In **Project Settings → API**, copy the project URL and the publishable/anon key into a new `.env.local` file:

   ```env
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```

   The anon key is intended for browser use. Never put a service-role key in a `VITE_` variable or commit it.

4. Apply `supabase/migrations/202612170001_initial_schema.sql` in the Supabase SQL Editor (or use the Supabase CLI migration workflow).
5. Apply `supabase/migrations/202612170002_owner_workflows.sql` after the initial schema migration. For a project where migration `202612170001` was already applied, apply `202612170002` only; do not rerun table-creation SQL.
6. In Supabase **Authentication → Providers**, enable Email. In **Authentication → URL Configuration**, set the local Site URL to `http://localhost:5173` during development and add these allowed redirects:

   ```text
   http://localhost:5173/login
   http://localhost:5173/reset-password
   https://your-production-domain.example/login
   https://your-production-domain.example/reset-password
   ```

   Set your production domain as the Site URL before launch. Configure email confirmation and a production SMTP sender in **Authentication → SMTP Settings**; password resets and invitations depend on delivered email.
7. Start the website:

   ```sh
   npm run dev
   ```

8. Verify the production bundle, lint and browser tests:

   ```sh
   npm run build
   npm run lint
   npx playwright install chromium
   npm test
   ```

Without `.env.local`, public routes render, while database-backed forms display an explicit configuration error rather than simulating a successful operation.

## Owner and worker account setup

There are no shared demo passwords.

### First owner

1. Register a student account using `/register` and confirm its email.
2. In the Supabase SQL Editor, promote that verified account once. Replace the email with the exact account email:

   ```sql
   update public.profiles
   set role = 'owner'
   where email = 'owner@example.com';
   ```

3. Sign in at `/login`, choose **OWNER**, and open the owner dashboard.

Role changes are protected by database logic and RLS; students cannot choose an elevated role during registration. Store owner access credentials securely and grant access only to authorized management.

### Workers

Deploy both invitation functions. Set the exact browser origin in the server-side function environment (use the local origin for local testing, and the production origin in the production Supabase project):

```sh
supabase functions deploy create-worker
supabase functions deploy create-student
supabase secrets set APP_ORIGIN=https://your-gym-domain.example
```

Supabase supplies `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions. Do not copy the service-role key into the website. An active owner can invite workers from **Workers** in the dashboard. Worker accounts are not self-registerable.

An active owner can invite students from **Students**. New account invitations use Supabase Auth email delivery; the database trigger always gives the account the `student` role.

## Password recovery

The login page's **Forgot password?** action sends a Supabase recovery email to the entered address. The recovery link must return to `/reset-password`, where the password is updated only when Supabase supplies an authenticated recovery session. Configure the allowed redirect URLs above and a working SMTP sender before testing delivery.

## Automated testing

`npx playwright install chromium` installs the browser required by the suite. `npm test` starts an isolated local Vite server with Supabase explicitly disabled and runs public navigation, plan prices, role-selector rendering, protected-route behavior, error handling and responsive checks. These tests do not create accounts or write database records.

Role and database integration tests are opt-in and must use a separate Supabase project with dedicated test accounts—not production. Set the following environment variables in the terminal running Playwright:

```text
E2E_SUPABASE_URL
E2E_SUPABASE_ANON_KEY
E2E_OWNER_EMAIL
E2E_OWNER_PASSWORD
E2E_WORKER_EMAIL
E2E_WORKER_PASSWORD
E2E_STUDENT_EMAIL
E2E_STUDENT_PASSWORD
E2E_OTHER_STUDENT_ID
E2E_ATTENDANCE_STUDENT_CODE
E2E_ALLOW_TEST_DATA_MUTATIONS=true
```

Run them with `npm run test:e2e:integration`. Omit credentials when those tests must remain skipped. The booking test creates then cancels one pending test booking; the attendance test adds one test check-in. Only enable `E2E_ALLOW_TEST_DATA_MUTATIONS` in a disposable/staging project with assigned test accounts and an active test membership. The public integration key is used by the browser; never put a service-role key in the `VITE_` environment or browser.

## Supabase security and workflows

- The auth-user trigger always creates a `student` profile and ignores any requested role in signup metadata.
- RLS scopes student records to the signed-in student, owner, or assigned worker where appropriate.
- Booking creation is performed by `request_membership_booking`; it checks for active or pending duplicate memberships, snapshots the configured plan price into a pending payment, and does not claim that a payment succeeded.
- The owner verifies the pending payment first, then approves/rejects bookings through `review_membership_booking`. Approval requires a paid record and calculates the expiry date from the configured plan duration and chosen start date.
- Staff attendance is written through `mark_student_attendance`, which checks worker assignment and active membership.
- `verify_payment` is an owner-only action. Cash/UPI prototype records must be verified by the owner before they count as collected revenue.
- Contact-form messages are insert-only for the public and readable only by an owner.

## Payment integration status

The current app supports reception cash and an explicitly labelled **UPI demo submission**. Both create pending records; neither charges a customer. Owner verification is a manual record-keeping action, not provider verification. Razorpay, live UPI intents, payment QR generation, server-side Razorpay order creation/signature verification and automated receipts are not configured. Do not enter real Razorpay keys or accept real online payments until trusted Edge Function order creation, signature verification, captured-payment validation and isolated test-mode verification have been implemented.

QR check-in displays a student's non-secret member ID and lets an assigned worker scan it with a camera. The database still verifies the worker assignment and active membership before recording attendance, so the static QR code alone does not authorize check-in. Camera access requires HTTPS (or localhost). This is staff-assisted QR attendance, not self-service attendance.

## Vercel deployment

1. Push the project to a Git provider and import it into Vercel.
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Vercel project environment variables for Preview and Production.
3. Build command: `npm run build`. Output directory: `dist`.
4. `vercel.json` rewrites client routes to the Vite entry point.
5. Add the deployed domain to Supabase Auth's allowed redirect URLs. Set the Edge Function `APP_ORIGIN` to the production origin and redeploy it.
6. Test student registration, password reset, owner promotion, student/worker invitation, booking review, staff attendance and responsive layouts in a separate staging project. Do not use real money until a verified payment integration is implemented.

## Project structure

```text
src/
  App.tsx                 Public routes, auth, role dashboards and workflows
  App.css                 Responsive Muscle Freaks visual system
  index.css               Global styles and Tailwind directives
supabase/
  migrations/             Database schema, policies and transactional RPCs
  functions/create-worker Owner-authorized worker invitation endpoint
```
