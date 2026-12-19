import {
  ArrowLeft,
  ArrowRight,
  Check,
  Cloud,
  LockKeyhole,
  Minus,
  Server,
  ShieldCheck,
  Sparkles,
  Workflow,
  Zap,
} from "lucide-react";
import type { Metadata, Route } from "next";
import { notFound } from "next/navigation";

import { OfflineLink } from "@/components/layout/offline-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { isLocale } from "@/lib/i18n/config";
import { proPageCopyFor } from "@/lib/i18n/ui-copy/pro-page";
import { getProPlanAvailability } from "@/lib/pro/plan-availability";
import { toolRegistry } from "@/lib/tools/registry";

function StatusMark({ value, label }: { value: string | null; label: string }) {
  return value ? (
    <span className="flex items-start gap-1.5">
      <Check
        className="mt-0.5 size-3.5 shrink-0 text-emerald-600"
        aria-hidden="true"
      />
      <span>{value}</span>
    </span>
  ) : (
    <span className="text-muted-foreground flex items-center gap-1.5">
      <Minus className="size-3.5" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/pro">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const copy = proPageCopyFor(locale, toolRegistry.length);
  return {
    title: copy.metadataTitle,
    description: copy.metadataDescription,
  };
}

export default async function ProPage({ params }: PageProps<"/[locale]/pro">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const copy = proPageCopyFor(locale, toolRegistry.length);
  const availability = getProPlanAvailability();
  const statusText =
    availability.status === "available"
      ? copy.available
      : availability.status === "region-unavailable"
        ? copy.regionUnavailable
        : copy.preview;
  const statusBody =
    availability.status === "available"
      ? copy.availableBody
      : availability.status === "region-unavailable"
        ? copy.regionUnavailableBody
        : copy.previewBody;

  return (
    <main className="mx-auto min-h-[calc(100svh-3rem)] max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
      <OfflineLink
        href={`/${locale}` as Route}
        className="text-muted-foreground hover:text-foreground inline-flex min-h-9 items-center gap-2 text-xs"
      >
        <ArrowLeft className="size-3.5" />
        {copy.back}
      </OfflineLink>

      <section className="mt-5 grid gap-6 lg:grid-cols-[1fr_21rem] lg:items-start">
        <div>
          <div className="text-primary flex items-center gap-2 text-xs font-semibold tracking-wide uppercase">
            <Sparkles className="size-4" />
            {copy.eyebrow}
          </div>
          <h1 className="mt-3 max-w-3xl text-3xl font-semibold tracking-tight sm:text-4xl">
            {copy.title}
          </h1>
          <p className="text-muted-foreground mt-4 max-w-3xl text-sm leading-6 sm:text-base">
            {copy.description}
          </p>
        </div>

        <Card className="border-primary/30 bg-primary/[0.03]">
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <CardTitle className="text-lg">Pro</CardTitle>
              <Badge
                variant={
                  availability.status === "available" ? "default" : "outline"
                }
              >
                {statusText}
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold">{copy.price}</div>
            <p className="text-muted-foreground mt-1 text-xs">{copy.annual}</p>
            <p className="mt-4 flex items-start gap-2 text-xs leading-5">
              <Sparkles className="text-primary mt-0.5 size-3.5 shrink-0" />
              {copy.trial}
            </p>
            <p className="text-muted-foreground mt-3 text-xs leading-5">
              {statusBody}
            </p>
            <Button asChild className="mt-5 w-full">
              <OfflineLink
                href={
                  (availability.accountAvailable
                    ? `/${locale}/account`
                    : `/${locale}`) as Route
                }
              >
                {availability.checkoutAvailable
                  ? copy.startTrial
                  : availability.accountAvailable
                    ? copy.openAccount
                    : copy.useFree}
                <ArrowRight />
              </OfflineLink>
            </Button>
          </CardContent>
        </Card>
      </section>

      <section className="mt-12" aria-labelledby="plan-comparison-title">
        <h2 id="plan-comparison-title" className="text-xl font-semibold">
          {copy.compareTitle}
        </h2>
        <p className="text-muted-foreground mt-2 max-w-3xl text-sm leading-6">
          {copy.compareBody}
        </p>
        <div className="mt-5 overflow-x-auto rounded-md border">
          <table className="w-full min-w-[46rem] border-collapse text-left text-xs">
            <thead className="bg-muted/50">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">
                  {copy.plan}
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  {copy.free}
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  {copy.pro}
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  {copy.team}{" "}
                  <Badge variant="outline">{copy.previewLabel}</Badge>
                </th>
              </tr>
            </thead>
            <tbody>
              {copy.rows.map((row) => (
                <tr key={row.feature} className="border-t align-top">
                  <th scope="row" className="px-4 py-3 font-medium">
                    {row.feature}
                  </th>
                  <td className="px-4 py-3">
                    <StatusMark value={row.free} label={copy.notIncluded} />
                  </td>
                  <td className="px-4 py-3">
                    <StatusMark value={row.pro} label={copy.notIncluded} />
                  </td>
                  <td className="px-4 py-3">
                    <StatusMark value={row.team} label={copy.notIncluded} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-10 grid gap-4 sm:grid-cols-2">
        {[
          [ShieldCheck, copy.neverTitle, copy.neverBody],
          [LockKeyhole, copy.syncTitle, copy.syncBody],
          [Zap, copy.apiTitle, copy.apiBody],
          [Server, copy.regionTitle, copy.regionBody],
          [Workflow, copy.exitTitle, copy.exitBody],
        ].map(([Icon, title, body], index) => (
          <Card
            key={String(title)}
            className={index === 0 ? "sm:col-span-2" : undefined}
          >
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <Icon className="text-primary size-4" />
                {String(title)}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground text-xs leading-5">
                {String(body)}
              </p>
            </CardContent>
          </Card>
        ))}
      </section>

      <section className="mt-4 rounded-md border border-dashed p-4">
        <div className="flex items-start gap-3">
          <Cloud className="text-primary mt-0.5 size-4 shrink-0" />
          <p className="text-muted-foreground text-xs leading-5">
            {copy.teamNotice}
          </p>
        </div>
      </section>

      <div className="mt-8 flex flex-wrap gap-3">
        <Button asChild variant="outline">
          <OfflineLink href={`/${locale}/help` as Route}>
            {copy.learnMore}
          </OfflineLink>
        </Button>
        <Button asChild variant="ghost">
          <OfflineLink href={`/${locale}/workflows` as Route}>
            {copy.exploreSavedWorkflows}
          </OfflineLink>
        </Button>
      </div>
    </main>
  );
}
