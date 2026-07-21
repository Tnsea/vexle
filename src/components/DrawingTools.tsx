"use client";

import type { ChangeEvent, CSSProperties } from "react";

import { ToolIcon } from "@/components/icons";
import {
  DRAWING_TOOLS,
  DRAWING_TOOL_SHORTCUT_SUMMARY,
} from "@/lib/drawing-tools";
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

export interface DrawingToolsProps {
  activeColor: string;
  activeTool: DrawingTool;
  size: number;
  onColorSelect: (color: string) => void;
  onCustomColor: (color: string) => void;
  onToolSelect: (tool: DrawingTool) => void;
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
  onSizeChange: (size: number) => void;
  canUndo: boolean;
  canRedo: boolean;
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
  onRedo,
  onClear,
  onSizeChange,
  canUndo,
  canRedo,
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
              className={`btn swatch${activeColor === color ? " is-active" : ""}`}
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
          <small>{DRAWING_TOOL_SHORTCUT_SUMMARY}</small>
        </div>
        <div className="tool-grid">
          {DRAWING_TOOLS.map(({ label, value, shortcut, help }) => (
            <button
              key={value}
              className={`btn tool-button${activeTool === value ? " is-active" : ""}`}
              type="button"
              data-tool={value}
              onClick={() => onToolSelect(value)}
              disabled={disabled}
              aria-pressed={activeTool === value}
              aria-keyshortcuts={shortcut}
              title={`${label} (${shortcut}) — ${help}`}
            >
              <ToolIcon name={value} />
              <span>{label}</span>
            </button>
          ))}
          <button
            className="btn tool-button tool-button-quiet"
            type="button"
            data-action="undo"
            onClick={onUndo}
            disabled={disabled || !canUndo}
            aria-keyshortcuts="Control+Z Meta+Z"
            title="Undo (Ctrl or Command + Z)"
          >
            <ToolIcon name="undo" />
            <span>Undo</span>
          </button>
          <button
            className="btn tool-button tool-button-quiet"
            type="button"
            data-action="redo"
            onClick={onRedo}
            disabled={disabled || !canRedo}
            aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z Control+Y Meta+Y"
            title="Redo (Ctrl or Command + Shift + Z, or Ctrl + Y)"
          >
            <ToolIcon name="redo" />
            <span>Redo</span>
          </button>
          <button
            className="btn tool-button tool-button-quiet"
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
        <p className="tool-adjustment-note">
          Circle and Star stay movable until your next mark.
        </p>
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
