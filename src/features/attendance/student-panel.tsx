"use client";

import { KioskClock } from "./components/kiosk-clock";
import { KioskLogin } from "./components/kiosk-login";
import { LiveReport } from "./components/live-report";
import { LiveVisitors } from "./components/live-visitors";
import { VisitorRegistration } from "./components/visitor-registration";
import { DeveloperCredits } from "./components/developer-credits";
import { useStudentKiosk } from "./hooks/use-student-kiosk";

export function StudentPanel() {
  const kiosk = useStudentKiosk();
  const creditsInteractive = kiosk.loggedIn && kiosk.flow.phase === "roles" && !kiosk.busy;
  return (
    <div className="legacy-student-root" style={{ height: "100%" }}>
      <KioskClock />
      <div className="page-title">
        <h1>Visitor&apos;s Log</h1>
      </div>
      <KioskLogin
        loggedIn={kiosk.loggedIn}
        loginId={kiosk.loginId}
        password={kiosk.password}
        error={kiosk.loginError}
        busy={kiosk.busy === "login"}
        onIdChange={kiosk.setLoginId}
        onPasswordChange={kiosk.setPassword}
        onLogin={() => {
          void kiosk.login();
        }}
      />
      <LiveReport stats={kiosk.stats} />
      <div id="main-ui" className="hidden">
        <h1>Welcome to the Library</h1>
        <p>You are logged in for today.</p>
        <button
          type="button"
          id="logout-btn"
          onClick={() => {
            void kiosk.logout();
          }}
        >
          Logout
        </button>
      </div>
      <LiveVisitors visitors={kiosk.visitors} />
      <div className="container">
        <div
          id="toast"
          role="status"
          className={kiosk.toast.visible ? "show" : undefined}
          style={
            kiosk.toast.message ? { backgroundColor: "#4169e1" } : undefined
          }
        >
          {kiosk.toast.message}
        </div>
        <VisitorRegistration
          flow={kiosk.flow}
          busy={kiosk.busy === "visit"}
          onChoose={kiosk.chooseRole}
          onCodeChange={kiosk.setCode}
          onSubmit={() => {
            void kiosk.submitEntry();
          }}
        />
        <DeveloperCredits key={creditsInteractive ? "active" : "inactive"} interactive={creditsInteractive} />
      </div>
    </div>
  );
}
