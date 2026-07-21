"use client";

import { useState } from "react";

function createSupportReference() {
  const bytes = new Uint8Array(6);
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    const fallback = `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = fallback.charCodeAt(index % fallback.length) & 255;
    }
  }
  return `VXL-${Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("").toUpperCase()}`;
}

export function SupportReference() {
  const [reference, setReference] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const copy = async () => {
    if (!reference) return;
    try {
      await navigator.clipboard.writeText(reference);
      setNotice("Reference copied.");
    } catch {
      setNotice("Clipboard access is unavailable. Select and copy the reference below.");
    }
  };

  return (
    <section className="card card-border my-7 bg-base-100 shadow-none" aria-labelledby="support-reference-title">
      <div className="card-body p-5 sm:p-6">
        <h2 className="card-title font-serif text-2xl" id="support-reference-title">Create a local reference</h2>
        <p className="text-sm text-base-content/70">
          This optional code is generated only in your browser. It contains no account, session, drawing, or result data and is not stored by Vexle.
        </p>
        {reference ? (
          <label className="grid w-full gap-2">
            <span className="label text-sm font-semibold">Support reference</span>
            <input
              className="input min-h-11 w-full font-mono"
              value={reference}
              readOnly
              onFocus={(event) => event.currentTarget.select()}
              aria-describedby="support-reference-notice"
            />
          </label>
        ) : null}
        <div className="card-actions mt-1 flex-col sm:flex-row">
          <button
            className="btn min-h-11 w-full sm:w-auto"
            type="button"
            onClick={() => {
              setReference(createSupportReference());
              setNotice("Reference created locally.");
            }}
          >
            {reference ? "Create another reference" : "Create reference"}
          </button>
          {reference ? (
            <button className="btn btn-ghost min-h-11 w-full sm:w-auto" type="button" onClick={copy}>
              Copy reference
            </button>
          ) : null}
        </div>
        <p className="min-h-6 text-sm text-base-content/70" id="support-reference-notice" aria-live="polite">
          {notice}
        </p>
      </div>
    </section>
  );
}
