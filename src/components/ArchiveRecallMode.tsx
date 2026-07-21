"use client";

import { useRouter } from "next/navigation";

import { RecallMode } from "@/components/RecallMode";

export function ArchiveRecallMode({ dateKey }: { dateKey: string }) {
  const router = useRouter();

  return (
    <RecallMode
      archiveDateKey={dateKey}
      onSwitchToDraw={() => router.push(`/archive/${encodeURIComponent(dateKey)}/`)}
      onSwitchToBuild={() => router.push(`/archive/${encodeURIComponent(dateKey)}/build/`)}
      focusOnMount
    />
  );
}
