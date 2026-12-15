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
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getProPlanAvailability } from "@/lib/pro/plan-availability";
import { toolRegistry } from "@/lib/tools/registry";

function planCopy(locale: Locale) {
  const zh = locale === "zh";
  return {
    metadataTitle: zh ? "Pro 方案与价格" : "Pro plans and pricing",
    metadataDescription: zh
      ? "比较 IT Tools 免费、Pro 与 Team 能力，了解价格、区域、隐私和降级出口。"
      : "Compare IT Tools Free, Pro, and Team capabilities, including pricing, regions, privacy, and downgrade paths.",
    back: zh ? "返回首页" : "Back to home",
    eyebrow: zh ? "Pro 价值与方案" : "Pro value and plans",
    title: zh
      ? "本地工作永久免费，只为连接能力付费"
      : "Local work stays free. Pay only for connected capabilities.",
    description: zh
      ? `${toolRegistry.length} 个本地工具、文件批处理和已保存工作流不设付费墙。Pro 面向需要跨设备加密同步或用 API 自动处理 JSON 的用户。`
      : `All ${toolRegistry.length} local tools, file batching, and saved workflows stay outside the paywall. Pro is for people who need encrypted cross-device sync or API-driven JSON automation.`,
    price: zh ? "USD 5 / 月" : "USD 5 / month",
    annual: zh
      ? "或 USD 48 / 年，每年省 USD 12"
      : "Or USD 48 / year — save USD 12 annually",
    trial: zh
      ? "14 天无卡试用，仅限首次符合条件的账号"
      : "14-day no-card trial for first-time eligible accounts",
    available: zh ? "国际区已可订阅" : "Available in the global region",
    preview: zh ? "方案预览 · 尚未开放销售" : "Plan preview · sales not open",
    regionUnavailable: zh
      ? "中国大陆区尚未开放 Pro"
      : "Pro is not yet available in mainland China",
    availableBody: zh
      ? "登录后可选择月付或年付并开始试用。结账由 Stripe 托管。"
      : "Sign in to choose monthly or annual billing and start the trial. Checkout is hosted by Stripe.",
    previewBody: zh
      ? "当前不会创建收费。账号、同步与支付完成区域上线验证后，结账入口才会启用。"
      : "No charge can be created right now. Checkout will activate only after accounts, sync, and billing pass regional launch verification.",
    regionUnavailableBody: zh
      ? "本地工具仍完整可用。中国大陆区未来使用独立主体、身份、数据库和国内支付，不接入国际区 Stripe。"
      : "Local tools remain fully available. Mainland China will use a separate entity, identity plane, database, and domestic billing instead of global Stripe.",
    startTrial: zh ? "登录并开始试用" : "Sign in and start trial",
    openAccount: zh ? "查看账号状态" : "View account status",
    useFree: zh ? "继续使用免费工具" : "Keep using free tools",
    compareTitle: zh ? "方案对比" : "Compare plans",
    compareBody: zh
      ? "Pro 不会削减免费功能；它只增加需要服务器或跨设备连接的能力。Team 目前仅是治理预览，尚未销售。"
      : "Pro does not remove Free features; it only adds capabilities that need a server or cross-device connection. Team is currently a governance preview and is not for sale.",
    plan: zh ? "能力" : "Capability",
    free: zh ? "免费" : "Free",
    pro: "Pro",
    team: "Team",
    included: zh ? "包含" : "Included",
    notIncluded: zh ? "不包含" : "Not included",
    previewLabel: zh ? "预览" : "Preview",
    rows: [
      {
        feature: zh
          ? `${toolRegistry.length} 个本地工具与离线处理`
          : `${toolRegistry.length} local tools and offline processing`,
        free: zh ? "完整" : "Full",
        pro: zh ? "完整" : "Full",
        team: zh ? "完整" : "Full",
      },
      {
        feature: zh
          ? "本地文件批处理与工作流"
          : "Local file batching and workflows",
        free: zh ? "每设备 50 条" : "50 per device",
        pro: zh ? "每设备 50 条" : "50 per device",
        team: zh ? "每设备 50 条" : "50 per device",
      },
      {
        feature: zh
          ? "端到端加密工作流同步"
          : "End-to-end encrypted workflow sync",
        free: null,
        pro: zh ? "50 条 · 2 MiB" : "50 workflows · 2 MiB",
        team: zh ? "包含" : "Included",
      },
      {
        feature: zh ? "JSON Automation API" : "JSON Automation API",
        free: null,
        pro: zh ? "60 次 / Key / 小时" : "60 runs / key / hour",
        team: zh ? "600 次 / Key / 小时" : "600 runs / key / hour",
      },
      {
        feature: zh
          ? "团队空间、角色与邀请"
          : "Team spaces, roles, and invites",
        free: null,
        pro: null,
        team: zh ? "仅权限治理预览" : "Governance preview only",
      },
    ],
    neverTitle: zh ? "免费版不会失去什么" : "What Free never loses",
    neverBody: zh
      ? "工具输入、输出、文件、密钥、草稿、预设、历史、本地批处理和本地工作流不会因为 Pro 上线而被限制。登录也不会读取或上传这些内容。"
      : "Tool inputs, outputs, files, keys, drafts, presets, history, local batching, and local workflows will not be restricted when Pro launches. Signing in does not read or upload them.",
    syncTitle: zh ? "加密同步" : "Encrypted sync",
    syncBody: zh
      ? "浏览器加密已保存工作流配置；服务器只保存密文和无内容墓碑，永远拿不到恢复码或工作流明文。"
      : "The browser encrypts saved workflow configurations. The server stores only ciphertext and content-free tombstones, never recovery codes or workflow plaintext.",
    apiTitle: "Automation API",
    apiBody: zh
      ? "只有你主动发送到 API 的 JSON 会进入所在区域服务器内存；输入和输出不写数据库、日志、历史或同步。"
      : "Only JSON you explicitly send to the API enters regional server memory. Inputs and outputs are not written to databases, logs, history, or sync.",
    regionTitle: zh ? "两个独立区域" : "Two isolated regions",
    regionBody: zh
      ? "非中国大陆使用新加坡数据平面；中国大陆未来使用独立应用和国内供应商。首版不提供跨区账号、同步或团队。"
      : "Outside mainland China uses the Singapore data plane; mainland China will use a separate app and domestic providers. V1 has no cross-region account, sync, or team access.",
    exitTitle: zh
      ? "可以退出，不锁住本地工作"
      : "A clear exit without locking local work",
    exitBody: zh
      ? "欠费后最多 7 天只读；取消后提供 30 天只读出口期。同步写入和 Automation API 会停止，但设备上的免费工具与本地工作流继续可用。"
      : "Past-due accounts get up to 7 days of read-only access; cancellation includes a 30-day read-only exit window. Sync writes and the Automation API stop, while free tools and local workflows on each device remain available.",
    teamNotice: zh
      ? "Team 尚未销售。当前 V1 只管理同一区域的空间、角色、邀请和权限事件，不共享工具内容、文件或工作流。"
      : "Team is not for sale. V1 only governs same-region spaces, roles, invites, and access events; it does not share tool content, files, or workflows.",
    learnMore: zh ? "查看隐私与功能限制" : "Read privacy and feature limits",
  };
}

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
  const copy = planCopy(locale);
  return {
    title: copy.metadataTitle,
    description: copy.metadataDescription,
  };
}

export default async function ProPage({ params }: PageProps<"/[locale]/pro">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const copy = planCopy(locale);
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
            {locale === "zh" ? "查看已保存工作流" : "Explore saved workflows"}
          </OfflineLink>
        </Button>
      </div>
    </main>
  );
}
