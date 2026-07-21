import type { SVGProps } from "react";
import type { DrawingTool } from "@/types/game";

export type ToolIconName = DrawingTool | "undo" | "redo" | "clear";

interface ToolIconProps extends SVGProps<SVGSVGElement> {
  name: ToolIconName;
}

export function ToolIcon({ name, ...props }: ToolIconProps) {
  const common = {
    width: 18,
    height: 18,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };

  if (name === "brush") {
    return (
      <svg {...common} {...props}>
        <path d="m14.8 4.2 5 5-9.4 9.4-5.5.6.6-5.5 9.3-9.5Z" />
        <path d="m12.7 6.3 5 5M5.5 13.7l4.9 4.9" />
      </svg>
    );
  }
  if (name === "fill") {
    return (
      <svg {...common} {...props}>
        <path d="m6.4 3.8 9.8 9.8-6.5 6.5-5.8-5.8 6.5-6.5" />
        <path d="m3.9 14.3 12.3-.7M18.2 14.8s-2.1 2.5-2.1 3.8a2.1 2.1 0 0 0 4.2 0c0-1.3-2.1-3.8-2.1-3.8Z" />
      </svg>
    );
  }
  if (name === "eraser") {
    return (
      <svg {...common} {...props}>
        <path d="m4.1 14.6 8.9-9a2 2 0 0 1 2.8 0l2.6 2.6a2 2 0 0 1 0 2.8l-8.8 8.9H6.9l-2.8-2.7a1.9 1.9 0 0 1 0-2.6Z" />
        <path d="m10 8.6 5.4 5.4M13.7 19.9h6.2" />
      </svg>
    );
  }
  if (name === "rect") {
    return (
      <svg {...common} {...props}>
        <rect x="3.5" y="5" width="17" height="14" />
      </svg>
    );
  }
  if (name === "circle") {
    return (
      <svg {...common} {...props}>
        <circle cx="12" cy="12" r="8.5" />
      </svg>
    );
  }
  if (name === "line") {
    return (
      <svg {...common} {...props}>
        <path d="M4 19 20 5" />
        <circle cx="4" cy="19" r="1.5" />
        <circle cx="20" cy="5" r="1.5" />
      </svg>
    );
  }
  if (name === "star") {
    return (
      <svg {...common} {...props}>
        <path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z" />
      </svg>
    );
  }
  if (name === "undo") {
    return (
      <svg {...common} {...props}>
        <path d="M9 7 4.5 11 9 15" />
        <path d="M5 11h8.5a5.5 5.5 0 0 1 5.5 5.5V18" />
      </svg>
    );
  }
  if (name === "redo") {
    return (
      <svg {...common} {...props}>
        <path d="m15 7 4.5 4-4.5 4" />
        <path d="M19 11h-8.5A5.5 5.5 0 0 0 5 16.5V18" />
      </svg>
    );
  }
  return (
    <svg {...common} {...props}>
      <path d="M5 7h14M9 7V4h6v3M7.5 7l.8 13h7.4l.8-13M10 10.5v6M14 10.5v6" />
    </svg>
  );
}
