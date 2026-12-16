import { cn } from "@/lib/cn";

interface KinoTypeLogoProps {
  className?: string;
  showWordmark?: boolean;
}

/**
 * KinoType brand mark: minimal mechanical keycap housing a play triangle.
 */
export function KinoTypeLogo({
  className,
  showWordmark = true,
}: KinoTypeLogoProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2.5 select-none ltr-isolate",
        className
      )}
    >
      <svg
        width="32"
        height="32"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Keycap outer shadow base */}
        <rect
          x="2"
          y="3"
          width="28"
          height="27"
          rx="8"
          fill="var(--accent)"
          fillOpacity="0.22"
        />
        {/* Keycap top face */}
        <rect
          x="2"
          y="2"
          width="28"
          height="25"
          rx="7.5"
          fill="var(--accent)"
        />
        <rect
          x="4.5"
          y="4.5"
          width="23"
          height="20"
          rx="5"
          fill="var(--bg-surface)"
          fillOpacity="0.14"
        />
        {/* Play triangle */}
        <path
          d="M13 10.2C13 9.55 13.72 9.15 14.28 9.5L21.3 13.8C21.82 14.12 21.82 14.88 21.3 15.2L14.28 19.5C13.72 19.85 13 19.45 13 18.8V10.2Z"
          fill="var(--accent-foreground)"
        />
      </svg>
      {showWordmark && (
        <span className="font-en text-lg font-bold tracking-tight text-primary">
          Kino<span className="text-accent">Type</span>
        </span>
      )}
    </span>
  );
}
