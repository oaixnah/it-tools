import {
  ArrowLeft,
  BriefcaseBusiness,
  History,
  Search,
  ShieldCheck,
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
      ? "工具页的隐私标记会说明处理位置、敏感等级与保留方式。除你主动提交的反馈外，工具内容不会发送到服务器。反馈经 Resend 发给维护邮箱，Turnstile 处理验证信息，Upstash 只保存 HMAC 匿名限流计数。"
      : "Each tool's privacy badge explains processing location, sensitivity, and retention. Tool content is never sent to a server unless you actively submit feedback. Resend delivers feedback to the maintainer, Turnstile processes verification data, and Upstash stores only HMAC-anonymous rate-limit counters.",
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
      ? "工作流页可以保存 2–8 个兼容文本工具的顺序。启动后，工具头部会显示当前步骤，并在你生成结果后由你确认发送到下一步。它只记录名称、工具和端口连接，不保存或自动运行输入、结果、文件、密钥、草稿、预设或历史。"
      : "The workflows page saves an ordered path through 2–8 compatible text tools. After you start one, the tool header shows the current step and waits for you to generate and confirm each handoff. It records only the name, tools, and port connections; it never saves or automatically runs inputs, results, files, keys, drafts, presets, or history.",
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
    [History, copy.historyTitle, copy.historyBody],
    [BriefcaseBusiness, copy.workspaceTitle, copy.workspaceBody],
    [Workflow, copy.workflowsTitle, copy.workflowsBody],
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
