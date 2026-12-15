import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { allowedHttpOrigin, isPrivateLanAddress, lanHosts, matchesLanOrigin } from "../src/server/auth/lan-policy";
import { httpOptions } from "../scripts/http-options";

test("HTTP listener advertises only loopback and private IPv4 addresses with configurable bind and port", () => {
  assert.deepEqual(lanHosts(["192.168.1.12", "10.2.3.4", "192.168.1.12", "203.0.113.2", "0.0.0.0", "evil.test", "::1"]),
    ["localhost", "127.0.0.1", "192.168.1.12", "10.2.3.4"]);
  for (const address of ["172.16.0.1", "172.31.255.254", "169.254.1.5", "100.64.1.2"]) assert.equal(isPrivateLanAddress(address), true);
  for (const address of ["172.32.0.1", "100.128.0.1", "192.168.999.1", "8.8.8.8", "127.0.0.1", "192.168.1.1:3000"]) assert.equal(isPrivateLanAddress(address), false);
  assert.deepEqual(httpOptions(["start"], {}, ["192.168.1.12"]), {dev:false,host:"0.0.0.0",port:3000,hosts:["localhost","127.0.0.1","192.168.1.12"]});
  assert.deepEqual(httpOptions(["dev","-H","127.0.0.1","-p","3200"], {}, ["192.168.1.12"]), {dev:true,host:"127.0.0.1",port:3200,hosts:["localhost","127.0.0.1"]});
  assert.equal(httpOptions(["start"], {SERVER_PORT:"4000"}, []).port,4000);
  assert.throws(()=>httpOptions(["start"],{SERVER_HOST:"8.8.8.8"},[]));
  assert.throws(()=>httpOptions(["start"],{SERVER_PORT:"abc"},[]));
});

test("HTTP origin validation uses exact listener hosts, scheme and port only", () => {
  const hosts = lanHosts(["192.168.1.12","10.0.0.4"]);
  const check = (host:string, origin?:string, extra:Record<string,string>={}) =>
    matchesLanOrigin(new Headers({host,...(origin?{origin}:{}),...extra}),hosts.join(","));
  for (const host of hosts) assert.equal(check(host+":3000","http://"+host+":3000"),true);
  for (const origin of ["https://192.168.1.12:3000","http://10.0.0.4:3000","http://evil.test:3000","null","http://192.168.1.12:3001"]) assert.equal(check("192.168.1.12:3000",origin),false);
  assert.equal(check("192.168.1.12:3000"),false);
  assert.equal(check("192.168.1.13:3000","http://192.168.1.13:3000"),false);
  assert.equal(check("evil.test:3000","http://192.168.1.12:3000",{"x-forwarded-host":"192.168.1.12:3000","x-forwarded-proto":"http"}),false);
  assert.equal(allowedHttpOrigin("evil.test:3000",hosts),null);
  assert.equal(allowedHttpOrigin("192.168.1.12:80",hosts,80),"http://192.168.1.12");
  assert.equal(allowedHttpOrigin("192.168.1.12",hosts,80),"http://192.168.1.12");
  assert.equal(matchesLanOrigin(new Headers({host:"192.168.1.12:3200",origin:"http://192.168.1.12:3200"}),hosts.join(","),3200),true);
});

test("all production HTTP portals log in, and authenticated LAN developer sessions manage files and execute terminal commands",()=>{
  execFileSync(process.execPath,["--conditions=react-server","--import","tsx","-e",`
    const assert=require("node:assert/strict");
    const {randomBytes,scryptSync}=require("node:crypto");
    const {mkdtempSync,realpathSync,rmSync}=require("node:fs");
    const path=require("node:path"),os=require("node:os");
    const {NextRequest}=require("next/server");
    const kiosk=require("./src/app/api/auth/login/route.ts");
    const admin=require("./src/app/api/admin/auth/login/route.ts");
    const developer=require("./src/app/api/developer/auth/login/route.ts");
    const klogout=require("./src/app/api/auth/logout/route.ts");
    const alogout=require("./src/app/api/admin/auth/logout/route.ts");
    const dlogout=require("./src/app/api/developer/auth/logout/route.ts");
    const kioskSession=require("./src/app/api/auth/session/route.ts");
    const attendance=require("./src/app/api/attendance/check/route.ts");
    const files=require("./src/app/api/developer/files/route.ts");
    const terminal=require("./src/app/api/developer/terminal/route.ts");
    const auth=require("./src/server/developer/auth.ts");
    const {validateAdminToken}=require("./src/server/auth/admin-session.ts");
    const workspace=mkdtempSync(path.join(os.tmpdir(),"library-http-test-"));
    const pass="test-only-password";
    function hash(){const salt=randomBytes(16).toString("hex");return salt+":"+scryptSync(pass,salt,64).toString("hex");}
    Object.assign(process.env,{
      NODE_ENV:"production",LIBRARY_HTTP_HOSTS:"localhost,127.0.0.1,192.168.1.12,10.0.0.4",LIBRARY_HTTP_PORT:"3000",
      APP_ORIGIN:"https://obsolete.example",LIBRARY_LAN_HTTPS:"true",
      KIOSK_LOGIN_ID:"desk-test",KIOSK_PASSWORD_HASH:hash(),SESSION_SECRET:"k".repeat(48),
      ADMIN_LOGIN_ID:"admin-test",ADMIN_PASSWORD_HASH:hash(),ADMIN_SESSION_SECRET:"a".repeat(48),
      DEVELOPER_LOGIN_ID:"dev-test",DEVELOPER_PASSWORD_HASH:hash(),DEVELOPER_SESSION_SECRET:"d".repeat(48),
      DEVELOPER_WORKSPACE_ROOT:workspace
    });
    for(const key of ["DEVELOPER_PANEL_ENABLED","DEVELOPER_TERMINAL_ENABLED","DEVELOPER_LAN_TERMINAL_ENABLED"])delete process.env[key];
    function req(route,body,opts={}){
      const host=opts.host||"192.168.1.12:3000";
      const headers={host,"content-type":"application/json",...(opts.origin===null?{}:{origin:opts.origin||"http://"+host}),...(opts.cookie?{cookie:opts.cookie}:{})};
      return new NextRequest("http://localhost:3000"+route,{method:body===undefined?"GET":"POST",headers,...(body===undefined?{}:{body:JSON.stringify(body)})});
    }
    function cookie(response){assert.equal(response.status,200);const c=response.headers.get("set-cookie");assert.match(c,/HttpOnly/i);assert.match(c,/SameSite=Strict/i);assert.doesNotMatch(c,/; Secure/i);assert.doesNotMatch(c,/Domain=/i);return c.split(";")[0];}
    const devLogin="/api/developer/auth/login",devCredentials={id:"dev-test",password:pass},terminalPath="/api/developer/terminal",filesPath="/api/developer/files";
    const second={host:"10.0.0.4:3000"},command={command:process.platform==="win32"?"cd":"pwd",cwd:"reports"};
    async function run(){
      const kc=cookie(await kiosk.POST(req("/api/auth/login",{id:"desk-test",pass})));
      const ac=cookie(await admin.POST(req("/api/admin/auth/login",{id:"admin-test",password:pass})));
      assert.match(kc,/^library_kiosk_http=/);assert.match(ac,/^library_admin_http=/);
      assert.equal((await kioskSession.GET(req("/api/auth/session",undefined,{cookie:kc})).json()).success,true);
      assert.equal(validateAdminToken(ac.split("=")[1]),true);assert.equal(validateAdminToken(kc.split("=")[1]),false);
      assert.equal((await attendance.POST(req("/api/attendance/check",{role:"Faculty",code:"01234"},{cookie:kc}))).status,400);
      assert.equal((await kiosk.POST(req("/api/auth/login",{id:"desk-test",pass},{origin:null}))).status,403);
      assert.equal((await admin.POST(req("/api/admin/auth/login",{id:"admin-test",password:pass},{host:"192.168.1.13:3000"}))).status,403);
      const dc=cookie(await developer.POST(req(devLogin,devCredentials,second)));
      assert.match(dc,/^library_developer_http=/);
      const session={...second,cookie:dc};
      assert.equal((await files.GET(req(filesPath,undefined,second))).status,401);
      assert.equal((await files.GET(req(filesPath,undefined,{...second,cookie:ac}))).status,401);
      assert.equal((await terminal.POST(req(terminalPath,command,second))).status,401);
      assert.equal((await terminal.POST(req(terminalPath,command,{...second,cookie:ac}))).status,401);
      const create={action:"create",path:"",name:"reports",type:"folder"};
      assert.equal((await files.POST(req(filesPath,create,{...session,origin:"http://evil.test:3000"}))).status,403);
      assert.equal((await files.POST(req(filesPath,create,session))).status,200);
      const listing=await files.GET(req(filesPath,undefined,session));
      assert.equal(listing.status,200);assert.ok((await listing.json()).entries.some(item=>item.name==="reports"));
      assert.equal((await terminal.POST(req(terminalPath,command,{...session,origin:"https://10.0.0.4:3000"}))).status,403);
      assert.equal((await terminal.POST(req(terminalPath,command,{...session,origin:"http://192.168.1.12:3000"}))).status,403);
      const result=await terminal.POST(req(terminalPath,command,session));
      assert.equal(result.status,200);const output=await result.json();assert.equal(output.success,true);assert.equal(output.output.trim(),path.join(realpathSync(workspace),"reports"));
      process.env.DEVELOPER_TERMINAL_ENABLED="false";
      const restricted=cookie(await developer.POST(req(devLogin,devCredentials,second)));
      assert.equal((await files.GET(req(filesPath,undefined,{...second,cookie:restricted}))).status,200);
      assert.equal((await terminal.POST(req(terminalPath,command,{...second,cookie:restricted}))).status,403);
      process.env.DEVELOPER_TERMINAL_ENABLED="true";
      assert.equal((await terminal.POST(req(terminalPath,command,{...second,cookie:restricted}))).status,401);
      process.env.DEVELOPER_PANEL_ENABLED="false";
      assert.equal((await developer.POST(req(devLogin,devCredentials,second))).status,403);
      assert.equal((await files.GET(req(filesPath,undefined,session))).status,401);
      assert.equal(auth.developerPanelEnabled(),false);
      process.env.DEVELOPER_PANEL_ENABLED="true";
      const logout=dlogout.POST(req("/api/developer/auth/logout",{},session));
      for(const response of [logout,klogout.POST(req("/api/auth/logout",{},{cookie:kc})),await alogout.POST(req("/api/admin/auth/logout",{},{cookie:ac}))]){
        assert.equal(response.status,200);assert.match(response.headers.get("set-cookie"),/Max-Age=0/i);assert.doesNotMatch(response.headers.get("set-cookie"),/; Secure/i);
      }
    }
    run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>rmSync(workspace,{recursive:true,force:true}));
  `],{stdio:"pipe"});
});
