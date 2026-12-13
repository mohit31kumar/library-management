"use client";

import { ChevronUp, Code2, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

const developers = [
  { name: "Mohit Kumar", shortName: "Mohit", course: "BCA", batch: "2024–27" },
  {
    name: "Sameer",
    shortName: "Sameer",
    course: "B.Tech AIML",
    batch: "2024–28",
  },
  {
    name: "Aryan Gaikwad",
    shortName: "Aryan",
    course: "B.Tech AIML",
    batch: "2024–28",
  },
  { name: "Kshitij", shortName: "Kshitij", course: "BCA", batch: "2024–27" },
  
] as const;
const supervisor = "Under the supervision of Dr. Vipin Khatri";

export function DeveloperCredits({ interactive }: { interactive: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const headingId = useId();
  const open = interactive && expanded;

  useEffect(() => {
    if (!open) return;
    function dismissOutside(event: Event) {
      if (
        event.target instanceof Node &&
        !root.current?.contains(event.target)
      ) {
        setExpanded(false);
      }
    }
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("focusin", dismissOutside);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("focusin", dismissOutside);
    };
  }, [open]);

  function close() {
    setExpanded(false);
    trigger.current?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    // These keys belong to the focused credits controls, not the kiosk's
    // document-wide role selection and registration shortcuts.
    if (["Enter", " ", "Escape", "ArrowUp", "ArrowDown"].includes(event.key)) {
      event.stopPropagation();
    }
    if (event.key === "Escape" && open) {
      event.preventDefault();
      close();
    }
  }

  return (
    <div
      className="developer-credits"
      ref={root}
      data-expanded={open}
      onKeyDown={onKeyDown}
    >
      <button
        ref={trigger}
        type="button"
        className="credits-signature"
        aria-expanded={open}
        aria-controls={panelId}
        disabled={!interactive}
        onClick={() => setExpanded((value) => !value)}
      >
        
        <span className="credits-signature-copy">
          <span className="credits-label">Developed by</span>
          <strong>
            {developers.map((developer) => developer.shortName).join(" · ")}
          </strong>
          <span className="credits-supervisor">{supervisor}</span>
        </span>
        
      </button>

      <section
        id={panelId}
        className="credits-panel"
        aria-labelledby={headingId}
        aria-hidden={!open}
        inert={!open}
      >
        {/* <div className="credits-panel-header">
          <h2 id={headingId}>Meet the developers</h2>
          <button
            type="button"
            className="credits-close"
            aria-label="Close developer credits"
            onClick={close}
          >
            <X aria-hidden="true" size={20} />
          </button>
        </div> */}
        <ul className="credits-team">
          {developers.map((developer) => (
            <li className="credits-developer" key={developer.name}>
              <span className="credits-code-icon">
                <Code2 aria-hidden="true" size={20} />
              </span>
              <span className="credits-developer-copy">
                <strong>{developer.name}</strong>
                <span>
                  {developer.course} · {developer.batch}
                </span>
              </span>
            </li>
          ))}
        </ul>
        {/* <p className="credits-mentor">{supervisor}</p> */}
      </section>
    </div>
  );
}
