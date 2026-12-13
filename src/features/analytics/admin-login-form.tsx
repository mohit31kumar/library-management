"use client";

import { type FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { control, panel, primary } from "./admin-ui";
import { BookOpen, LockKeyhole, LogIn, UserRound } from "lucide-react";

export function AdminLoginForm() {
  const router=useRouter();
  const [id,setId]=useState("");
  const [password,setPassword]=useState("");
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(busy)return;
    setBusy(true);setError("");
    try{
      const response=await fetch("/api/admin/auth/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id,password})});
      const data:{success?:boolean;error?:string}=await response.json();
      if(!response.ok||!data.success){setError(data.error||"Invalid credentials.");return;}
      router.replace("/admin");router.refresh();
    }catch{setError("Unable to connect to the library application.");}
    finally{setBusy(false);}
  }
  return <div className="admin-console flex min-h-screen flex-col bg-[#f7f8fa] font-sans text-slate-900">
    <header className="flex items-center gap-3 border-b border-slate-200 bg-white px-5 py-4 sm:px-8">
      <span className="flex size-10 items-center justify-center rounded-lg bg-blue-700 text-white"><BookOpen size={21}/></span><div><p className="text-sm font-semibold">Library Management</p><p className="mt-0.5 text-xs text-slate-500">Poornima University</p></div>
    </header>
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className={panel+" w-full max-w-[420px] p-6 sm:p-8"}>
        <h1 className="text-2xl font-semibold tracking-tight">Admin sign in</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">Sign in to manage library attendance and records.</p>
        <form onSubmit={submit} className="mt-7 space-y-5">
          <label className="block text-sm font-medium text-slate-700">Admin ID
            <div className="relative mt-2"><UserRound size={17} className="pointer-events-none absolute left-3 top-3 text-slate-500"/><input className={control+" pl-10"} autoComplete="username" value={id} onChange={e=>setId(e.target.value)} required/></div>
          </label>
          <label className="block text-sm font-medium text-slate-700">Password
            <div className="relative mt-2"><LockKeyhole size={17} className="pointer-events-none absolute left-3 top-3 text-slate-500"/><input className={control+" pl-10"} type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required/></div>
          </label>
          {error&&<p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
          <button type="submit" disabled={busy} className={primary+" w-full"}><LogIn size={17}/>{busy?"Signing in…":"Sign in"}</button>
        </form>
      </div>
    </main>
  </div>;
}
