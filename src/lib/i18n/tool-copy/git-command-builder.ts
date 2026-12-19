import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";
import type { GitCommandWorkflow } from "@/lib/tools/git-workflow/types";

export interface GitCommandBuilderCopy {
  build: string;
  sample: string;
  reset: string;
  workflow: string;
  workflows: Record<GitCommandWorkflow, string>;
  branch: string;
  startPoint: string;
  remote: string;
  baseBranch: string;
  message: string;
  pathspecs: string;
  pathCount: string;
  output: string;
  copy: string;
  download: string;
  downloaded: string;
  empty: string;
  privacy: string;
  caution: string;
  limits: string;
}

export interface GitCommandBuilderErrorCopy {
  limitExceeded: string;
  invalidRemote: string;
  invalidMessage: string;
  invalidPathspec: string;
  invalidRef: string;
}

type GitCommandBuilderCopyBundle = {
  ui: GitCommandBuilderCopy;
  errors: GitCommandBuilderErrorCopy;
};

const zh: GitCommandBuilderCopyBundle = {
  ui: {
    build: "生成 Git 命令",
    sample: "载入示例",
    reset: "重置",
    workflow: "工作流",
    workflows: {
      "create-branch": "新建分支",
      "stage-and-commit": "暂存并提交",
      "update-from-remote": "从远端基线更新",
      "publish-branch": "发布分支",
    },
    branch: "分支名",
    startPoint: "起点（可选）",
    remote: "远端别名",
    baseBranch: "基线分支",
    message: "Conventional Commit 消息",
    pathspecs: "路径（每行一项）",
    pathCount: "路径",
    output: "POSIX Shell 命令",
    copy: "复制命令",
    download: "下载脚本",
    downloaded: "已开始下载",
    empty: "选择工作流并填写必填字段后生成命令。",
    privacy:
      "只在当前浏览器生成文本；不读取仓库或 .git，不调用 Git，也不连接远端。历史仅在你启用后保存；安全预设不含分支、远端、路径或消息文本。",
    caution:
      "工具没有执行这些命令。请在真实仓库中逐行核对后再运行；结果不会包含 reset、clean、强制推送、凭据或内嵌远端 URL。",
    limits:
      "输入最多 64 KiB、1,000 行、每行 512 字节和 100 个路径；固定下载名为 git-commands.sh。",
  },
  errors: {
    limitExceeded:
      "输入超过 64 KiB、1,000 行、每行 512 字节或 100 个路径的限制。",
    invalidRemote: "请输入远端别名，不能使用 URL。",
    invalidMessage: "提交消息必须是有效的 Conventional Commit。",
    invalidPathspec: "路径必须位于仓库内，不能为空或包含父级跳转。",
    invalidRef: "Git ref 格式无效；请检查分支名、起点或基线分支。",
  },
};

const en: GitCommandBuilderCopyBundle = {
  ui: {
    build: "Build Git commands",
    sample: "Load sample",
    reset: "Reset",
    workflow: "Workflow",
    workflows: {
      "create-branch": "Create branch",
      "stage-and-commit": "Stage and commit",
      "update-from-remote": "Update from remote baseline",
      "publish-branch": "Publish branch",
    },
    branch: "Branch name",
    startPoint: "Start point (optional)",
    remote: "Remote alias",
    baseBranch: "Base branch",
    message: "Conventional Commit message",
    pathspecs: "Pathspecs (one per line)",
    pathCount: "paths",
    output: "POSIX shell commands",
    copy: "Copy commands",
    download: "Download script",
    downloaded: "Download started",
    empty:
      "Choose a workflow and complete its required fields to build commands.",
    privacy:
      "This browser only generates text. It does not read a repository or .git, invoke Git, or contact a remote. History is saved only if enabled; safe presets exclude branch, remote, path, and message text.",
    caution:
      "These commands have not been run. Review every line before using it in a real repository. Output never includes reset, clean, force pushes, credentials, or inline remote URLs.",
    limits:
      "Inputs are limited to 64 KiB, 1,000 lines, 512 bytes per line, and 100 paths. The fixed download name is git-commands.sh.",
  },
  errors: {
    limitExceeded:
      "Input exceeds the 64 KiB, 1,000 lines, 512 bytes per line, or 100 paths limit.",
    invalidRemote: "Enter a remote alias; URLs are not allowed.",
    invalidMessage: "The commit message must be a valid Conventional Commit.",
    invalidPathspec:
      "Pathspecs must stay inside the repository, be non-empty, and not contain parent traversal.",
    invalidRef:
      "Invalid Git ref format; check the branch name, start point, or base branch.",
  },
};

export const gitCommandBuilderCopyBundle: LocalizedCopy<GitCommandBuilderCopyBundle> =
  {
    zh,
    en,
  };

export function gitCommandBuilderCopyFor(
  locale: Locale,
): GitCommandBuilderCopy {
  return localizedCopy(locale, gitCommandBuilderCopyBundle).ui;
}

export function gitCommandBuilderErrorCopyFor(
  locale: Locale,
): GitCommandBuilderErrorCopy {
  return localizedCopy(locale, gitCommandBuilderCopyBundle).errors;
}
