"use client";

import type { ChangeEvent, CSSProperties } from "react";

import { ToolIcon } from "@/components/icons";
import type { DrawingTool } from "@/types/game";

export const palette = [
  ["Red", "#d7141a"],
  ["White", "#ffffff"],
  ["Blue", "#13338b"],
  ["Sky", "#4ea3dd"],
  ["Yellow", "#fcd116"],
  ["Green", "#0a8a3e"],
  ["Black", "#111111"],
  ["Orange", "#f77f00"],
] as const;

const drawingTools: ReadonlyArray<{
  label: string;
  value: DrawingTool;
  shortcut: string;
}> = [
  { label: "Brush", value: "brush", shortcut: "B" },
  { label: "Fill", value: "fill", shortcut: "F" },
  { label: "Eraser", value: "eraser", shortcut: "E" },
  { label: "Rect", value: "rect", shortcut: "R" },
  { label: "Circle", value: "circle", shortcut: "C" },
  { label: "Line", value: "line", shortcut: "L" },
];

export interface DrawingToolsProps {
  activeColor: string;
  activeTool: DrawingTool;
  size: number;
  onColorSelect: (color: string) => void;
  onCustomColor: (color: string) => void;
  onToolSelect: (tool: DrawingTool) => void;
  onUndo: () => void;
  onClear: () => void;
  onSizeChange: (size: number) => void;
  disabled?: boolean;
}

export function DrawingTools({
  activeColor,
  activeTool,
  size,
  onColorSelect,
  onCustomColor,
  onToolSelect,
  onUndo,
  onClear,
  onSizeChange,
  disabled = false,
}: DrawingToolsProps) {
  const handleCustomColorChange = (event: ChangeEvent<HTMLInputElement>) => {
    onCustomColor(event.currentTarget.value);
  };

  const handleSizeChange = (event: ChangeEvent<HTMLInputElement>) => {
    onSizeChange(Number(event.currentTarget.value));
  };

  return (
    <div className="tool-panel" aria-label="drawing tools">
      <div className="tool-section">
        <div className="tool-section-head">
          <span>Colour</span>
          <small>{activeColor.toUpperCase()}</small>
        </div>
        <div className="palette" id="palette" aria-label="colours">
          {palette.map(([name, color]) => (
            <button
              key={color}
              className={`swatch${activeColor === color ? " is-active" : ""}`}
              type="button"
              style={{ "--swatch-color": color } as CSSProperties}
              aria-label={name}
              aria-pressed={activeColor === color}
              title={name}
              onClick={() => onColorSelect(color)}
              disabled={disabled}
            />
          ))}
        </div>

        <label className="custom-color">
          <span>Custom colour</span>
          <input
            id="customColor"
            type="color"
            value={activeColor}
            aria-label="Custom colour"
            onChange={handleCustomColorChange}
            disabled={disabled}
          />
        </label>
      </div>

      <div className="tool-section">
        <div className="tool-section-head">
          <span>Tools</span>
          <small>Keys B–L</small>
        </div>
        <div className="tool-grid">
          {drawingTools.map(({ label, value, shortcut }) => (
            <button
              key={value}
              className={`tool-button${activeTool === value ? " is-active" : ""}`}
              type="button"
              data-tool={value}
              onClick={() => onToolSelect(value)}
              disabled={disabled}
              aria-pressed={activeTool === value}
              aria-keyshortcuts={shortcut}
              title={`${label} (${shortcut})`}
            >
              <ToolIcon name={value} />
              <span>{label}</span>
            </button>
          ))}
          <button
            className="tool-button tool-button-quiet"
            type="button"
            data-action="undo"
            onClick={onUndo}
            disabled={disabled}
            aria-keyshortcuts="Control+Z Meta+Z"
            title="Undo (Ctrl or Command + Z)"
          >
            <ToolIcon name="undo" />
            <span>Undo</span>
          </button>
          <button
            className="tool-button tool-button-quiet"
            type="button"
            data-action="clear"
            onClick={onClear}
            disabled={disabled}
            title="Clear canvas"
          >
            <ToolIcon name="clear" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      <label className="size-control">
        <span>Stroke size</span>
        <input
          id="brushSize"
          type="range"
          min={2}
          max={60}
          value={size}
          onChange={handleSizeChange}
          disabled={disabled}
        />
        <output id="sizeValue" htmlFor="brushSize">{size}px</output>
      </label>
    </div>
  );
}
