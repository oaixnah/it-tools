import type { Locale } from "../config";

export interface WorkflowRunDictionary {
  region: string;
  step: string;
  remaining: string;
  next: string;
  paused: string;
  returnTo: string;
  sendTo: string;
  finish: string;
  finished: string;
  cancel: string;
  generate: string;
}

export interface WorkflowsDictionary {
  workflows: {
    run: WorkflowRunDictionary;
  };
}

const zh: WorkflowsDictionary = {
  workflows: {
    run: {
      region: "工作流进度",
      step: "第 {current}/{total} 步",
      remaining: "剩余 {count} 步",
      next: "下一步",
      paused: "当前不在预期工具",
      returnTo: "返回 {name}",
      sendTo: "发送到 {name}",
      finish: "完成工作流",
      finished: "工作流已完成",
      cancel: "结束工作流",
      generate: "请先在当前工具生成文本结果。",
    },
  },
};

const en: WorkflowsDictionary = {
  workflows: {
    run: {
      region: "Workflow progress",
      step: "Step {current} of {total}",
      remaining: "{count} steps remaining",
      next: "Next",
      paused: "Workflow paused on another tool",
      returnTo: "Return to {name}",
      sendTo: "Send to {name}",
      finish: "Finish workflow",
      finished: "Workflow finished",
      cancel: "End workflow",
      generate: "Generate a text result in the current tool first.",
    },
  },
};

export const workflowsDictionaries: Record<Locale, WorkflowsDictionary> = {
  zh,
  en,
};
