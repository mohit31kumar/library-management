import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { studentMarkup } from "../src/features/attendance/student-markup";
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

test("Indian operating-hours rules match 07:00 through 19:59", () => {
  assert.equal(isEntryAllowed(6), false);
  assert.equal(isEntryAllowed(7), true);
  assert.equal(isEntryAllowed(19), true);
  assert.equal(isEntryAllowed(20), false);
  const nearMidnight = new Date("2026-12-11T18:28:00Z");
  assert.equal(indiaClock(nearMidnight).date, "2026-12-11");
  assert.equal(endOfIndiaDay(nearMidnight), Date.parse("2026-12-11T18:29:59.999Z"));
  assert.equal(formatPeakHour(0), "12 AM");
  assert.equal(formatPeakHour(12), "12 PM");
  assert.equal(formatPeakHour(18), "6 PM");
  assert.equal(formatPeakHour(null), "N/A");
});

test("full student markup preserves the legacy body with a balanced outer container", () => {
  const source = readFileSync("lagacy/Students/index.html", "utf8");
  let body = source.slice(source.indexOf("<body>") + 6, source.lastIndexOf("</body>"));
  const jinjaStart = body.indexOf("{% if users_inside %}");
  const jinjaEnd = body.indexOf("{% endif %}") + "{% endif %}".length;
  assert.ok(jinjaStart >= 0 && jinjaEnd > jinjaStart);
  body = body.slice(0, jinjaStart) +
    '<tr><td colspan="3" style="text-align: center; padding: 20px;">The library is currently empty.</td></tr>' +
    body.slice(jinjaEnd);
  body = body.replace(/data-message="\{\{ toast_message \}\}"/g, 'data-message=""')
    .replace(/data-error="\{\{ 'true' if toast_type == 'error' else 'false' \}\}"/g, 'data-error="false"')
    .replace(/\{\{ url_for\('check_user'\) \}\}/g, "/api/attendance/check")
    .replace(/<script src="script.js"><\/script>/, "")
    .replace('<div id="toast" data-message="" data-error="false">\n  </div>', "")
    .replace(/(    <\/div>\n)(\s*)$/, "$1  </div>\n$2");
  assert.equal(studentMarkup, body);
});
