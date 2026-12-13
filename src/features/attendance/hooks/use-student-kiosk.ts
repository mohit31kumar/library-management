"use client";

import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { initialFlow, initialStats, kioskFlowReducer, kioskTimings, type KioskVisitor } from "../kiosk-model";
import { kioskApi } from "../services/kiosk-api";
import { parseVisitorIdentity, type VisitorRole } from "../validation";

export function useStudentKiosk() {
  const [flow, dispatch] = useReducer(kioskFlowReducer, initialFlow);
  const [loggedIn, setLoggedIn] = useState(false);
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [busy, setBusy] = useState<"login" | "visit" | null>(null);
  const [stats, setStats] = useState(initialStats);
  const [visitors, setVisitors] = useState<KioskVisitor[]>([]);
  const [toast, setToast] = useState({ message: "", visible: false });
  const lifetime = useRef<AbortController | null>(null);
  const liveRequest = useRef<AbortController | null>(null);
  const authenticated = useRef(false);
  const authVersion = useRef(0);
  const pending = useRef(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const setSession = useCallback((active: boolean) => {
    authVersion.current++;
    authenticated.current = active;
    setLoggedIn(active);
    if (!active) {
      liveRequest.current?.abort();
      dispatch({ type: "close" });
    }
  }, []);

  const refreshData = useCallback(async () => {
    if (!authenticated.current || !lifetime.current || lifetime.current.signal.aborted) return;
    liveRequest.current?.abort();
    const controller = new AbortController();
    liveRequest.current = controller;
    const version = authVersion.current;
    try {
      const [statsResponse, insideResponse] = await Promise.all([kioskApi.stats(controller.signal), kioskApi.inside(controller.signal)]);
      if (controller.signal.aborted || !authenticated.current || authVersion.current !== version) return;
      if (statsResponse.status === 401 || insideResponse.status === 401) { setSession(false); return; }
      if (statsResponse.ok && typeof statsResponse.data.total_entries_today === "number") setStats(statsResponse.data);
      if (insideResponse.ok && Array.isArray(insideResponse.data.visitors)) setVisitors(insideResponse.data.visitors);
    } catch { /* retain last good data; next poll retries */ }
  }, [setSession]);

  useEffect(() => {
    const controller = new AbortController();
    lifetime.current = controller;
    const version = authVersion.current;
    void kioskApi.session(controller.signal).then(result => {
      if (!controller.signal.aborted && authVersion.current === version && result.ok && result.data.success) {
        setSession(true);
        void refreshData();
      }
    }).catch(() => { /* keep the login overlay */ });
    const interval = setInterval(() => { void refreshData(); }, kioskTimings.refresh);
    return () => {
      controller.abort();
      liveRequest.current?.abort();
      clearInterval(interval);
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, [refreshData, setSession]);

  useEffect(() => {
    const phase = flow.phase;
    const transition = phase === "opening" ? { type: "show-roles" as const, delay: kioskTimings.open }
      : phase === "choosing" ? { type: "show-enrollment" as const, delay: kioskTimings.choose }
      : phase === "closing" ? { type: "reset" as const, delay: kioskTimings.close } : null;
    if (!transition) return;
    const timer = setTimeout(() => dispatch({ type: transition.type }), transition.delay);
    return () => clearTimeout(timer);
  }, [flow.phase]);

  const showToast = useCallback((message: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ message, visible: true });
    toastTimer.current = setTimeout(() => setToast(previous => ({ ...previous, visible: false })), kioskTimings.toast);
  }, []);

  const login = async () => {
    if (pending.current || !lifetime.current) return;
    const id = loginId.trim(), pass = password;
    if (!id || !pass) { setLoginError("Enter ID and password."); return; }
    const signal = lifetime.current.signal;
    const version = ++authVersion.current;
    pending.current = true;
    setBusy("login");
    try {
      const result = await kioskApi.login(id, pass, signal);
      if (signal.aborted || authVersion.current !== version) return;
      if (!result.ok || !result.data.success) { setLoginError(result.data.error || "Invalid credentials."); return; }
      setSession(true);
      setPassword("");
      setLoginError("");
      void refreshData();
    } catch {
      if (!signal.aborted && authVersion.current === version) setLoginError("Login failed.");
    } finally {
      pending.current = false;
      if (!signal.aborted) setBusy(null);
    }
  };

  const submitEntry = useCallback(async () => {
    if (pending.current || !authenticated.current || flow.phase !== "enrollment" || !lifetime.current) return;
    const visitor = parseVisitorIdentity({ role: flow.role, code: flow.code });
    if (typeof visitor === "string") { dispatch({ type: "error", message: visitor }); return; }
    const signal = lifetime.current.signal;
    const version = authVersion.current;
    const isCurrent = () => !signal.aborted && authenticated.current && authVersion.current === version;
    pending.current = true;
    setBusy("visit");
    dispatch({ type: "error", message: "" });
    try {
      const status = await kioskApi.status(visitor, signal);
      if (!isCurrent()) return;
      if (status.status === 401) { setSession(false); return; }
      if (!status.ok || !status.data.success) { dispatch({ type: "error", message: status.data.error || "Invalid user or role." }); return; }
      const result = await kioskApi.check(visitor, signal);
      if (!isCurrent()) return;
      if (result.status === 401) { setSession(false); return; }
      if (!result.ok || !result.data.success) { dispatch({ type: "error", message: result.data.error || "System error. Please try again." }); return; }
      dispatch({ type: "close" });
      showToast(result.data.message || "Attendance recorded.");
      void refreshData();
    } catch {
      if (isCurrent()) dispatch({ type: "error", message: "System error. Please try again." });
    } finally {
      pending.current = false;
      if (!signal.aborted) setBusy(null);
    }
  }, [flow.phase, flow.role, flow.code, refreshData, setSession, showToast]);

  const openPanel = useCallback(() => {
    if (authenticated.current && !pending.current) dispatch({ type: "open" });
  }, []);

  const chooseRole = (role: VisitorRole) => {
    if (authenticated.current && !pending.current) dispatch({ type: "choose-role", role });
  };

  const logout = async () => {
    if (!lifetime.current) return;
    try { await kioskApi.logout(lifetime.current.signal); }
    catch { /* restore login overlay even if logout fails */ }
    finally { if (!lifetime.current.signal.aborted) setSession(false); }
  };

  // The kiosk intentionally supports document-level Enter, arrows and Escape.
  // Focus is managed by React refs in the registration component.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (!loggedIn || !authenticated.current) return;
      if (event.key === "Escape") { dispatch({ type: "close" }); return; }
      if (pending.current) return;
      if (flow.phase === "idle" && event.key === "Enter") { openPanel(); return; }
      if (flow.phase === "roles") {
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault(); dispatch({ type: "switch-role" });
        } else if (event.key === "Enter") {
          event.preventDefault(); dispatch({ type: "show-enrollment" });
        }
      } else if (flow.phase === "enrollment" && event.key === "Enter") {
        event.preventDefault(); void submitEntry();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [loggedIn, flow.phase, openPanel, submitEntry]);

  return {
    flow, loggedIn, loginId, password, loginError, busy, stats, visitors, toast,
    setLoginId, setPassword, login, logout, openPanel, chooseRole, submitEntry,
    setCode: (code: string) => dispatch({ type: "input", code }),
  };
}
