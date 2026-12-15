import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { StudentPanel } from "../src/features/attendance/student-panel";
import { LiveVisitors } from "../src/features/attendance/components/live-visitors";
import { DeveloperCredits } from "../src/features/attendance/components/developer-credits";
import { indiaClock, isEntryAllowed, endOfIndiaDay, formatPeakHour } from "../src/features/attendance/time";
import { parseVisitorIdentity } from "../src/features/attendance/validation";

test("the original student stylesheet is preserved byte-for-byte", () => {
  const original = readFileSync("lagacy/Students/style.css");
  const migrated = readFileSync("public/student-legacy/style.css");
  assert.deepEqual(migrated, original);
});

test("the original student background and logo are preserved byte-for-byte", () => {
  for (const asset of ["background.png", "logo.png"]) {
    assert.deepEqual(
      readFileSync("public/student-legacy/" + asset),
      readFileSync("lagacy/Students/" + asset),
    );
  }
});

test("original student interface markers and literal credits remain unchanged", () => {
  const original = readFileSync("lagacy/Students/index.html", "utf8");
  const studentMarkup = renderToStaticMarkup(createElement(StudentPanel)).replaceAll("&#x27;", "'");
  for (const marker of [
    'id="digital-clock"',
    'id="login-overlay"',
    'id="loginPanel"',
    'id="roleSelection"',
    'id="enrollInput"',
    'class="summary-panel"',
    'class="live-status-panel"',
    'class="logo" id="logo"',
    "Visitor's Log",
    "Under the supervision of Dr. Vipin Khatri",
  ]) {
    assert.ok(original.includes(marker) && studentMarkup.includes(marker), marker);
  }
  assert.ok(!studentMarkup.includes("{%"));
  assert.ok(!studentMarkup.includes("{{"));
});

test("student and faculty identifiers preserve their input contracts", () => {
  assert.deepEqual(parseVisitorIdentity({ role: "Student", code: "12345" }), { role: "Student", code: "12345" });
  assert.deepEqual(parseVisitorIdentity({ role: "Faculty", code: "1234" }), { role: "Faculty", code: "1234" });
  assert.equal(typeof parseVisitorIdentity({ role: "Student", code: "1234" }), "string");
  assert.deepEqual(parseVisitorIdentity({ role: "Faculty", code: "12345" }), { role: "Faculty", code: "12345" });
  for (const code of ["1000", "9999", "10000", "99999"]) {
    assert.deepEqual(parseVisitorIdentity({ role: "Faculty", code }), { role: "Faculty", code });
  }
  assert.deepEqual(parseVisitorIdentity({ role: "Student", code: "01234" }), { role: "Student", code: "01234" });
  for (const code of ["123", "123456", "0123", "01234", "12A34", "12 34", "1e4", "-1234", "1234.0"]) {
    assert.equal(typeof parseVisitorIdentity({ role: "Faculty", code }), "string", code);
  }
  assert.equal(typeof parseVisitorIdentity({ role: "Faculty", code: 12345 }), "string");
  assert.equal(typeof parseVisitorIdentity({ role: "Admin", code: "12345" }), "string");
});

test("Indian operating-hours rules match 07:00 through 22:59", () => {
  assert.equal(isEntryAllowed(6), false);
  assert.equal(isEntryAllowed(7), true);
  assert.equal(isEntryAllowed(19), true);
  assert.equal(isEntryAllowed(20), true);
  assert.equal(isEntryAllowed(22), true);
  assert.equal(isEntryAllowed(23), false);
  const nearMidnight = new Date("2026-12-11T18:28:00Z");
  assert.equal(indiaClock(nearMidnight).date, "2026-12-11");
  assert.equal(endOfIndiaDay(nearMidnight), Date.parse("2026-12-11T18:29:59.999Z"));
  assert.equal(formatPeakHour(0), "12 AM");
  assert.equal(formatPeakHour(12), "12 PM");
  assert.equal(formatPeakHour(18), "6 PM");
  assert.equal(formatPeakHour(null), "N/A");
});

test("React kiosk preserves visible structure and selector contracts without legacy markup injection", () => {
  const html = renderToStaticMarkup(createElement(StudentPanel));
  const requiredIds = ["digital-clock", "digital-date", "login-overlay", "login-id", "login-pass", "login-submit", "login-error",
    "entries-today", "currently-inside", "peak-hour", "logo", "loginPanel", "roleSelection", "enrollment", "enrollInput",
    "enrollError", "submitBtn", "main-ui", "logout-btn", "toast"];
  for (const id of requiredIds) assert.equal(html.split('id="'+id+'"').length, 2, id);
  assert.ok(html.includes('class="legacy-student-root" style="height:100%"'));
  assert.ok(html.includes('class="summary-panel"'));
  assert.ok(html.includes('class="live-status-panel"'));
  assert.ok(html.includes('class="developer-credits"'));
  assert.ok(html.includes('class="logo" id="logo" aria-hidden="true"'));
  assert.ok(html.includes('class="login-panel visible" id="loginPanel"><div id="roleSelection">'));
  assert.ok(html.includes('id="enrollment" class="hidden"><input'));
  assert.ok(html.includes('id="enrollment-shortcut">Press <kbd>Esc</kbd> to go back to role selection.'));
  assert.ok(html.includes('data-role="Student"'));
  assert.ok(html.includes('data-role="Faculty"'));
  assert.ok(!html.includes('id="enrollForm"'));
  assert.ok(!readFileSync("src/app/page.tsx", "utf8").includes("dangerouslySetInnerHTML"));
});

test("React visitor rows escape names and registration codes rather than injecting HTML", () => {
  const html = renderToStaticMarkup(createElement(LiveVisitors, { visitors: [{ code: "<script>", name: "<img src=x onerror=alert(1)>" }] }));
  assert.ok(html.includes("&lt;script&gt;"));
  assert.ok(html.includes("&lt;img src=x onerror=alert(1)&gt;"));
  assert.ok(!html.includes("<script>"));
  assert.ok(!html.includes("<img src=x"));
});

test("developer credits disclose all original developer names and batches without exposing hidden controls", () => {
  const markup = renderToStaticMarkup(createElement(DeveloperCredits, { interactive: true }));
  assert.match(markup, /data-expanded="false"/);
  assert.match(markup, /<button[^>]+class="credits-signature"[^>]+aria-expanded="false"/);
  const panelId = markup.match(/aria-controls="([^"]+)"/)?.[1];
  assert.ok(panelId && markup.includes('id="' + panelId + '"'));
  assert.ok(markup.includes('aria-hidden="true" inert=""'));
  for (const name of ["Sameer", "Aryan Gaikwad", "Kshitij", "Mohit Kumar", "B.Tech AIML", "2024–28", "BCA", "2024–27", "Under the supervision of Dr. Vipin Khatri"]) {
    assert.ok(markup.includes(name), name);
  }
  assert.ok(markup.includes('aria-label="Developer profiles"'));
  const inactive = renderToStaticMarkup(createElement(DeveloperCredits, { interactive: false }));
  assert.match(inactive, /<button[^>]+class="credits-signature"[^>]+disabled=""/);
});
