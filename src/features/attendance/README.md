# Student / Faculty Attendance Feature

The kiosk follows the application feature-based React structure. The home route
(`src/app/page.tsx`) loads the existing style assets and renders `StudentPanel`.

- `student-panel.tsx` composes the existing kiosk layout.
- `components/` contains the login overlay, clock, live report, visitor table,
  registration UI and credits.
- `hooks/use-student-kiosk.ts` owns session state, keyboard handling, polling,
  transition timing, validation and attendance submission.
- `services/kiosk-api.ts` owns typed requests to the existing kiosk APIs.
- `kiosk-model.ts` owns state transitions, timing constants and clock formatting.
- `validation.ts`, `time.ts` preserve existing registration and attendance rules.
- `student-frosted.css` is the approved scoped styling layer over the unchanged
  original stylesheet and campus/logo assets (`public/student-legacy/`).

Student and faculty use the same kiosk login and existing status/check API
sequence. React state replaces manually attached DOM handlers and raw HTML
injection. The unused Flask hidden form is removed; the existing request payload
remains role + code. Global keyboard controls, the 200 ms role-selection transition, 15-second polling
and four-second notification are preserved.

The developer credits use a compact glass signature with an expandable team
section. The four original developer credits and mentor attribution are retained.
The disclosure supports keyboard activation, Escape, outside pointer/focus
dismissal and reduced motion, and is disabled during login and enrollment so
attendance actions always take priority.

The legacy files in `lagacy/` remain reference copies. No database schema,
authentication endpoints or attendance operations are changed. Verification
uses deterministic component renders, existing asset-parity tests, state and
request tests; live database verification is required before deployment.
