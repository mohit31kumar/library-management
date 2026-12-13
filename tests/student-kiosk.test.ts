import assert from "node:assert/strict";
import test from "node:test";
import { initialFlow, kioskFlowReducer as reduce, kioskTimings, formatKioskClock } from "../src/features/attendance/kiosk-model";
import { kioskApi } from "../src/features/attendance/services/kiosk-api";

test("kiosk flow preserves original animation timings and keyboard transitions", () => {
  assert.deepEqual(kioskTimings, { open: 400, choose: 200, close: 500, toast: 4000, refresh: 15000 });
  let state = reduce(initialFlow, { type: "open" });
  assert.equal(state.phase, "opening");
  assert.equal(reduce(state, { type: "open" }), state);
  state = reduce(state, { type: "show-roles" });
  state = reduce(state, { type: "switch-role" });
  assert.equal(state.role, "Faculty");
  state = reduce(state, { type: "show-enrollment" });
  assert.equal(state.content, "enrollment");
  state = reduce(state, { type: "input", code: "01234" });
  assert.equal(state.code, "01234"); // preserve raw input so validation can reject it by role.
  state = reduce(state, { type: "error", message: "Invalid" });
  state = reduce(state, { type: "input", code: "1234" });
  assert.equal(state.error, "");
  state = reduce(state, { type: "close" });
  assert.equal(state.content, "enrollment"); // keep the existing fade-out content during animation.
  state = reduce(state, { type: "reset" });
  assert.deepEqual(state, { ...initialFlow, content: null });
});

test("role click and Escape cancel pending opening/role animation without reopening", () => {
  const opening = reduce(initialFlow, {type:"open"});
  const closing = reduce(opening, {type:"close"});
  assert.equal(reduce(closing,{type:"show-roles"}), closing);
  const roles = reduce(opening,{type:"show-roles"});
  const choosing = reduce(roles,{type:"choose-role",role:"Faculty"});
  assert.equal(choosing.phase,"choosing");
  assert.equal(reduce(choosing,{type:"choose-role",role:"Student"}),choosing);
  const canceled = reduce(choosing,{type:"close"});
  assert.equal(reduce(canceled,{type:"show-enrollment"}),canceled);
  assert.equal(reduce(choosing,{type:"show-enrollment"}).role,"Faculty");
});

test("the kiosk clock retains local 24-hour formatting", () => {
  const date = new Date(2026,11,13,9,4,3);
  assert.deepEqual(formatKioskClock(date), { clock:"09:04:03", date:"Sunday, December 13, 2026" });
});

test("feature API retains session, live, login, status/check and logout contracts", async (t) => {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  t.mock.method(globalThis, "fetch", async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    return new Response(JSON.stringify({ success:true }), { status:200 });
  });
  const signal = new AbortController().signal;
  await kioskApi.session(signal);
  await kioskApi.login("test", "test-only", signal);
  await kioskApi.stats(signal);
  await kioskApi.inside(signal);
  const visitor = {role:"Student" as const,code:"01234"};
  await kioskApi.status(visitor,signal);
  await kioskApi.check(visitor,signal);
  await kioskApi.logout(signal);
  assert.deepEqual(calls.map(call=>call.url), ["/api/auth/session","/api/auth/login","/api/attendance/stats","/api/attendance/inside","/api/attendance/status","/api/attendance/check","/api/auth/logout"]);
  assert.equal(calls[0].init?.cache,"no-store");
  assert.deepEqual(JSON.parse(String(calls[1].init?.body)),{id:"test",pass:"test-only"});
  for (const call of calls.slice(4,6)) {
    assert.equal(call.init?.method,"POST");
    assert.deepEqual(JSON.parse(String(call.init?.body)),visitor);
  }
  assert.equal(calls[6].init?.method,"POST");
  assert.ok(calls.every(call=>call.init?.signal===signal));
});

test("API retains unauthorized status even without a JSON response", async (t) => {
  t.mock.method(globalThis, "fetch", async () => new Response("Unauthorized", {status:401}));
  const result = await kioskApi.stats(new AbortController().signal);
  assert.equal(result.status,401);
  assert.equal(result.ok,false);
});
