import { useEffect, useRef, useState } from "react";
import type { KioskFlow } from "../kiosk-model";
import type { VisitorRole } from "../validation";

type Props = {
  flow: KioskFlow;
  busy: boolean;
  onChoose: (role: VisitorRole) => void;
  onCodeChange: (code: string) => void;
  onSubmit: () => void;
};
const roles: VisitorRole[] = ["Student", "Faculty"];

export function VisitorRegistration({
  flow,
  busy,
  onChoose,
  onCodeChange,
  onSubmit,
}: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [hovered, setHovered] = useState<VisitorRole | null>(null);
  const enrolling = flow.phase === "enrollment";
  const faculty = flow.role === "Faculty";
  useEffect(() => {
    if (enrolling) input.current?.focus();
  }, [enrolling]);

  return (
    <div className="container">
      <div className="logo" id="logo" aria-hidden="true" />
      <div className="login-panel visible" id="loginPanel">
        <div
          id="roleSelection"
          className={enrolling ? "hidden" : undefined}
          onMouseLeave={() => setHovered(null)}
        >
          {roles.map((role) => (
            <div
              key={role}
              data-role={role}
              className={
                "role-option" +
                (hovered === role
                  ? " hovered"
                  : !hovered && flow.role === role
                    ? " selected"
                    : "")
              }
              onMouseEnter={() => setHovered(role)}
              onClick={() => {
                setHovered(null);
                onChoose(role);
              }}
            >
              {role}
            </div>
          ))}
        </div>
        <div
          id="enrollment"
          className={enrolling ? undefined : "hidden"}
        >
          <input
            type="text"
            id="enrollInput"
            ref={input}
            inputMode="numeric"
            placeholder={
              faculty
                ? "Enter 4 or 5 digit Faculty Reg. No."
                : "Enter last 5 digits of Reg. No."
            }
            aria-label={
              faculty
                ? "Full faculty registration number, 4 or 5 digits"
                : "Last 5 digits of student registration number"
            }
            aria-describedby="enrollment-shortcut"
            value={flow.code}
            onChange={(event) => onCodeChange(event.target.value)}
          />
          <p id="enrollError" className="error-text" role="alert">
            {flow.error}
          </p>
          <button
            type="button"
            id="submitBtn"
            disabled={busy}
            onClick={onSubmit}
          >
            Enter
          </button>
          <p id="enrollment-shortcut">Press <kbd>Esc</kbd> to go back to role selection.</p>
        </div>
      </div>
    </div>
  );
}
