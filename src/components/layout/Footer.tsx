import { ExternalLink } from "lucide-react";
import { useTranslations } from "next-intl";
import { KinoTypeLogo } from "@/components/brand/KinoTypeLogo";
import { Link } from "@/i18n/navigation";
import {
  DEVELOPER,
  FEEDBACK_EMAIL,
  GITHUB_REPO_URL,
} from "@/lib/site";

const linkClass = "transition-colors hover:text-primary";

export function Footer() {
  const tFooter = useTranslations("footer");
  const tNav = useTranslations("nav");

  return (
    <footer className="border-t border-border bg-surface/60 text-sm text-muted">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-[1.6fr_1fr_1fr]">
          <div className="col-span-2 space-y-3 md:col-span-1">
            <KinoTypeLogo showWordmark />
            <p className="max-w-sm text-xs leading-relaxed">
              {tFooter("openSource")}
            </p>
          </div>

          <nav aria-label={tFooter("exploreTitle")} className="space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wide text-primary">
              {tFooter("exploreTitle")}
            </h2>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/" className={linkClass}>
                  {tNav("practice")}
                </Link>
              </li>
              <li>
                <Link href="/library" className={linkClass}>
                  {tNav("library")}
                </Link>
              </li>
              <li>
                <Link href="/progress" className={linkClass}>
                  {tNav("progress")}
                </Link>
              </li>
            </ul>
          </nav>

          <nav aria-label={tFooter("projectTitle")} className="space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wide text-primary">
              {tFooter("projectTitle")}
            </h2>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/about" className={linkClass}>
                  {tNav("about")}
                </Link>
              </li>
              <li>
                <Link href="/developer" className={linkClass}>
                  {tNav("developer")}
                </Link>
              </li>
              <li>
                <a href={`mailto:${FEEDBACK_EMAIL}`} className={linkClass}>
                  {tFooter("feedback")}
                </a>
              </li>
              <li>
                <a
                  href={GITHUB_REPO_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex items-center gap-1 ${linkClass}`}
                >
                  <span>GitHub</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </li>
            </ul>
          </nav>
        </div>

        <div className="mt-8 flex flex-col gap-3 border-t border-border pt-5 text-xs sm:flex-row sm:items-center sm:justify-between">
          <p>
            {tFooter("builtBy")}{" "}
            <Link
              href="/developer"
              className="font-semibold text-secondary hover:text-accent"
            >
              {DEVELOPER.name}
            </Link>
          </p>
          <span className="w-fit rounded-full bg-subtle px-2.5 py-0.5 font-medium text-secondary">
            {tFooter("version")}
          </span>
        </div>
      </div>
    </footer>
  );
}
