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
import {
  readFeedbackPublicConfig,
  type FeedbackAvailabilityReason,
} from "@/lib/feedback/server";
import { isLocale } from "@/lib/i18n/config";

function helpCopy(
  locale: "zh" | "en",
  feedbackReason: FeedbackAvailabilityReason | null,
) {
  const zh = locale === "zh";
  const feedbackPrivacy =
    feedbackReason === "provider-unavailable-in-region"
      ? zh
        ? "中国大陆区反馈尚未接入国内供应商，当前不会收集反馈，也不会把反馈转发到非大陆区域。"
        : "Feedback is not yet connected to mainland China providers. No feedback is collected there or forwarded to the global region."
      : zh
        ? "你主动提交反馈时，Resend 会投递正文；Turnstile 处理验证信息，Upstash 只保存 HMAC 匿名限流计数。"
        : "When you actively submit feedback, Resend delivers its content, Turnstile processes verification data, and Upstash stores only HMAC-anonymous rate-limit counters.";
  return {
    title: zh ? "帮助与反馈" : "Help & feedback",
    description: zh
      ? "了解如何找到工具、在本地处理内容并继续你的工作流。"
      : "Learn how to find tools, process content locally, and continue your workflow.",
    back: zh ? "返回首页" : "Back to home",
    quickTitle: zh ? "快速开始" : "Quick start",
    quickBody: zh
      ? "从首页的任务卡开始，或主动粘贴最多 64 KiB 的文本，让浏览器识别 JSON、URL、JWT、表格、配置与常见安全格式并推荐工具；兼容工具可直接接收当前内存中的内容。顶部搜索同时匹配中英文名称、描述与关键词。"
      : "Start from a task card, or intentionally paste up to 64 KiB of text so the browser can recognize JSON, URLs, JWTs, tabular data, configuration, and common security formats. Compatible tools can receive that content directly from current app memory. Header search matches names, descriptions, and keywords in both languages.",
    privacyTitle: zh ? "本地、离线与隐私" : "Local, offline, and private",
    privacyBody: zh
      ? `工具页的隐私标记会说明处理位置、敏感等级与保留方式。首页内容识别不会读取系统剪贴板，只分析你主动粘贴的文本，并且不联网、不写入草稿、历史或本地存储；只有具备声明文本端口的工具才会通过当前应用内存接收内容。交互式本地工具的输入、输出、文件、密钥、草稿、预设和历史不会因为登录而上传。只有在你主动开启工作流同步后，浏览器才会发送已保存工作流配置的 AES-GCM 密文与无密文删除墓碑；服务器不会取得恢复码或工作流明文。Automation API 仅处理你明确发送到其端点的 JSON。${feedbackPrivacy}`
      : `Each tool's privacy badge explains processing location, sensitivity, and retention. Home-page content recognition never reads the system clipboard: it analyzes only text you intentionally paste, without network access or writes to drafts, history, or local storage. Only tools with a declared text port receive that content through current app memory. Signing in never uploads input, output, files, keys, drafts, presets, or history from interactive local tools. Only after you explicitly enable workflow sync does the browser send AES-GCM ciphertext for saved workflow configurations and content-free deletion tombstones; the server never receives the recovery code or workflow plaintext. The Automation API processes only JSON you explicitly send to its endpoint. ${feedbackPrivacy}`,
    accountTitle: zh
      ? "账号、设备与数据区域"
      : "Account, devices, and data region",
    accountBody: zh
      ? "账号功能仅用于 Pro/Team 权益、你主动开启的端到端加密工作流同步、Automation API Key 和团队权限管理。国际区身份、会话、账单投影、工作流密文、API/邀请 HMAC、匿名用量时间戳与团队元数据使用新加坡 PostgreSQL；Magic Link 经 Resend 投递，GitHub 登录会与 GitHub 通信。销售开放后，Stripe Checkout 与 Portal 会处理付款、发票和必要账务数据，Stripe 只收到内部账号标识，不会收到工具内容、工作流明文、Automation API JSON 或会话令牌。服务器会在会话有效期内保存 IP 与 User-Agent 用于限流和设备安全；账号、账单、同步、Automation API 与 Team API 均不进入 PWA 缓存。中国大陆区将在主体、备案和国内供应商就绪后使用独立应用、数据库、邮件、验证、支付、反馈、备份和日志，首版不跨区统一登录、团队或自动同步。"
      : "Accounts are only for Pro/Team access, encrypted workflow sync you explicitly enable, Automation API keys, and Team access management. Global identity, sessions, billing projections, workflow ciphertext, API/invite HMACs, anonymous usage timestamps, and Team metadata use Singapore PostgreSQL; Resend delivers Magic Links and GitHub sign-in communicates with GitHub. Once sales open, Stripe Checkout and Portal process payment, invoice, and required billing data; Stripe receives an internal account identifier but never tool content, workflow plaintext, Automation API JSON, or session tokens. The server retains IP and User-Agent metadata for rate limiting and device security while a session is active; account, billing, sync, Automation, and Team APIs stay out of PWA caches. Once its entity, filing, and domestic providers are ready, mainland China will use a separate app, database, email, verification, payment, feedback, backup, and logging plane. V1 does not provide cross-region sign-in, teams, or automatic sync.",
    historyTitle: zh ? "历史、草稿与预设" : "History, drafts, and presets",
    historyBody: zh
      ? "这些功能默认不保存工具输入。你可以按工具开启草稿或历史；机密工具只允许当前会话存储。预设仅包含工具声明为安全的配置字段。JSON、YAML、XML、TOML、INI、Properties、Data Diff、Query Transform Lab、JSON Schema Mock、Data Structure Generator、Data to SQL、CSV/TSV 查看与转换、JSON-LD、robots.txt、Sitemap、Code Formatter、Markdown 工作台的 Markdown/HTML、Regex Tester 测试文本、合并冲突辅助的冲突原文、文本大小写转换、行处理器、文本统计、Text Diff 左右输入、Unicode Inspector 的不可见字符检查文本、Base Encoder、Mail Encoding、Compression 与 Binary Serialization 文本输入提供会话撤销/重做；只读输出、文件字节和短字段不提供。前六个格式化器可拖放或选择文件；Code Formatter、Markdown 工作台、Text Diff、合并冲突辅助、文本大小写转换、行处理器、文本统计、Regex Tester、Text Escape、Text Generator、URL Encoder、JOSE Inspector、Punycode Converter、AES-GCM Envelope、Secret Scanner、Personal Data Scanner、Text Redactor、Database Connection Inspector、Env Inspector、Dockerfile Analyzer、Docker Compose Analyzer、Kubernetes Manifest Analyzer、SVG Sanitizer & Viewer、SVG Formatter & Minifier 与 SVG Converter 也可从各自标明的字段选择文件。这三十一个入口都只接受匹配类型的严格 UTF-8 单文件，并在覆盖非空输入前逐字段确认；前十九个上限为 5 MiB，AES-GCM JSON 包保留约 66.75 MiB，三个敏感扫描/脱敏工具为 1 MiB，数据库连接串和四个 DevOps 配置工具为 512 KiB，三个 SVG 工具为 2 MiB。标准无扩展名 `Dockerfile` 只按精确文件名接受。未编辑的导入值及 URL Encoder 由其解析得到且未编辑的查询参数不会进入自动草稿或复制、下载、执行历史；三个敏感扫描/脱敏工具和三个 SVG 工具始终排除草稿、历史、预设和工作区。主动编辑后，支持持久化的工具才恢复原有显式规则。待确认内容只存在于当前页面内存且不会上传；六个格式化器也不保留文件名。"
      : "These features do not save tool input by default. Drafts and history are enabled per tool; secret tools use session-only storage. Presets contain only settings declared safe by the tool. Editable inputs in JSON, YAML, XML, TOML, INI, Properties, Data Diff, Query Transform Lab, JSON Schema Mock, Data Structure Generator, Data to SQL, CSV/TSV Viewer & Converter, JSON-LD, robots.txt, Sitemap, Code Formatter, Markdown Workbench Markdown/HTML, Regex Tester test text, Merge Conflict Resolver source, Text Case Converter, Line Processor, Text Statistics, both Text Diff sides, Unicode Inspector's invisible-character text, Base Encoder, Mail Encoding, Compression, and Binary Serialization provide session undo and redo; read-only outputs, file bytes, and short fields do not. The first six formatters accept files by drop or selection; Code Formatter, Markdown Workbench, Text Diff, Merge Conflict Resolver, Text Case Converter, Line Processor, Text Statistics, Regex Tester, Text Escape, Text Generator, URL Encoder, JOSE Inspector, Punycode Converter, AES-GCM Envelope, Secret Scanner, Personal Data Scanner, Text Redactor, Database Connection Inspector, Env Inspector, Dockerfile Analyzer, Docker Compose Analyzer, Kubernetes Manifest Analyzer, SVG Sanitizer & Viewer, SVG Formatter & Minifier, and SVG Converter also select files into their explicitly labeled fields. These thirty-one entries accept one matching strict UTF-8 file and confirm each field before replacing non-empty input. The first nineteen are limited to 5 MiB, AES-GCM JSON packages retain about 66.75 MiB, the three sensitive scanning/redaction tools use 1 MiB, database connection strings plus the four DevOps configuration tools use 512 KiB, and the three SVG tools use 2 MiB. A standard extensionless `Dockerfile` is accepted only as an exact file name. Unedited imports—and unedited query parameters parsed from them by URL Encoder—bypass automatic drafts and copy, download, or execution history; the three sensitive scanning/redaction tools and three SVG tools always exclude drafts, history, presets, and the workspace. Tools that support persistence resume their existing opt-in rules only after you edit the input. Pending content stays only in current page memory and is never uploaded; the six formatters do not retain file names either.",
    workspaceTitle: zh ? "连续工作区" : "Continuous workspace",
    workspaceBody: zh
      ? "生成文本或受支持的文件结果后，打开连续工作区，搜索兼容工具并发送。传递内容仅保留在当前应用内存中，文件 10 分钟后失效且不写入本地存储；目标已有输入时会先请求确认。"
      : "After generating text or a supported file result, open the continuous workspace, search for a compatible tool, and send it. Handoffs stay only in current app memory; files expire after 10 minutes and are never written to local storage. Existing target input is replaced only after confirmation.",
    workflowsTitle: zh ? "已保存工作流" : "Saved workflows",
    workflowsBody: zh
      ? "工作流页可以保存 2–8 个兼容文本工具的顺序。启动后，工具头部会显示当前步骤，并在你生成结果后由你确认发送到下一步。它只记录名称、工具和端口连接，不保存或自动运行输入、结果、文件、密钥、草稿、预设或历史。符合权益时可主动开启端到端加密同步：首次必须保存并完整重新输入恢复码，新设备必须用恢复码验证，双端修改时由你明确选择保留本地、远端或另存副本。恢复码不会上传，离线也不阻断本地编辑。"
      : "The workflows page saves an ordered path through 2–8 compatible text tools. After you start one, the tool header shows the current step and waits for you to generate and confirm each handoff. It records only the name, tools, and port connections; it never saves or automatically runs inputs, results, files, keys, drafts, presets, or history. Eligible accounts can explicitly enable end-to-end encrypted sync: initial setup requires saving and fully re-entering a recovery code, new devices must verify that code, and concurrent changes require an explicit choice to keep local, keep remote, or save a copy. The recovery code is never uploaded, and offline editing remains available.",
    automationTitle: zh ? "Automation API" : "Automation API",
    automationBody: zh
      ? "国际区符合权益的账号可创建最多 10 个、90 天到期的区域 API Key，调用 JSON Formatter 的 format、minify、validate、sort 和 repair；Pro 每 Key 每小时 60 次，账号总量 120 次。Key 由浏览器生成且明文仅显示一次，服务器只保存区域 HMAC 和安全前缀。与本地工具不同，请求中的 JSON 明文会进入新加坡服务器内存；输入和输出不会写入数据库、日志、历史或同步，数据库只保存请求指纹和用量时间戳。单次输入上限 64 KiB。中国大陆区尚未开放，未来必须使用独立域名、数据库、密钥和国内支付权益。"
      : "Eligible global accounts can create up to 10 regional API keys that expire after 90 days and call JSON Formatter operations: format, minify, validate, sort, and repair. Pro allows 60 runs per key per hour and 120 per account. The browser generates each key and shows its plaintext once; the server stores only a regional HMAC and safe prefix. Unlike local tools, request JSON enters server memory in Singapore. Inputs and outputs are never written to the database, logs, history, or sync; only request fingerprints and usage timestamps persist. Input is limited to 64 KiB. Mainland China is not enabled yet and must later use a separate domain, database, keys, and domestic billing entitlement.",
    teamTitle: zh ? "团队空间与权限" : "Team spaces and access",
    teamBody: zh
      ? "Team V1 只管理同一区域内的空间、成员、Owner/Admin/Member/Viewer 角色、七天一次性邀请和最近 20 条权限事件。邀请令牌由浏览器生成并仅在页面内存显示一次，服务器只保存区域 HMAC；链接令牌放在 URL fragment，载入账号页后立即从地址栏清除，并且只有你确认后才提交。受邀的免费账号可加入，但空间读写能力取决于所有者的 Team 权益。此版本不共享工具输入、输出、文件、工作流、草稿、预设、历史或 API Key，也不支持跨区团队。"
      : "Team V1 manages only same-region spaces, members, Owner/Admin/Member/Viewer roles, seven-day one-time invites, and the latest 20 access events. Invite tokens are browser-generated and shown once in page memory while the server stores only a regional HMAC. A link carries the token in its URL fragment, removes it from the address bar when loaded, and submits it only after you confirm. Invited Free accounts can join, while space access follows the owner's Team entitlement. This version does not share tool input, output, files, workflows, drafts, presets, history, or API keys, and it does not support cross-region teams.",
    lifecycleTitle: zh
      ? "密钥重置与账号删除"
      : "Key reset and account deletion",
    lifecycleBody: zh
      ? "这两项操作都要求最近十分钟内重新验证并完整输入确认短语。重置同步密钥会永久删除该账号的云端密文与墓碑、撤销全部设备会话，并移除当前设备的同步密钥；本地工作流保留，重新登录后可以创建新密钥。删除账号会立即移除在线身份、会话、权益投影、工作流密文、Automation API Key、团队成员关系和用量指纹；该账号拥有的团队空间也会级联删除，权限事件中的已删除账号标识会匿名化。当前设备的本地工作流仍保留。区域作业会在 24 小时目标内把 HMAC 匿名标记投递到同区域独立删除账本，再幂等清理支付客户资料；作业完成前，原始账号 UUID 和支付客户 ID 仅暂存在同区域受限队列表，不含邮箱、工具内容或密文。支付机构依法保留的账务记录仍受其政策约束。匿名标记保留 35 天，任何备份恢复后都必须先重放再开放流量。国际区与中国大陆区的队列、标记、密钥和恢复作业完全隔离。"
      : "Both actions require sign-in verification within the last ten minutes and the full confirmation phrase. Resetting the sync key permanently removes the account's cloud ciphertext and tombstones, revokes every device session, and removes the sync key from the current device; local workflows remain, and a new key can be created after signing in again. Account deletion immediately removes online identity, sessions, entitlement projections, workflow ciphertext, Automation API keys, Team memberships, and usage fingerprints; Team spaces owned by the account are also deleted, while deleted account identifiers in access events are anonymized. Local workflows on the current device remain. A regional job targets 24 hours to deliver an HMAC-anonymous marker to an independent same-region deletion ledger, then idempotently remove payment customer data. Until completion, the raw account UUID and payment customer ID exist only in the restricted same-region queue table; it contains no email, tool content, or ciphertext. Billing records the provider is legally required to retain remain subject to its policy. Anonymous markers remain for 35 days and must be replayed before traffic reopens after any backup restore. Global and mainland China queues, markers, keys, and recovery jobs are fully isolated.",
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
  const copy = helpCopy(locale, null);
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
  const copy = helpCopy(locale, feedbackConfiguration.reason);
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
        configuration={feedbackConfiguration}
        appRevision={process.env.NEXT_PUBLIC_PWA_REVISION ?? "development"}
      />
    </div>
  );
}
