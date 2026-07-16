"use client";

import {
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from "react";

import { HOW_TO_STEPS } from "@/lib/how-to";

const ONBOARDING_KEY = "vexle:onboarding:seen:v1";

function rememberOnboarding() {
  try {
    window.localStorage.setItem(ONBOARDING_KEY, "true");
  } catch {
    // The game remains usable when storage is unavailable.
  }
}

export function HowToPlay() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    let hasSeenOnboarding = false;
    try {
      hasSeenOnboarding = window.localStorage.getItem(ONBOARDING_KEY) === "true";
    } catch {
      // Show the introduction when storage cannot be read.
    }

    if (hasSeenOnboarding) return;
    const timer = window.setTimeout(() => setIsOpen(true), 240);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  function dismiss() {
    rememberOnboarding();
    setIsOpen(false);
  }

  function startDrawing() {
    dismiss();
    window.requestAnimationFrame(() => {
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      document.getElementById("drawStage")?.scrollIntoView({
        behavior: reducedMotion ? "auto" : "smooth",
        block: "start",
      });
    });
  }

  function handleBackdropClick(event: ReactMouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) dismiss();
  }

  return (
    <>
      <section className="how-to-module" aria-labelledby="how-to-heading">
        <header className="how-to-module-head">
          <div>
            <p className="how-to-module-label">First round?</p>
            <h2 id="how-to-heading">How to play Vexle in three moves.</h2>
          </div>
          <p className="how-to-module-summary">
            Vexle is a daily flag memory game: rebuild a country&apos;s flag without seeing it,
            then find out what your memory kept.
          </p>
          <button className="how-to-open" type="button" onClick={() => setIsOpen(true)}>
            <span aria-hidden="true">?</span>
            How to play
          </button>
        </header>

        <ol className="how-to-steps">
          {HOW_TO_STEPS.map((step, index) => (
            <li key={step.title}>
              <span className="how-to-step-number" aria-hidden="true">
                {String(index + 1).padStart(2, "0")}
              </span>
              <div>
                <strong>{step.title}</strong>
                <p>{step.summary}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <dialog
        className="how-to-dialog"
        ref={dialogRef}
        aria-labelledby="how-to-dialog-title"
        aria-describedby="how-to-dialog-description"
        onCancel={(event) => {
          event.preventDefault();
          dismiss();
        }}
        onClose={() => setIsOpen(false)}
        onClick={handleBackdropClick}
      >
        <div className="how-to-dialog-layout">
          <button className="how-to-close" type="button" onClick={dismiss} aria-label="Close how to play">
            <span aria-hidden="true">×</span>
          </button>

          <section className="how-to-dialog-intro">
            <p className="how-to-dialog-tag">Daily flag memory game · about two minutes</p>
            <h2 id="how-to-dialog-title">Draw the flag you remember.</h2>
            <p id="how-to-dialog-description">
              Vexle gives you a country, not a reference image. Recreate its flag, reveal the
              real design, and see how close your memory came.
            </p>
            <div className="how-to-score-note">
              <strong>What earns a score?</strong>
              <span>
                Colour placement and the large regions count most. Tiny details matter less.
              </span>
            </div>
          </section>

          <section className="how-to-dialog-guide" aria-label="Three steps to play Vexle">
            <ol>
              {HOW_TO_STEPS.map((step, index) => (
                <li key={step.title}>
                  <span aria-hidden="true">{index + 1}</span>
                  <div>
                    <strong>{step.title}</strong>
                    <p>{step.detail}</p>
                  </div>
                </li>
              ))}
            </ol>

            <div className="how-to-dialog-actions">
              <p>Daily mode counts once. Practice is unlimited.</p>
              <button className="how-to-primary" type="button" onClick={startDrawing}>
                Got it — start drawing
              </button>
              <button className="how-to-skip" type="button" onClick={dismiss}>
                Skip intro
              </button>
            </div>
          </section>
        </div>
      </dialog>
    </>
  );
}
