"use client";

import { useEffect, useRef } from "react";

import { flags, renderFlag } from "@/lib/flags";

interface FlagThumbnailProps {
  code: string;
  country: string;
  className?: string;
}

export function FlagThumbnail({ code, country, className = "" }: FlagThumbnailProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const flag = flags.find((candidate) => candidate.code === code);
    const context = canvas?.getContext("2d");
    if (!canvas || !flag || !context) return;
    renderFlag(context, canvas.width, canvas.height, flag);
  }, [code]);

  return (
    <canvas
      ref={canvasRef}
      className={`block aspect-5/3 w-full border border-base-content/25 bg-base-100 ${className}`}
      width={300}
      height={180}
      role="img"
      aria-label={`Reference flag of ${country}`}
    />
  );
}
