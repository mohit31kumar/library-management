"use client";

import { type FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, LockKeyhole, LogIn, ShieldCheck, UserRound } from "lucide-react";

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
  const input="mt-2 block w-full rounded-xl border border-[#dbe7f7] bg-[#f9fbff] px-4 py-3.5 text-sm text-[#1f3558] outline-none transition focus:border-[#4b91f8] focus:ring-2 focus:ring-[#4b91f82a]";
  return <div className="min-h-screen bg-[linear-gradient(135deg,#f5faff,#e8f3ff,#f6fbff)] font-sans text-[#223753]">
    <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-7">
      <div className="flex items-center gap-3"><span className="flex size-11 items-center justify-center rounded-xl bg-[#397ff5] text-white shadow-lg shadow-[#397ff53a]"><BookOpen size={24}/></span><div><p className="text-sm font-bold">Library Management</p><p className="mt-1 text-xs text-[#8a9ab0]">Admin Panel</p></div></div>
      <span className="hidden items-center gap-2 rounded-full border border-[#d9e8fa] bg-white/70 px-4 py-2 text-xs font-medium text-[#6590c8] sm:flex"><ShieldCheck size={15}/> Restricted administrator access</span>
    </header>
    <main className="relative mx-auto flex min-h-[76vh] max-w-6xl items-center justify-center px-6 pb-14">
      <div aria-hidden="true" className="pointer-events-none absolute -left-10 top-10 size-64 rounded-full bg-[#71b6ff2b] blur-[80px]"/>
      <div aria-hidden="true" className="pointer-events-none absolute -right-10 bottom-8 size-64 rounded-full bg-[#92e5d92c] blur-[80px]"/>
      <div className="relative w-full max-w-md rounded-[28px] border border-white bg-white/95 p-8 shadow-[0_25px_100px_#346ab92a] sm:p-10">
        <div className="mb-7 inline-flex items-center gap-2 rounded-full bg-[#eaf4ff] px-3 py-2 text-xs font-semibold text-[#347fe9]"><LockKeyhole size={14}/> Secure sign in</div>
        <h1 className="text-3xl font-extrabold tracking-tight text-[#17345c]">Welcome back</h1>
        <p className="mt-3 text-sm leading-6 text-[#8292aa]">Sign in to monitor real attendance, analyze trends and manage library records.</p>
        <form onSubmit={submit} className="mt-8 space-y-5">
          <label className="block text-sm font-semibold text-[#45607f]">Admin ID
            <div className="relative"><UserRound size={17} className="absolute left-4 top-[29px] text-[#91a7c4]"/><input className={input+" pl-11"} autoComplete="username" value={id} onChange={e=>setId(e.target.value)} required/></div>
          </label>
          <label className="block text-sm font-semibold text-[#45607f]">Password
            <div className="relative"><LockKeyhole size={17} className="absolute left-4 top-[29px] text-[#91a7c4]"/><input className={input+" pl-11"} type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required/></div>
          </label>
          {error&&<p role="alert" className="rounded-xl border border-[#f2c4c8] bg-[#fff2f3] px-4 py-3 text-sm text-[#c45162]">{error}</p>}
          <button type="submit" disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#397ff5] px-5 py-3.5 font-semibold text-white shadow-[0_8px_22px_#397ff535] hover:bg-[#2b70e7] disabled:opacity-50"><LogIn size={17}/>{busy?"Signing in…":"Sign in to dashboard"}</button>
        </form>
        <p className="mt-8 border-t border-[#edf2f9] pt-6 text-center text-xs text-[#99a8bb]">This is separate from student kiosk and developer authentication.</p>
      </div>
    </main>
  </div>;
}
