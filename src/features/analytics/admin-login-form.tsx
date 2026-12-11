"use client";

import { type FormEvent, useState } from "react";

export function AdminLoginForm() {
  const [id, setId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, password }),
      });
      const data: { success?: boolean; error?: string } = await response.json();
      if (!response.ok || !data.success) {
        setError(data.error ?? "Unable to sign in.");
        return;
      }
      window.location.assign("/admin");
    } catch {
      setError("Unable to connect to the application.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#080e1b] text-slate-100">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-8">
        <div className="flex items-center gap-3 text-sm font-bold tracking-wide">
          <div className="flex size-10 items-center justify-center rounded-xl bg-emerald-400 text-slate-950">LM</div>
          Library Management
        </div>
        <div className="rounded-full border border-slate-700 px-4 py-2 text-xs text-slate-400">Administrator access</div>
      </header>
      <main className="mx-auto flex min-h-[75vh] max-w-6xl items-center justify-center px-6 pb-14">
        <div className="w-full max-w-md rounded-3xl border border-slate-700/80 bg-[#111c2d] p-8 shadow-2xl shadow-black/20 sm:p-10">
          <span className="text-xs font-bold uppercase tracking-[.24em] text-emerald-400">Secure portal</span>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight">Welcome back</h1>
          <p className="mt-3 text-sm leading-6 text-slate-400">Sign in to monitor live library activity, manage records and export reports.</p>
          <form className="mt-8 space-y-5" onSubmit={submit}>
            <label className="block text-sm font-medium text-slate-300">
              Admin ID
              <input autoComplete="username" value={id} onChange={(e) => setId(e.target.value)} required
                className="mt-2 block w-full rounded-xl border border-slate-700 bg-[#0b1422] px-4 py-3.5 text-slate-100 outline-none focus:border-emerald-400" />
            </label>
            <label className="block text-sm font-medium text-slate-300">
              Password
              <input autoComplete="current-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required
                className="mt-2 block w-full rounded-xl border border-slate-700 bg-[#0b1422] px-4 py-3.5 text-slate-100 outline-none focus:border-emerald-400" />
            </label>
            {error && <p role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}
            <button type="submit" disabled={busy}
              className="w-full rounded-xl bg-emerald-400 px-5 py-3.5 font-semibold text-slate-950 transition hover:bg-emerald-300 disabled:opacity-60">
              {busy ? "Signing in..." : "Sign in to dashboard"}
            </button>
          </form>
          <p className="mt-7 text-center text-xs text-slate-500">Admin credentials are separate from the student kiosk.</p>
        </div>
      </main>
    </div>
  );
}
