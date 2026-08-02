import {
  ArrowLeft,
  BriefcaseBusiness,
  History,
  KeyRound,
  Search,
  ShieldCheck,
  UserRound,
  Workflow,
} from "lucide-react";
import type { Metadata, Route } from "next";
import { notFound } from "next/navigation";

import { OfflineLink } from "@/components/layout/offline-link";
import { FeedbackForm } from "@/components/feedback/feedback-form";
import { Badge } from "@/components/ui/badge";
import { isLocale } from "@/lib/i18n/config";

function helpCopy(locale: "zh" | "en") {
  const zh = locale === "zh";
  return {
    title: zh ? "帮助与反馈" : "Help & feedback",
    description: zh
      ? "了解如何找到工具、在本地处理内容并继续你的工作流。"
      : "Learn how to find tools, process content locally, and continue your workflow.",
    back: zh ? "返回首页" : "Back to home",
    quickTitle: zh ? "快速开始" : "Quick start",
    quickBody: zh
      ? "从首页的任务卡开始，或使用顶部搜索。搜索同时匹配中英文名称、描述与关键词。"
      : "Start from a task card on the home page or use the search field in the header. Search matches names, descriptions, and keywords in both languages.",
    privacyTitle: zh ? "本地、离线与隐私" : "Local, offline, and private",
    privacyBody: zh
      ? "工具页的隐私标记会说明处理位置、敏感等级与保留方式。工具输入、输出、文件、密钥、草稿、预设和历史不会因为登录而上传。只有在你主动开启工作流同步后，浏览器才会发送已保存工作流配置的 AES-GCM 密文与无密文删除墓碑；服务器不会取得恢复码或工作流明文。你主动提交反馈时，Resend 会投递正文；Turnstile 处理验证信息，Upstash 只保存 HMAC 匿名限流计数。"
      : "Each tool's privacy badge explains processing location, sensitivity, and retention. Signing in never uploads tool input, output, files, keys, drafts, presets, or history. Only after you explicitly enable workflow sync does the browser send AES-GCM ciphertext for saved workflow configurations and content-free deletion tombstones; the server never receives the recovery code or workflow plaintext. When you actively submit feedback, Resend delivers its content, Turnstile processes verification data, and Upstash stores only HMAC-anonymous rate-limit counters.",
    accountTitle: zh
      ? "账号、设备与数据区域"
      : "Account, devices, and data region",
    accountBody: zh
      ? "账号功能仅用于 Pro 权益和你主动开启的端到端加密工作流同步。国际区身份、会话、账单投影和工作流密文使用新加坡 PostgreSQL；Magic Link 经 Resend 投递，GitHub 登录会与 GitHub 通信。销售开放后，Stripe Checkout 与 Portal 会处理付款、发票和必要账务数据，Stripe 只收到内部账号标识，不会收到工具内容、工作流明文或会话令牌。服务器会在会话有效期内保存 IP 与 User-Agent 用于限流和设备安全；账号、账单与同步 API 均不进入 PWA 缓存。中国大陆区将在主体、备案和国内供应商就绪后使用独立应用、数据库、邮件、验证、支付、反馈、备份和日志，首版不跨区统一登录或自动同步。"
      : "Accounts are only for Pro access and encrypted workflow sync you explicitly enable. Global identity, sessions, billing projections, and workflow ciphertext use Singapore PostgreSQL; Resend delivers Magic Links and GitHub sign-in communicates with GitHub. Once sales open, Stripe Checkout and Portal process payment, invoice, and required billing data; Stripe receives an internal account identifier but never tool content, workflow plaintext, or session tokens. The server retains IP and User-Agent metadata for rate limiting and device security while a session is active; account, billing, and sync APIs stay out of PWA caches. Once its entity, filing, and domestic providers are ready, mainland China will use a separate app, database, email, verification, payment, feedback, backup, and logging plane. V1 does not provide cross-region sign-in or automatic sync.",
    historyTitle: zh ? "历史、草稿与预设" : "History, drafts, and presets",
    historyBody: zh
      ? "这些功能默认不保存工具输入。你可以按工具开启草稿或历史；机密工具只允许当前会话存储。预设仅包含工具声明为安全的配置字段。"
      : "These features do not save tool input by default. Drafts and history are enabled per tool; secret tools use session-only storage. Presets contain only settings declared safe by the tool.",
    workspaceTitle: zh ? "连续工作区" : "Continuous workspace",
    workspaceBody: zh
      ? "生成文本或受支持的文件结果后，打开连续工作区，搜索兼容工具并发送。传递内容仅保留在当前应用内存中，文件 10 分钟后失效且不写入本地存储；目标已有输入时会先请求确认。"
      : "After generating text or a supported file result, open the continuous workspace, search for a compatible tool, and send it. Handoffs stay only in current app memory; files expire after 10 minutes and are never written to local storage. Existing target input is replaced only after confirmation.",
    workflowsTitle: zh ? "已保存工作流" : "Saved workflows",
    workflowsBody: zh
      ? "工作流页可以保存 2–8 个兼容文本工具的顺序。启动后，工具头部会显示当前步骤，并在你生成结果后由你确认发送到下一步。它只记录名称、工具和端口连接，不保存或自动运行输入、结果、文件、密钥、草稿、预设或历史。符合权益时可主动开启端到端加密同步：首次必须保存并完整重新输入恢复码，新设备必须用恢复码验证，双端修改时由你明确选择保留本地、远端或另存副本。恢复码不会上传，离线也不阻断本地编辑。"
      : "The workflows page saves an ordered path through 2–8 compatible text tools. After you start one, the tool header shows the current step and waits for you to generate and confirm each handoff. It records only the name, tools, and port connections; it never saves or automatically runs inputs, results, files, keys, drafts, presets, or history. Eligible accounts can explicitly enable end-to-end encrypted sync: initial setup requires saving and fully re-entering a recovery code, new devices must verify that code, and concurrent changes require an explicit choice to keep local, keep remote, or save a copy. The recovery code is never uploaded, and offline editing remains available.",
    lifecycleTitle: zh
      ? "密钥重置与账号删除"
      : "Key reset and account deletion",
    lifecycleBody: zh
      ? "这两项操作都要求最近十分钟内重新验证并完整输入确认短语。重置同步密钥会永久删除该账号的云端密文与墓碑、撤销全部设备会话，并移除当前设备的同步密钥；本地工作流保留，重新登录后可以创建新密钥。删除账号会立即移除在线身份、会话、权益投影和工作流密文；当前设备的本地工作流仍保留。区域作业会在 24 小时目标内把 HMAC 匿名标记投递到同区域独立删除账本，再幂等清理支付客户资料；作业完成前，原始账号 UUID 和支付客户 ID 仅暂存在同区域受限队列表，不含邮箱、工具内容或密文。支付机构依法保留的账务记录仍受其政策约束。匿名标记保留 35 天，任何备份恢复后都必须先重放再开放流量。国际区与中国大陆区的队列、标记、密钥和恢复作业完全隔离。"
      : "Both actions require sign-in verification within the last ten minutes and the full confirmation phrase. Resetting the sync key permanently removes the account's cloud ciphertext and tombstones, revokes every device session, and removes the sync key from the current device; local workflows remain, and a new key can be created after signing in again. Account deletion immediately removes online identity, sessions, entitlement projections, and workflow ciphertext while retaining local workflows on the current device. A regional job targets 24 hours to deliver an HMAC-anonymous marker to an independent same-region deletion ledger, then idempotently remove payment customer data. Until completion, the raw account UUID and payment customer ID exist only in the restricted same-region queue table; it contains no email, tool content, or ciphertext. Billing records the provider is legally required to retain remain subject to its policy. Anonymous markers remain for 35 days and must be replayed before traffic reopens after any backup restore. Global and mainland China queues, markers, keys, and recovery jobs are fully isolated.",
    limitsTitle: zh ? "工具限制" : "Tool limits",
    limitsBody: zh
      ? "文件大小、文本长度、浏览器能力和下载格式因工具而异。具体限制会在对应工具界面中说明；不会在后台上传过大输入。"
      : "File size, text length, browser capability, and download formats vary by tool. Each tool states its own limits and does not upload oversized input in the background.",
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const copy = helpCopy(locale);
  return { title: copy.title, description: copy.description };
}

export default async function HelpPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const copy = helpCopy(locale);
  const feedbackEnabled = Boolean(
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY &&
    process.env.TURNSTILE_SECRET_KEY &&
    process.env.TURNSTILE_ALLOWED_HOSTNAMES &&
    process.env.RESEND_API_KEY &&
    process.env.FEEDBACK_FROM_EMAIL &&
    process.env.FEEDBACK_TO_EMAIL &&
    process.env.UPSTASH_REDIS_REST_URL &&
    process.env.UPSTASH_REDIS_REST_TOKEN &&
    process.env.FEEDBACK_RATE_LIMIT_SECRET,
  );
  const sections = [
    [Search, copy.quickTitle, copy.quickBody],
    [ShieldCheck, copy.privacyTitle, copy.privacyBody],
    [UserRound, copy.accountTitle, copy.accountBody],
    [History, copy.historyTitle, copy.historyBody],
    [BriefcaseBusiness, copy.workspaceTitle, copy.workspaceBody],
    [Workflow, copy.workflowsTitle, copy.workflowsBody],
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
        <Badge variant="local">
          {locale === "zh" ? "可离线阅读" : "Available offline"}
        </Badge>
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
        siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? ""}
        enabled={feedbackEnabled}
        appRevision={process.env.NEXT_PUBLIC_PWA_REVISION ?? "development"}
      />
    </div>
  );
}
