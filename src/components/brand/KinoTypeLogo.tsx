import Image from "next/image";
import { cn } from "@/lib/cn";

interface KinoTypeLogoProps {
  className?: string;
  showWordmark?: boolean;
  preload?: boolean;
}

/**
 * KinoType brand mark: 3D keycap housing a play triangle.
 */
export function KinoTypeLogo({
  className,
  showWordmark = true,
  preload = false,
}: KinoTypeLogoProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2.5 select-none ltr-isolate",
        className
      )}
    >
      <Image
        src="/logo-mark.png"
        alt=""
        width={32}
        height={32}
        preload={preload}
        aria-hidden="true"
        className="shrink-0"
      />
      {showWordmark && (
        <span className="font-en text-lg font-bold tracking-tight text-primary">
          Kino<span className="text-accent">Type</span>
        </span>
      )}
    </span>
  );
}
