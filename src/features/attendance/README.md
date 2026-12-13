# Student/Faculty Portal — Phase 03

The Next.js home page retains the original Students/index.html layout and interaction flow:
- trusted static legacy HTML DOM, unchanged stylesheet, original background/logo bytes,
  original Jost font, glass overlay, clock, summary, live inside table, keyboard flow,
  animated logo, and credits;
- only obsolete Flask Jinja placeholders and duplicated invisible toast were replaced;
- the refined frosted glass appearance is provided by a separate, scoped
  `student-frosted.css` paint-only layer, leaving the original stylesheet, assets,
  component geometry, selectors, transitions and controller unchanged.

A client controller connects existing visible controls to protected API routes.
The backend uses kiosk credentials configured through environment variables,
signed HttpOnly sessions, read-only status/statistics, and transactional check-in/out.
No legacy plaintext password verification is used.

Status: the original stylesheet and image assets remain covered by byte-equality
tests. The frosted layer was verified in Chromium at 1440 × 900 with simulated
API responses: login, idle, role selection and registration retained their
original component geometry; keyboard and attendance interactions were exercised.
Live MySQL/MariaDB attendance verification is still required before deployment.
