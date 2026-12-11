# Student/Faculty Portal — Phase 03

The Next.js home page is an exact-UI migration of Students/index.html:
- trusted static legacy HTML DOM, unchanged stylesheet, original background/logo bytes,
  original Jost font, glass overlay, clock, summary, live inside table, keyboard flow,
  animated logo, and credits;
- only obsolete Flask Jinja placeholders and duplicated invisible toast were replaced;
- no visual redesign, no Tailwind classes added to the existing student interface.

A client controller connects existing visible controls to protected API routes.
The backend uses kiosk credentials configured through environment variables,
signed HttpOnly sessions, read-only status/statistics, and transactional check-in/out.
No legacy plaintext password verification is used.

Status: CI validates styling/assets byte equality and TypeScript/route build.
Functional attendance with a real MySQL/MariaDB database and visual screenshots
must still be verified locally before deployment.
