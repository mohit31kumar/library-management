"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export function DeveloperLogin() {
  const router = useRouter();
  const [id, setId] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/developer/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, password }),
      });
      const body: { success?: boolean; error?: string } = await response.json();
      if (!response.ok || !body.success) throw new Error(body.error || "Could not sign in.");
      router.replace("/developer");
      router.refresh();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Unable to sign in.");
    } finally {
      setBusy(false);
    }
  }
  return <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#080e18] p-5 text-slate-100">
    <div aria-hidden="true" className="pointer-events-none absolute -top-44 left-1/2 size-[34rem] -translate-x-1/2 rounded-full bg-cyan-500/10 blur-[110px]" />
    <div className="relative w-full max-w-[460px] rounded-[28px] border border-slate-700/60 bg-[#111b2b] p-7 shadow-2xl shadow-black/35 sm:p-10">
      <div className="mb-9 flex items-center gap-3">
        <div className="flex size-12 items-center justify-center rounded-2xl border border-cyan-300/25 bg-cyan-300/10 font-mono text-xl font-bold text-cyan-300">$_</div>
        <div><p className="text-sm font-bold tracking-wide">Library DevTools</p><p className="mt-1 text-xs text-slate-400">Restricted developer access</p></div>
      </div>
      <span className="rounded-full border border-cyan-300/25 bg-cyan-300/5 px-3 py-1 text-xs font-medium text-cyan-300">Workspace authentication</span>
      <h1 className="mt-6 text-3xl font-semibold tracking-tight">Developer sign in</h1>
      <p className="mt-3 text-sm leading-6 text-slate-400">Use your dedicated developer credentials to manage workspace files and access the local terminal.</p>
      <form onSubmit={onSubmit} className="mt-8 space-y-5">
        <label className="block text-sm font-medium text-slate-200">Developer ID
          <input value={id} autoComplete="username" onChange={(event) => setId(event.target.value)} required
            className="mt-2 block w-full rounded-xl border border-slate-600 bg-[#0a1422] px-4 py-3.5 text-white outline-none focus:border-cyan-400" />
        </label>
        <label className="block text-sm font-medium text-slate-200">Password
          <input type="password" value={password} autoComplete="current-password" onChange={(event) => setPassword(event.target.value)} required
            className="mt-2 block w-full rounded-xl border border-slate-600 bg-[#0a1422] px-4 py-3.5 text-white outline-none focus:border-cyan-400" />
        </label>
        {error && <p role="alert" className="rounded-xl border border-red-500/25 bg-red-500/10 p-3 text-sm text-red-200">{error}</p>}
        <button type="submit" disabled={busy} className="w-full rounded-xl bg-cyan-300 px-5 py-3.5 font-bold text-slate-950 transition hover:bg-cyan-200 disabled:opacity-50">
          {busy ? "Verifying..." : "Open workspace"}
        </button>
      </form>
      <p className="mt-7 border-t border-slate-700/50 pt-6 text-xs leading-5 text-slate-500">This account is separate from the library kiosk and the administrator dashboard.</p>
    </div>
  </main>;
}
