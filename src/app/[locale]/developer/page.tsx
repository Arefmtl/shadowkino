import {
  Briefcase,
  Code2,
  ExternalLink,
  Gauge,
  GraduationCap,
  Layers,
  Mail,
  MapPin,
  Sparkles,
  Wrench,
} from "lucide-react";
import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { type AppLocale, routing } from "@/i18n/routing";
import { buildPageMetadata, DEVELOPER, GITHUB_REPO_URL } from "@/lib/site";

interface Strength {
  title: string;
  desc: string;
}
interface SkillGroup {
  group: string;
  items: string;
}
interface Role {
  role: string;
  company: string;
  period: string;
  where: string;
  bullets: string[];
  tags: string[];
}
interface Project {
  name: string;
  desc: string;
  meta: string;
  href?: string;
}

const STRENGTH_ICONS = [Sparkles, Layers, Gauge];

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    return {};
  }
  const appLocale = locale as AppLocale;
  const t = await getTranslations({
    locale: appLocale,
    namespace: "developer",
  });
  return buildPageMetadata({
    locale: appLocale,
    routePath: "/developer",
    title: t("metaTitle"),
    description: t("summary"),
  });
}

function SectionTitle({
  icon: Icon,
  children,
}: {
  icon: typeof Code2;
  children: React.ReactNode;
}) {
  return (
    <h2 className="inline-flex items-center gap-2 text-lg font-bold text-primary sm:text-xl">
      <Icon className="h-5 w-5 text-accent" />
      <span>{children}</span>
    </h2>
  );
}

const chipClass =
  "ltr-isolate rounded-full border border-border bg-page px-2.5 py-0.5 text-[11px] font-medium text-secondary";

export default async function DeveloperPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const t = await getTranslations({ locale, namespace: "developer" });
  const strengths = t.raw("strengths") as Strength[];
  const skills = t.raw("skills") as SkillGroup[];
  const experience = t.raw("experience") as Role[];
  const projects = t.raw("projects") as Project[];

  const contacts = [
    { label: t("contactGithub"), href: DEVELOPER.github },
    { label: t("contactLinkedin"), href: DEVELOPER.linkedin },
    { label: t("contactX"), href: DEVELOPER.x },
    { label: t("contactMedium"), href: DEVELOPER.medium },
  ];

  const personJsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: DEVELOPER.name,
    jobTitle: "Frontend Engineer",
    url: DEVELOPER.github,
    sameAs: [
      DEVELOPER.github,
      DEVELOPER.linkedin,
      DEVELOPER.x,
      DEVELOPER.medium,
    ],
  };

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:space-y-10 sm:px-6 sm:py-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }}
      />

      {/* Hero */}
      <section className="space-y-6 rounded-3xl border border-border bg-surface p-5 shadow-sm sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div
            aria-hidden="true"
            className="inline-flex h-20 w-20 shrink-0 items-center justify-center rounded-3xl bg-accent font-en text-2xl font-extrabold text-accent-foreground shadow-sm"
          >
            AJ
          </div>
          <div className="min-w-0 space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-accent-soft px-3 py-1 text-xs font-bold text-accent">
              <Code2 className="h-3.5 w-3.5" />
              <span>{t("badge")}</span>
            </span>
            <h1 className="text-2xl font-extrabold leading-snug text-primary sm:text-3xl">
              {t("name")}
            </h1>
            <p className="text-sm font-semibold text-accent sm:text-base">
              {t("role")}{" "}
              <span className="ltr-isolate font-medium text-muted">
                · {t("stackLine")}
              </span>
            </p>
            <p className="inline-flex items-center gap-1.5 text-xs text-muted">
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              <span>{t("location")}</span>
            </p>
          </div>
        </div>

        <p className="max-w-3xl text-sm leading-relaxed text-secondary sm:text-base">
          {t("summary")}
        </p>

        <div className="space-y-2.5 border-t border-border pt-5">
          <h2 className="text-xs font-bold uppercase tracking-wide text-muted">
            {t("contactTitle")}
          </h2>
          <div className="flex flex-wrap gap-2">
            <a
              href={`mailto:${DEVELOPER.email}`}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground transition-opacity hover:opacity-90"
            >
              <Mail className="h-4 w-4" />
              <span>{t("contactEmail")}</span>
            </a>
            {contacts.map(({ label, href }) => (
              <a
                key={href}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border-strong bg-page px-4 py-2 text-xs font-semibold text-primary transition-colors hover:border-accent hover:text-accent"
              >
                <span>{label}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* About this project */}
      <section className="space-y-3 rounded-2xl border border-border bg-surface p-5 sm:p-6">
        <h2 className="text-base font-bold text-primary sm:text-lg">
          {t("kinotypeTitle")}
        </h2>
        <p className="text-sm leading-relaxed text-secondary">
          {t("kinotypeDesc")}
        </p>
        <a
          href={GITHUB_REPO_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline"
        >
          <span>{t("kinotypeRepo")}</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </section>

      {/* Core strengths */}
      <section className="space-y-4">
        <SectionTitle icon={Sparkles}>{t("strengthsTitle")}</SectionTitle>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {strengths.map(({ title, desc }, i) => {
            const Icon = STRENGTH_ICONS[i] ?? Sparkles;
            return (
              <div
                key={title}
                className="space-y-2.5 rounded-2xl border border-border bg-surface p-5"
              >
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft text-accent">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="text-sm font-bold text-primary">{title}</h3>
                <p className="text-xs leading-relaxed text-secondary">{desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Skills */}
      <section className="space-y-4">
        <SectionTitle icon={Wrench}>{t("skillsTitle")}</SectionTitle>
        <dl className="divide-y divide-border rounded-2xl border border-border bg-surface px-5">
          {skills.map(({ group, items }) => (
            <div
              key={group}
              className="grid grid-cols-1 gap-1 py-3.5 sm:grid-cols-[9rem_1fr] sm:gap-4"
            >
              <dt className="text-xs font-bold text-accent">{group}</dt>
              <dd className="ltr-isolate text-start font-en text-xs leading-relaxed text-secondary">
                {items}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Experience */}
      <section className="space-y-4">
        <SectionTitle icon={Briefcase}>{t("experienceTitle")}</SectionTitle>
        <ol className="space-y-4">
          {experience.map((job) => (
            <li
              key={`${job.company}-${job.period}`}
              className="space-y-3 rounded-2xl border border-border bg-surface p-5"
            >
              <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-primary">
                    {job.role}
                  </h3>
                  <p className="text-sm font-semibold text-accent">
                    {job.company}
                  </p>
                </div>
                <div className="shrink-0 text-xs text-muted sm:text-end">
                  <p className="ltr-isolate font-semibold text-secondary">
                    {job.period}
                  </p>
                  <p>{job.where}</p>
                </div>
              </div>
              <ul className="list-disc space-y-1.5 ps-5 text-xs leading-relaxed text-secondary marker:text-accent">
                {job.bullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-1.5">
                {job.tags.map((tag) => (
                  <span key={tag} className={chipClass}>
                    {tag}
                  </span>
                ))}
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* Projects */}
      <section className="space-y-4">
        <SectionTitle icon={Layers}>{t("projectsTitle")}</SectionTitle>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {projects.map(({ name, desc, meta, href }) => (
            <div
              key={name}
              className="flex flex-col justify-between gap-3 rounded-2xl border border-border bg-surface p-5"
            >
              <div className="space-y-1.5">
                <h3 className="ltr-isolate text-start font-en text-sm font-bold text-primary">
                  {name}
                </h3>
                <p className="text-xs leading-relaxed text-secondary">{desc}</p>
              </div>
              <div className="space-y-2">
                <p className="ltr-isolate text-start font-en text-[11px] text-muted">
                  {meta}
                </p>
                {href && (
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline"
                  >
                    <span>{t("viewProject")}</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Education */}
      <section className="space-y-4">
        <SectionTitle icon={GraduationCap}>{t("educationTitle")}</SectionTitle>
        <div className="space-y-3 rounded-2xl border border-border bg-surface p-5">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-secondary">
              <span className="font-bold text-primary">{t("degree")}</span>
              {" · "}
              {t("university")}
            </p>
            <span className="w-fit rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-accent">
              {t("degreeStatus")}
            </span>
          </div>
          <p className="text-xs leading-relaxed text-secondary">
            {t("languagesLine")}
          </p>
        </div>
      </section>
    </div>
  );
}
