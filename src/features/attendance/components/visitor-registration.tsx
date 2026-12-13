import { useEffect, useRef, useState } from "react";
import type { KioskFlow } from "../kiosk-model";
import type { VisitorRole } from "../validation";

type Props = {
  flow: KioskFlow;
  busy: boolean;
  onOpen: () => void;
  onChoose: (role: VisitorRole) => void;
  onCodeChange: (code: string) => void;
  onSubmit: () => void;
};
const roles: VisitorRole[] = ["Student", "Faculty"];

export function VisitorRegistration({ flow, busy, onOpen, onChoose, onCodeChange, onSubmit }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [hovered, setHovered] = useState<VisitorRole | null>(null);
  const visible = flow.phase === "roles" || flow.phase === "choosing" || flow.phase === "enrollment";
  const faculty = flow.role === "Faculty";
  useEffect(() => {
    if (flow.phase === "enrollment") input.current?.focus();
  }, [flow.phase]);

  return <div className="container">
    <div className="logo" id="logo" tabIndex={0} role="button" aria-label="Open attendance registration"
      onClick={onOpen} style={{ transform: flow.phase === "idle" ? "scale(1)" : "scale(1.2)" }}/>
    <div className={"login-panel" + (visible ? " visible" : "")} id="loginPanel">
      <div id="roleSelection" className={flow.content === "roles" ? undefined : "hidden"}
        onMouseLeave={() => setHovered(null)}>
        {roles.map(role => <div key={role} data-role={role}
          className={"role-option" + (hovered === role && visible ? " hovered" : (!hovered || !visible) && flow.role === role ? " selected" : "")}
          onMouseEnter={() => setHovered(role)} onClick={() => { setHovered(null); onChoose(role); }}>{role}</div>)}
      </div>
      <div id="enrollment" className={flow.content === "enrollment" ? undefined : "hidden"}>
        <input type="text" id="enrollInput" ref={input} inputMode="numeric"
          placeholder={flow.content !== "enrollment" ? "Enter Last Digits of Reg. No." : faculty ? "Enter 4 or 5 digit Faculty Reg. No." : "Enter last 5 digits of Reg. No."}
          aria-label={faculty ? "Full faculty registration number, 4 or 5 digits" : "Last 5 digits of student registration number"}
          value={flow.code} onChange={event => onCodeChange(event.target.value)}/>
        <p id="enrollError" className="error-text" role="alert">{flow.error}</p>
        <button type="button" id="submitBtn" disabled={busy} onClick={onSubmit}>Next</button>
      </div>
    </div>
  </div>;
}
