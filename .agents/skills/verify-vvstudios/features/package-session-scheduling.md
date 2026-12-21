# Package session scheduling

After a package Stripe checkout, the customer receives email with a scheduling link. The scheduling UI lists package sessions, lets them pick date and time for session 1, and confirms calendar creation plus remaining sessions to schedule.

## Sub-features

- `package-pay` checks out a 4-session package (default in spec) and lands on package confirmation heading.
- `email-link` retrieves the schedule URL from Resend for the booking email address.
- `schedule-session-1` opens the first **Date Required** session, picks calendar slot, and **SAVE SESSION**.
- `remaining-count` read-back shows how many sessions are left to schedule.

## How to get to it (user POV)

- On `/book`, choose **Session Packages**, select package size (`4 Sessions` in spec) and **Session Duration \*** (`#duration-2h`), fill contact/billing details, complete terms and Stripe **Pay**.
- On confirmation, note the package confirmed heading (`4-Session Package confirmed` for default size).
- Open the **Schedule Your Sessions Here** link (under **Schedule your sessions**) from the package confirmation email (not the dashboard).
- Click **Schedule** on the first session needing a date, pick date/time and recording space, then **SAVE SESSION**.

## Driving it with Playwright

Preconditions:

- `E2E_RESEND_API_KEY` or `RESEND_API_KEY` in `.env.local` (same Resend account Convex uses).
- Convex `STRIPE_CHECKOUT_RETURN_URL` origin must be `http://localhost:3000` so the emailed scheduling link opens in Playwright.
- Stripe test keys; the isolated launcher starts the dev server.
- Run `bun run test:e2e:isolated e2e/package-payment.spec.ts --workers=1 --timeout=180000 --headed`. In a remote shell without a display, prefix it with `xvfb-run -a` if available. If neither is available, tell the user and ask whether they want Xvfb installed.

- **Package checkout and email.** Run `bun run test:e2e:isolated e2e/package-payment.spec.ts --workers=1 --timeout=180000 --headed` (or `xvfb-run -a bun run test:e2e:isolated e2e/package-payment.spec.ts --workers=1 --timeout=180000 --headed` without a display). Spec skips with a clear message if Resend API key is missing.
- **Confirmation.** After pay, heading **4-Session Package confirmed** (or chosen size) and URL `/booking-complete` with `session_id=`.
- **Schedule URL.** Helper `waitForPackageScheduleUrl` polls Resend since test start; `page.goto(scheduleUrl)` shows heading **Schedule your package sessions**.
- **Save session 1.** `scheduleFirstPackageSession` clicks **Schedule**, fills calendar via `[data-slot="calendar"]`, clicks **SAVE SESSION**. Success text **Calendar event created. Check your email for the invitation.** appears.
- **Read-back.** `expectFirstPackageSessionScheduled` sees copy like **Schedule 3 more sessions to complete your booking.** and an **Upcoming** label.
- **Proof.** Screenshot scheduling page after save; optional second screenshot of confirmation email metadata in test logs (not the secret API key).

## Gotchas

- Package proof creates real Convex bookings and Google Calendar events; serialize with other payment tests.
- Resend polling defaults to a 60s timeout (`e2e/helpers/resend.ts`); the package scripts pass `--timeout=90000`.
- Do not mint schedule tokens manually or skip email by calling Convex mutations.
- `bun run test:e2e:package-schedule` is an alias of the package payment spec; same constraints apply.
