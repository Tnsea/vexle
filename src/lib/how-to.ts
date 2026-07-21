import { DRAWING_TOOL_HELP, HISTORY_SHORTCUT_HELP } from "@/lib/drawing-tools";

export const HOW_TO_STEPS = [
  {
    title: "Read the country",
    summary: "Vexle gives you a country name, never the flag itself.",
    detail: "For Vexle, start by recalling the flag's main colours, layout, and defining symbol.",
  },
  {
    title: "Draw from memory",
    summary: `Use ${DRAWING_TOOL_HELP} to rebuild what you remember.`,
    detail: `Big colour regions matter more than perfect tiny details. ${HISTORY_SHORTCUT_HELP}`,
  },
  {
    title: "Reveal & compare",
    summary: "See your drawing beside Vexle's official flag and receive a server score.",
    detail: "Return to Vexle tomorrow for a new daily flag, or keep going in Practice.",
  },
] as const;
