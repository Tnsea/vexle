"use client";

import { useRef, type KeyboardEvent } from "react";

export interface StatsTabOption {
  key: string;
  label: string;
  count: number;
  available?: boolean;
}

export function StatsTabBar({
  label,
  tabs,
  activeKey,
  controlsId,
  disabled = false,
  className = "",
  onChange,
}: {
  label: string;
  tabs: readonly StatsTabOption[];
  activeKey: string;
  controlsId: string;
  disabled?: boolean;
  className?: string;
  onChange: (key: string) => void;
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  function moveFocus(event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const enabled = tabs
      .map((tab, index) => ({ tab, index }))
      .filter(({ tab }) => tab.available !== false);
    const position = enabled.findIndex(({ index }) => index === currentIndex);
    if (position < 0 || enabled.length === 0) return;
    const nextPosition = event.key === "Home"
      ? 0
      : event.key === "End"
        ? enabled.length - 1
        : (position + (event.key === "ArrowRight" ? 1 : -1) + enabled.length) % enabled.length;
    const next = enabled[nextPosition]!;
    refs.current[next.index]?.focus();
    if (!disabled) onChange(next.tab.key);
  }

  return (
    <div
      role="tablist"
      className={`tabs tabs-border stats-mode-tabs ${className}`.trim()}
      aria-label={label}
    >
      {tabs.map((tab, index) => {
        const unavailable = tab.available === false;
        const selected = activeKey === tab.key;
        return (
          <button
            ref={(node) => { refs.current[index] = node; }}
            key={tab.key}
            role="tab"
            type="button"
            className={`tab${selected ? " tab-active" : ""}${unavailable ? " tab-disabled" : ""}`}
            aria-selected={selected}
            aria-controls={controlsId}
            aria-label={`${tab.label}, ${tab.count} results`}
            tabIndex={selected ? 0 : -1}
            disabled={unavailable || disabled}
            onKeyDown={(event) => moveFocus(event, index)}
            onClick={() => onChange(tab.key)}
          >
            <span>{tab.label}</span>
            <small>{tab.count}</small>
          </button>
        );
      })}
    </div>
  );
}
