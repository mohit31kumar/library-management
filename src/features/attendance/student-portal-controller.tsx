"use client";

import { useEffect } from "react";
import { parseVisitorIdentity, type VisitorRole } from "./validation";
type VisitResult = { success: boolean; error?: string; message?: string };
type Stats = {
  total_entries_today: number;
  currently_inside: number;
  peak_hour_today: string;
};
type Inside = { visitors: Array<{ code: string; name: string }> };
const ids = <T extends HTMLElement>(id: string) => document.getElementById(id) as T | null;

function mountLegacyStudentPortal(): () => void {
  const overlay = ids<HTMLDivElement>("login-overlay");
  const loginId = ids<HTMLInputElement>("login-id");
  const loginPass = ids<HTMLInputElement>("login-pass");
  const loginSubmit = ids<HTMLButtonElement>("login-submit");
  const loginError = ids<HTMLParagraphElement>("login-error");
  const logo = ids<HTMLDivElement>("logo");
  const panel = ids<HTMLDivElement>("loginPanel");
  const roleSelection = ids<HTMLDivElement>("roleSelection");
  const enrollment = ids<HTMLDivElement>("enrollment");
  const enrollInput = ids<HTMLInputElement>("enrollInput");
  const enrollError = ids<HTMLParagraphElement>("enrollError");
  const submitButton = ids<HTMLButtonElement>("submitBtn");
  const form = ids<HTMLFormElement>("enrollForm");
  const toast = ids<HTMLDivElement>("toast");

  if (!overlay || !loginId || !loginPass || !loginSubmit || !loginError ||
      !logo || !panel || !roleSelection || !enrollment ||
      !enrollInput || !enrollError || !submitButton || !form || !toast) return () => {};

  const roles = Array.from(document.querySelectorAll<HTMLDivElement>(".role-option"));
  const controller = new AbortController();
  const signal = controller.signal;
  const timeouts: Array<ReturnType<typeof setTimeout>> = [];
  let selectedRole = 0;
  let step = 0;
  let loggedIn = false;
  let busy = false;

  function later(callback: () => void, ms: number) {
    timeouts.push(setTimeout(callback, ms));
  }
  function showToast(message: string, error = false) {
    // Never interpolate API-controlled or database-controlled strings as HTML.
    toast!.textContent = message;
    toast!.style.backgroundColor = error ? "#d9534f" : "#4169e1";
    toast!.classList.add("show");
    later(() => toast!.classList.remove("show"), 4000);
  }
  function updateClock() {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const clock = ids<HTMLDivElement>("digital-clock");
    const date = ids<HTMLDivElement>("digital-date");
    if (clock) clock.textContent = pad(now.getHours()) + ":" + pad(now.getMinutes()) + ":" + pad(now.getSeconds());
    if (date) date.textContent = now.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  }
  function showPanel(which: HTMLElement | null) {
    for (const el of [roleSelection!, enrollment!]) el.classList.toggle("hidden", el !== which);
  }
  function resetPanel() {
    panel!.classList.remove("visible");
    later(() => {
      logo!.style.transform = "scale(1)";
      enrollInput!.value = "";
      enrollError!.textContent = "";
      step = 0;
      selectedRole = 0;
      for (const [index, role] of roles.entries()) role.classList.toggle("selected", index === 0);
      showPanel(null);
    }, 500);
  }
  function showPanelFromLogo() {
    if (!loggedIn || step !== 0) return;
    logo!.style.transform = "scale(1.2)";
    later(() => {
      panel!.classList.add("visible");
      showPanel(roleSelection!);
      step = 1;
    }, 400);
  }
  function showEnrollment() {
    const faculty = selectedRole !== 0;
    enrollInput!.value = "";
    enrollError!.textContent = "";
    enrollInput!.placeholder = faculty ? "Enter 4 or 5 digit Faculty Reg. No." : "Enter last 5 digits of Reg. No.";
    enrollInput!.setAttribute("aria-label", faculty ? "Full faculty registration number, 4 or 5 digits" : "Last 5 digits of student registration number");
    showPanel(enrollment!);
    enrollInput!.focus();
    step = 2;
  }
  function chooseRole(index: number) {
    if (!loggedIn || busy) return;
    selectedRole = index;
    for (const [i, role] of roles.entries()) role.classList.toggle("selected", i === index);
    later(showEnrollment, 200);
  }
  function handleUnauthorized() {
    loggedIn = false;
    overlay!.style.display = "flex";
    resetPanel();
  }
  async function refreshData() {
    if (!loggedIn) return;
    try {
      const [statsResponse, peopleResponse] = await Promise.all([
        fetch("/api/attendance/stats", { cache: "no-store" }),
        fetch("/api/attendance/inside", { cache: "no-store" }),
      ]);
      if (statsResponse.status === 401 || peopleResponse.status === 401) return handleUnauthorized();
      if (statsResponse.ok) {
        const stats: Stats = await statsResponse.json();
        const today = ids<HTMLElement>("entries-today");
        const inside = ids<HTMLElement>("currently-inside");
        const peak = ids<HTMLElement>("peak-hour");
        if (today) today.textContent = String(stats.total_entries_today);
        if (inside) inside.textContent = String(stats.currently_inside);
        if (peak) peak.textContent = stats.peak_hour_today;
      }
      if (peopleResponse.ok) {
        const result: Inside = await peopleResponse.json();
        const tbody = document.querySelector<HTMLTableSectionElement>(".live-status-panel tbody");
        if (!tbody) return;
        tbody.replaceChildren();
        if (!result.visitors.length) {
          const tr = document.createElement("tr");
          const td = document.createElement("td");
          td.colSpan = 3;
          td.style.textAlign = "center";
          td.style.padding = "20px";
          td.textContent = "The library is currently empty.";
          tr.append(td);
          tbody.append(tr);
        } else {
          result.visitors.forEach((person, index) => {
            const tr = document.createElement("tr");
            for (const value of [String(index + 1), person.code, person.name]) {
              const td = document.createElement("td");
              td.textContent = value;
              tr.append(td);
            }
            tbody.append(tr);
          });
        }
      }
    } catch {
      // Preserve last good stats. The next polling cycle retries.
    }
  }
  async function login() {
    if (busy) return;
    const id = loginId!.value.trim();
    const pass = loginPass!.value;
    if (!id || !pass) {
      loginError!.textContent = "Enter ID and password.";
      return;
    }
    busy = true;
    loginSubmit!.disabled = true;
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ id, pass }),
      });
      const data: VisitResult = await response.json();
      if (!response.ok || !data.success) {
        loginError!.textContent = data.error || "Invalid credentials.";
        return;
      }
      loggedIn = true;
      loginPass!.value = "";
      loginError!.textContent = "";
      overlay!.style.display = "none";
      void refreshData();
    } catch {
      loginError!.textContent = "Login failed.";
    } finally {
      busy = false;
      loginSubmit!.disabled = false;
    }
  }
  async function submitEntry() {
    if (busy || !loggedIn) return;
    const role: VisitorRole = selectedRole === 0 ? "Student" : "Faculty";
    const visitor = parseVisitorIdentity({ role, code: enrollInput!.value });
    if (typeof visitor === "string") {
      enrollError!.textContent = visitor;
      return;
    }
    busy = true;
    submitButton!.disabled = true;
    enrollError!.textContent = "";
    try {
      const payload = JSON.stringify(visitor);
      const statusResponse = await fetch("/api/attendance/status", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: payload,
      });
      if (statusResponse.status === 401) return handleUnauthorized();
      const status: VisitResult = await statusResponse.json();
      if (!status.success) {
        enrollError!.textContent = status.error || "Invalid user or role.";
        return;
      }
      const response = await fetch("/api/attendance/check", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: payload,
      });
      if (response.status === 401) return handleUnauthorized();
      const result: VisitResult = await response.json();
      if (!result.success) {
        enrollError!.textContent = result.error || "System error. Please try again.";
        return;
      }
      resetPanel();
      showToast(result.message || "Attendance recorded.");
      void refreshData();
    } catch {
      enrollError!.textContent = "System error. Please try again.";
    } finally {
      busy = false;
      submitButton!.disabled = false;
    }
  }

  overlay.style.display = "flex";
  updateClock();
  const clockInterval = setInterval(updateClock, 1000);
  const refreshInterval = setInterval(() => { void refreshData(); }, 15000);

  logo.addEventListener("click", showPanelFromLogo, { signal });
  loginSubmit.addEventListener("click", () => { void login(); }, { signal });
  loginPass.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); void login(); }
  }, { signal });
  submitButton.addEventListener("click", () => { void submitEntry(); }, { signal });
  form.addEventListener("submit", (e) => { e.preventDefault(); void submitEntry(); }, { signal });
  enrollInput.addEventListener("input", () => {
    // Do not strip or truncate digits: malformed input could become another valid ID.
    enrollError!.textContent = "";
  }, { signal });

  roles.forEach((role, index) => {
    role.addEventListener("click", () => chooseRole(index), { signal });
    role.addEventListener("mouseenter", () => {
      for (const item of roles) item.classList.remove("selected");
      role.classList.add("hovered");
    }, { signal });
    role.addEventListener("mouseleave", () => {
      role.classList.remove("hovered");
      for (const [i, item] of roles.entries()) item.classList.toggle("selected", i === selectedRole);
    }, { signal });
  });
  document.addEventListener("keydown", (event) => {
    if (!loggedIn) return;
    if (event.key === "Escape") { resetPanel(); return; }
    if (step === 0 && event.key === "Enter") { showPanelFromLogo(); return; }
    if (!panel!.classList.contains("visible")) return;
    if (step === 1) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        selectedRole = (selectedRole + (event.key === "ArrowDown" ? 1 : roles.length - 1)) % roles.length;
        roles.forEach((role, index) => role.classList.toggle("selected", index === selectedRole));
      } else if (event.key === "Enter") {
        event.preventDefault();
        showEnrollment();
      }
    } else if (step === 2 && event.key === "Enter") {
      event.preventDefault();
      void submitEntry();
    }
  }, { signal });

  const logoutBtn = ids<HTMLButtonElement>("logout-btn");
  logoutBtn?.addEventListener("click", async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    handleUnauthorized();
  }, { signal });

  void fetch("/api/auth/session", { cache: "no-store" })
    .then((response) => response.json() as Promise<{ success: boolean }>)
    .then((data) => {
      if (signal.aborted) return;
      if (data.success) {
        loggedIn = true;
        overlay!.style.display = "none";
        void refreshData();
      }
    })
    .catch(() => { /* remain at original login overlay */ });

  return () => {
    controller.abort();
    clearInterval(clockInterval);
    clearInterval(refreshInterval);
    timeouts.forEach(clearTimeout);
  };
}

export function StudentPortalController() {
  useEffect(() => mountLegacyStudentPortal(), []);
  return null;
}
