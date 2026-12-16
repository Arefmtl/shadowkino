import { useTranslations } from "next-intl";
import { KinoTypeLogo } from "@/components/brand/KinoTypeLogo";
import { Link } from "@/i18n/navigation";

export function Footer() {
  const tFooter = useTranslations("footer");
  const tNav = useTranslations("nav");

  return (
    <footer className="border-t border-border bg-surface/60">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-6 text-xs text-muted sm:flex-row sm:items-center sm:px-6">
        <div className="flex flex-wrap items-center gap-3">
          <KinoTypeLogo showWordmark />
          <span className="text-border-strong">•</span>
          <span>{tFooter("openSource")}</span>
        </div>

        <div className="flex items-center gap-4">
          <Link href="/" className="hover:text-primary">
            {tNav("practice")}
          </Link>
          <Link href="/library" className="hover:text-primary">
            {tNav("library")}
          </Link>
          <Link href="/progress" className="hover:text-primary">
            {tNav("progress")}
          </Link>
          <Link href="/about" className="hover:text-primary">
            {tNav("about")}
          </Link>
          <span className="rounded-full bg-subtle px-2.5 py-0.5 font-medium text-secondary">
            {tFooter("version")}
          </span>
        </div>
      </div>
    </footer>
  );
}
