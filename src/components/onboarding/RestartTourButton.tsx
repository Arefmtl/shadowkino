"use client";

import { Compass } from "lucide-react";
import { restartTour } from "@/components/onboarding/tour";
import { cn } from "@/lib/cn";

export function RestartTourButton({
  label,
  className,
  onClick,
}: {
  label: string;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={() => {
        onClick?.();
        restartTour();
      }}
      className={cn(
        "inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-border-strong bg-page px-4 py-2.5 text-sm font-semibold text-primary transition-colors hover:border-accent hover:text-accent",
        className
      )}
    >
      <Compass className="h-4 w-4" />
      <span>{label}</span>
    </button>
  );
}
