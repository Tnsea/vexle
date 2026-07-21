"use client";

import { useEffect, useRef } from "react";

import { flags, renderFlag, resolveFlagDefinition } from "@/lib/flags";
import type { CanonicalAssetHash, FlagModelVersion } from "@/lib/flag-model";

interface FlagThumbnailProps {
  code: string;
  country: string;
  className?: string;
  flagModelVersion?: FlagModelVersion;
  canonicalAssetHash?: CanonicalAssetHash;
  ariaLabel?: string;
}

export function FlagThumbnail({
  code,
  country,
  className = "",
  flagModelVersion,
  canonicalAssetHash,
  ariaLabel,
}: FlagThumbnailProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const flag = flagModelVersion && canonicalAssetHash
      ? resolveFlagDefinition(code, flagModelVersion, canonicalAssetHash)
      : flags.find((candidate) => candidate.code === code);
    const context = canvas?.getContext("2d");
    if (!canvas || !flag || !context) return;
    renderFlag(context, canvas.width, canvas.height, flag);
  }, [canonicalAssetHash, code, flagModelVersion]);

  return (
    <canvas
      ref={canvasRef}
      className={`block aspect-5/3 w-full border border-base-content/25 bg-base-100 ${className}`}
      width={300}
      height={180}
      role="img"
      aria-label={ariaLabel ?? `Reference flag of ${country}`}
    />
  );
}
