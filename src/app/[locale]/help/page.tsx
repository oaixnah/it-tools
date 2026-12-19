import {
  ArrowLeft,
  Braces,
  BriefcaseBusiness,
  History,
  KeyRound,
  Search,
  ShieldCheck,
  Users,
  UserRound,
  Workflow,
} from "lucide-react";
import type { Metadata, Route } from "next";
import { notFound } from "next/navigation";

import { OfflineLink } from "@/components/layout/offline-link";
import { FeedbackForm } from "@/components/feedback/feedback-form";
import { Badge } from "@/components/ui/badge";
import { readFeedbackPublicConfig } from "@/lib/feedback/server";
import { isLocale } from "@/lib/i18n/config";
import { helpPageCopyFor } from "@/lib/i18n/ui-copy/help-page";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const copy = helpPageCopyFor(locale, null);
  return { title: copy.title, description: copy.description };
}

export default async function HelpPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const feedbackConfiguration = readFeedbackPublicConfig();
  const copy = helpPageCopyFor(locale, feedbackConfiguration.reason);
  const sections = [
    [Search, copy.quickTitle, copy.quickBody],
    [ShieldCheck, copy.privacyTitle, copy.privacyBody],
    [UserRound, copy.accountTitle, copy.accountBody],
    [History, copy.historyTitle, copy.historyBody],
    [BriefcaseBusiness, copy.workspaceTitle, copy.workspaceBody],
    [Workflow, copy.workflowsTitle, copy.workflowsBody],
    [Braces, copy.automationTitle, copy.automationBody],
    [Users, copy.teamTitle, copy.teamBody],
    [KeyRound, copy.lifecycleTitle, copy.lifecycleBody],
  ] as const;

  return (
    <div className="mx-auto min-h-[calc(100svh-3rem)] max-w-4xl px-4 py-6 sm:px-6 sm:py-9">
      <OfflineLink
        href={`/${locale}` as Route}
        className="text-muted-foreground hover:text-foreground inline-flex min-h-9 items-center gap-2 text-xs"
      >
        <ArrowLeft className="size-3.5" />
        {copy.back}
      </OfflineLink>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{copy.title}</h1>
        <Badge variant="local">{copy.availableOffline}</Badge>
      </div>
      <p className="text-muted-foreground mt-2 max-w-2xl text-sm leading-6">
        {copy.description}
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {sections.map(([Icon, title, body]) => (
          <section key={title} className="rounded-md border p-4">
            <div className="flex items-center gap-2">
              <Icon className="text-primary size-4" />
              <h2 className="text-sm font-semibold">{title}</h2>
            </div>
            <p className="text-muted-foreground mt-3 text-xs leading-5">
              {body}
            </p>
          </section>
        ))}
      </div>

      <section className="mt-4 rounded-md border p-4">
        <h2 className="text-sm font-semibold">{copy.limitsTitle}</h2>
        <p className="text-muted-foreground mt-3 text-xs leading-5">
          {copy.limitsBody}
        </p>
      </section>
      <FeedbackForm
        locale={locale}
        configuration={feedbackConfiguration}
        appRevision={process.env.NEXT_PUBLIC_PWA_REVISION ?? "development"}
      />
    </div>
  );
}
