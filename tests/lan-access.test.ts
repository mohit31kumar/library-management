import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { isPrivateLanAddress, lanHosts, matchesLanOrigin } from "../src/server/auth/lan-policy";

test("LAN launcher advertises only loopback and assigned private IPv4 addresses", () => {
  assert.deepEqual(lanHosts(["192.168.1.12", "10.2.3.4", "192.168.1.12", "203.0.113.2", "0.0.0.0", "evil.test", "::1"]),
    ["localhost", "127.0.0.1", "192.168.1.12", "10.2.3.4"]);
  for (const address of ["172.16.0.1", "172.31.255.254", "169.254.1.5", "100.64.1.2"]) {
    assert.equal(isPrivateLanAddress(address), true);
  }
  for (const address of ["172.32.0.1", "100.128.0.1", "192.168.999.1", "8.8.8.8", "127.0.0.1", "192.168.1.1:3000"]) {
    assert.equal(isPrivateLanAddress(address), false);
  }
});

test("LAN authentication requires an exact startup host, origin, and port", () => {
  const allowed = "192.168.1.12,10.0.0.4";
  const check = (host: string, origin?: string, extra: Record<string, string> = {}) =>
    matchesLanOrigin(new Headers({ host, ...(origin ? { origin } : {}), ...extra }), allowed);
  for (const host of ["localhost", "127.0.0.1", "192.168.1.12", "10.0.0.4"]) {
    assert.equal(check(host + ":3000", "http://" + host + ":3000"), true);
  }
  assert.equal(check("192.168.1.12:3000", "http://10.0.0.4:3000"), false);
  assert.equal(check("192.168.1.12:3000", "https://192.168.1.12:3000"), false);
  assert.equal(check("192.168.1.12:3000", "http://evil.test:3000"), false);
  assert.equal(check("192.168.1.12:3000", "null"), false);
  assert.equal(check("192.168.1.12:3000"), false);
  assert.equal(check("192.168.1.13:3000", "http://192.168.1.13:3000"), false);
  assert.equal(check("192.168.1.12:3001", "http://192.168.1.12:3001"), false);
  assert.equal(check("evil.test:3000", "http://192.168.1.12:3000", {
    "x-forwarded-host": "192.168.1.12:3000", "x-forwarded-proto": "http",
  }), false);
  const secureHeaders = new Headers({ host: "192.168.1.12:3000", origin: "https://192.168.1.12:3000" });
  assert.equal(matchesLanOrigin(secureHeaders, allowed, "https"), true);
  secureHeaders.set("origin", "http://192.168.1.12:3000");
  assert.equal(matchesLanOrigin(secureHeaders, allowed, "https"), false);
});

test("LAN sessions support HTTP and HTTPS for kiosk, admin, and developer access", () => {
  execFileSync(process.execPath, ["--conditions=react-server", "--import", "tsx", "-e", `
    const assert = require("node:assert/strict");
    const { randomBytes, scryptSync } = require("node:crypto");
    const { mkdirSync, mkdtempSync, realpathSync, rmSync } = require("node:fs");
    const { tmpdir } = require("node:os");
    const path = require("node:path");
    const { NextRequest } = require("next/server");
    const kiosk = require("./src/app/api/auth/login/route.ts");
    const admin = require("./src/app/api/admin/auth/login/route.ts");
    const kioskLogout = require("./src/app/api/auth/logout/route.ts");
    const adminLogout = require("./src/app/api/admin/auth/logout/route.ts");
    const kioskSession = require("./src/app/api/auth/session/route.ts");
    const attendance = require("./src/app/api/attendance/check/route.ts");
    const developer = require("./src/app/api/developer/auth/login/route.ts");
    const developerLogout = require("./src/app/api/developer/auth/logout/route.ts");
    const developerFiles = require("./src/app/api/developer/files/route.ts");
    const terminalRoute = require("./src/app/api/developer/terminal/route.ts");
    const devAuth = require("./src/server/developer/auth.ts");
    const devTerminal = require("./src/server/developer/terminal.ts");
    const devWorkspace = require("./src/server/developer/workspace.ts");
    const { sameOrigin, secureSessionCookie } = require("./src/server/auth/session.ts");
    const { validateAdminToken } = require("./src/server/auth/admin-session.ts");
    function hash(password) {
      const salt = randomBytes(16).toString("hex");
      return salt + ":" + scryptSync(password,salt,64).toString("hex");
    }
    Object.assign(process.env, {
      NODE_ENV:"production", LIBRARY_LAN_MODE:"true", LIBRARY_LAN_HTTPS:"false",
      LIBRARY_LAN_HOSTS:"192.168.1.12,10.0.0.4",
      APP_ORIGIN:"https://old.example.test",
      KIOSK_LOGIN_ID:"desk-test", KIOSK_PASSWORD_HASH:hash("test-password-only"), SESSION_SECRET:"k".repeat(48),
      ADMIN_LOGIN_ID:"admin-test", ADMIN_PASSWORD_HASH:hash("test-password-only"), ADMIN_SESSION_SECRET:"a".repeat(48),
      DEVELOPER_PANEL_ENABLED:"true", DEVELOPER_TERMINAL_ENABLED:"true", DEVELOPER_LAN_TERMINAL_ENABLED:"false",
      DEVELOPER_LOGIN_ID:"dev-test", DEVELOPER_PASSWORD_HASH:hash("test-password-only"), DEVELOPER_SESSION_SECRET:"d".repeat(48),
    });
    const origin = "http://192.168.1.12:3000";
    function req(path, body, opts = {}) {
      const host = opts.host || "192.168.1.12:3000";
      const headers = {host, "content-type":"application/json", ...(opts.origin === null ? {} : {origin:opts.origin || origin})};
      if (opts.cookie) headers.cookie = opts.cookie;
      return new NextRequest(opts.url || "http://localhost:3000" + path, {
        method:body === undefined ? "GET" : "POST", headers,
        ...(body === undefined ? {} : {body:JSON.stringify(body)}),
      });
    }
    async function run() {
      const k = await kiosk.POST(req("/api/auth/login",{id:"desk-test",pass:"test-password-only"}));
      const a = await admin.POST(req("/api/admin/auth/login",{id:"admin-test",password:"test-password-only"}));
      for (const response of [k,a]) {
        assert.equal(response.status,200);
        const cookie = response.headers.get("set-cookie");
        assert.match(cookie,/HttpOnly/i); assert.match(cookie,/SameSite=Strict/i);
        assert.doesNotMatch(cookie,/; Secure/i); assert.doesNotMatch(cookie,/Domain=/i);
      }
      const kc = k.headers.get("set-cookie").split(";")[0], ac = a.headers.get("set-cookie").split(";")[0];
      assert.equal((await kioskSession.GET(req("/api/auth/session",undefined,{cookie:kc}))).status,200);
      assert.equal((await kioskSession.GET(req("/api/auth/session",undefined,{cookie:kc})).json()).success,true);
      assert.equal(validateAdminToken(ac.split("=")[1]),true);
      assert.equal(validateAdminToken(kc.split("=")[1]),false);
      assert.equal((await attendance.POST(req("/api/attendance/check",{role:"Faculty",code:"01234"},{cookie:kc}))).status,400);
      assert.equal((await attendance.POST(req("/api/attendance/check",{role:"Faculty",code:"01234"},{cookie:kc,origin:"http://evil.test:3000"}))).status,403);
      assert.equal((await kiosk.POST(req("/api/auth/login",{id:"desk-test",pass:"test-password-only"},{origin:null}))).status,403);
      assert.equal((await admin.POST(req("/api/admin/auth/login",{id:"admin-test",password:"test-password-only"},{host:"192.168.1.13:3000",origin:"http://192.168.1.13:3000"}))).status,403);
      for(const response of [kioskLogout.POST(req("/api/auth/logout",{},{cookie:kc})),await adminLogout.POST(req("/api/admin/auth/logout",{},{cookie:ac}))]) {
        assert.equal(response.status,200);
        assert.match(response.headers.get("set-cookie"),/Max-Age=0/i);
        assert.doesNotMatch(response.headers.get("set-cookie"),/; Secure/i);
      }
      const devCredentials = {id:"dev-test", password:"test-password-only"};
      const devLogin = "/api/developer/auth/login";
      process.env.DEVELOPER_PANEL_ENABLED="false";
      assert.equal((await developer.POST(req(devLogin,devCredentials))).status,403);
      assert.equal(devAuth.developerPanelEnabled(),false);
      assert.throws(()=>devAuth.issueDeveloperSession("dev-test"));
      assert.throws(()=>devWorkspace.developerWorkspaceSetting());
      process.env.DEVELOPER_PANEL_ENABLED="true";
      process.env.NODE_ENV="development";
      await assert.rejects(devTerminal.runLocalCommand("pwd"),/disabled/i);
      process.env.NODE_ENV="production";
      const secondLanAddress = {host:"10.0.0.4:3000",origin:"http://10.0.0.4:3000"};
      assert.equal((await developer.POST(req(devLogin,devCredentials,{...secondLanAddress,origin}))).status,403);

      const workspace = mkdtempSync(path.join(tmpdir(),"library-lan-test-"));
      process.env.DEVELOPER_WORKSPACE_ROOT = workspace;
      const terminalPath = "/api/developer/terminal";
      const command = {command:process.platform === "win32" ? "cd" : "pwd",cwd:"reports"};
      try {
        const login = await developer.POST(req(devLogin,devCredentials,secondLanAddress));
        assert.equal(login.status,200);
        const cookie = login.headers.get("set-cookie");
        assert.match(cookie,/HttpOnly/i);
        assert.match(cookie,/SameSite=Strict/i);
        assert.doesNotMatch(cookie,/; Secure/i);
        assert.doesNotMatch(cookie,/Domain=/i);
        const session = {...secondLanAddress,cookie:cookie.split(";")[0]};
        const files = "/api/developer/files";
        assert.equal((await developerFiles.GET(req(files,undefined,secondLanAddress))).status,401);
        assert.equal((await developerFiles.GET(req(files,undefined,{...secondLanAddress,cookie:ac}))).status,401);
        const create = {action:"create",path:"",name:"sample.txt",type:"file"};
        assert.equal((await developerFiles.POST(req(files,create,{...session,origin}))).status,403);
        assert.equal((await developerFiles.POST(req(files,create,session))).status,200);
        const listing = await developerFiles.GET(req(files,undefined,session));
        assert.equal(listing.status,200);
        assert.deepEqual((await listing.json()).entries.map(entry=>entry.name),["sample.txt"]);
        process.env.DEVELOPER_LAN_TERMINAL_ENABLED="true";
        assert.equal((await terminalRoute.POST(req(terminalPath,command,session))).status,403);
        process.env.DEVELOPER_LAN_TERMINAL_ENABLED="false";
        const logout = developerLogout.POST(req("/api/developer/auth/logout",{},session));
        assert.equal(logout.status,200);
        assert.match(logout.headers.get("set-cookie"),/Max-Age=0/i);
        assert.doesNotMatch(logout.headers.get("set-cookie"),/; Secure/i);

        process.env.LIBRARY_LAN_HTTPS="true";
        const httpsLan = {origin:"https://192.168.1.12:3000"};
        const tlsTerminal = {...httpsLan,url:"https://localhost:3000" + terminalPath};
        assert.equal((await developer.POST(req(devLogin,devCredentials))).status,403);
        const secureDeveloper = await developer.POST(req(devLogin,devCredentials,httpsLan));
        const secureKiosk = await kiosk.POST(req("/api/auth/login",{id:"desk-test",pass:"test-password-only"},httpsLan));
        const secureAdmin = await admin.POST(req("/api/admin/auth/login",{id:"admin-test",password:"test-password-only"},httpsLan));
        for (const response of [secureDeveloper,secureKiosk,secureAdmin]) {
          assert.equal(response.status,200);
          assert.match(response.headers.get("set-cookie"),/; Secure/i);
        }
        const secureSession = {...httpsLan,cookie:secureDeveloper.headers.get("set-cookie").split(";")[0]};
        const secureLogout = developerLogout.POST(req("/api/developer/auth/logout",{},secureSession));
        assert.equal(secureLogout.status,200);
        assert.match(secureLogout.headers.get("set-cookie"),/; Secure/i);
        assert.equal((await terminalRoute.POST(req(terminalPath,command,{...tlsTerminal,cookie:secureSession.cookie}))).status,403);

        process.env.DEVELOPER_LAN_TERMINAL_ENABLED="true";
        assert.equal((await terminalRoute.POST(req(terminalPath,command,tlsTerminal))).status,401);
        for (const oldCookie of [session.cookie, secureSession.cookie, ac]) {
          assert.equal((await terminalRoute.POST(req(terminalPath,command,{...tlsTerminal,cookie:oldCookie}))).status,401);
        }
        const terminalLogin = await developer.POST(req(devLogin,devCredentials,httpsLan));
        assert.equal(terminalLogin.status,200);
        const terminalCookie = terminalLogin.headers.get("set-cookie");
        assert.match(terminalCookie,/; Secure/i);
        const terminalSession = {...tlsTerminal,cookie:terminalCookie.split(";")[0]};
        assert.equal((await terminalRoute.POST(req(terminalPath,command,{...terminalSession,origin}))).status,403);
        assert.equal((await terminalRoute.POST(req(terminalPath,command,{...terminalSession,url:"http://localhost:3000" + terminalPath}))).status,403);

        const reports = path.join(workspace,"reports");
        mkdirSync(reports);
        const executed = await terminalRoute.POST(req(terminalPath,command,terminalSession));
        assert.equal(executed.status,200);
        const result = await executed.json();
        assert.equal(result.success,true);
        assert.equal(result.output.trim(),realpathSync(reports));
      } finally {
        rmSync(workspace,{recursive:true,force:true});
      }

      delete process.env.LIBRARY_LAN_MODE;
      await assert.rejects(devTerminal.runLocalCommand(command.command),/disabled/i);
      const https = req("/api/admin/auth/login",{id:"admin-test",password:"test-password-only"},{
        host:"old.example.test",origin:"https://old.example.test",url:"http://localhost:3000/api/admin/auth/login"
      });
      assert.equal(sameOrigin(https),true);
      assert.equal(secureSessionCookie(https),true);
      assert.match((await admin.POST(https)).headers.get("set-cookie"),/; Secure/i);
      assert.equal(sameOrigin(req("/api/admin/auth/login",{})),false);
      assert.equal(devAuth.developerPanelEnabled(),true);
    }
    run().catch(error=>{console.error(error);process.exitCode=1});
  `], { stdio: "pipe" });
});
