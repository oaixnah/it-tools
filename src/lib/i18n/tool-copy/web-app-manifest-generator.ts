import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface WebAppManifestGeneratorCopy {
  generate: string;
  sample: string;
  reset: string;
  input: string;
  output: string;
  name: string;
  shortName: string;
  description: string;
  id: string;
  startUrl: string;
  scope: string;
  display: string;
  orientation: string;
  direction: string;
  language: string;
  themeColor: string;
  backgroundColor: string;
  icons: string;
  iconNote: string;
  privacy: string;
  empty: string;
  link: string;
  iconCount: string;
  copy: string;
  download: string;
  downloaded: string;
  invalid: string;
  options: {
    standalone: string;
    "minimal-ui": string;
    fullscreen: string;
    browser: string;
    any: string;
    portrait: string;
    landscape: string;
    auto: string;
    ltr: string;
    rtl: string;
  };
}

export interface WebAppManifestGeneratorErrorCopy {
  fields: Readonly<Record<string, string>>;
  fallback: string;
  message: string;
}

export interface WebAppManifestGeneratorSampleCopy {
  name: string;
  shortName: string;
  description: string;
  language: string;
}

type WebAppManifestGeneratorCopyBundle = {
  ui: WebAppManifestGeneratorCopy;
  errors: WebAppManifestGeneratorErrorCopy;
  samples: WebAppManifestGeneratorSampleCopy;
};

const zh: WebAppManifestGeneratorCopyBundle = {
  ui: {
    generate: "生成 Manifest",
    sample: "载入示例",
    reset: "重置",
    input: "应用信息",
    output: "生成的 Manifest",
    name: "应用名称",
    shortName: "短名称",
    description: "描述（可选）",
    id: "应用 ID 路径",
    startUrl: "启动 URL",
    scope: "作用域",
    display: "显示模式",
    orientation: "屏幕方向",
    direction: "文字方向",
    language: "语言标签（可选）",
    themeColor: "主题颜色",
    backgroundColor: "背景颜色",
    icons: "包含标准图标声明",
    iconNote:
      "固定引用 /icons/icon-192.png、icon-512.png 和 icon-maskable-512.png；本工具不生成图片。",
    privacy: "全部处理在当前浏览器中完成；不访问填写的路径，也不发出网络请求。",
    empty: "填写应用信息并生成后，将在这里显示确定性的 JSON。",
    link: "HTML 引用",
    iconCount: "图标声明",
    copy: "复制 JSON",
    download: "下载 Manifest",
    downloaded: "已开始下载",
    invalid: "请检查标出的 Manifest 字段。",
    options: {
      standalone: "独立应用",
      "minimal-ui": "最小浏览器控件",
      fullscreen: "全屏",
      browser: "浏览器",
      any: "任意",
      portrait: "纵向",
      landscape: "横向",
      auto: "自动",
      ltr: "从左到右",
      rtl: "从右到左",
    },
  },
  errors: {
    fields: {
      name: "应用名称",
      shortName: "短名称",
      description: "描述",
      id: "应用 ID 路径",
      startUrl: "启动 URL",
      scope: "作用域",
      display: "显示模式",
      orientation: "屏幕方向",
      direction: "文字方向",
      language: "语言标签",
      themeColor: "主题颜色",
      backgroundColor: "背景颜色",
    },
    fallback: "Manifest",
    message: "{field}无效：请使用受支持的值或根相对同源路径。",
  },
  samples: {
    name: "本地开发工具",
    shortName: "开发工具",
    description: "隐私优先、离线可用的浏览器工具集。",
    language: "zh-CN",
  },
};

const en: WebAppManifestGeneratorCopyBundle = {
  ui: {
    generate: "Generate manifest",
    sample: "Load sample",
    reset: "Reset",
    input: "Application details",
    output: "Generated manifest",
    name: "Application name",
    shortName: "Short name",
    description: "Description (optional)",
    id: "Application ID path",
    startUrl: "Start URL",
    scope: "Scope",
    display: "Display mode",
    orientation: "Orientation",
    direction: "Text direction",
    language: "Language tag (optional)",
    themeColor: "Theme color",
    backgroundColor: "Background color",
    icons: "Include standard icon declarations",
    iconNote:
      "References /icons/icon-192.png, icon-512.png, and icon-maskable-512.png; this tool does not create the images.",
    privacy:
      "Everything runs in this browser. Entered paths are never visited and no network request is made.",
    empty:
      "Enter application details and generate to see deterministic JSON here.",
    link: "HTML link",
    iconCount: "Icon declarations",
    copy: "Copy JSON",
    download: "Download manifest",
    downloaded: "Download started",
    invalid: "Check the highlighted manifest field.",
    options: {
      standalone: "Standalone",
      "minimal-ui": "Minimal UI",
      fullscreen: "Fullscreen",
      browser: "Browser",
      any: "Any",
      portrait: "Portrait",
      landscape: "Landscape",
      auto: "Auto",
      ltr: "Left to right",
      rtl: "Right to left",
    },
  },
  errors: {
    fields: {
      name: "Application name",
      shortName: "Short name",
      description: "Description",
      id: "Application ID path",
      startUrl: "Start URL",
      scope: "Scope",
      display: "Display mode",
      orientation: "Orientation",
      direction: "Text direction",
      language: "Language tag",
      themeColor: "Theme color",
      backgroundColor: "Background color",
    },
    fallback: "Manifest",
    message:
      "{field} is invalid: use a supported value or a root-relative same-origin path.",
  },
  samples: {
    name: "Local Developer Tools",
    shortName: "Dev Tools",
    description: "Privacy-first browser tools that work offline.",
    language: "en",
  },
};

export const webAppManifestGeneratorCopyBundle: LocalizedCopy<WebAppManifestGeneratorCopyBundle> =
  {
    zh,
    en,
  };

export function webAppManifestGeneratorCopyFor(
  locale: Locale,
): WebAppManifestGeneratorCopy {
  return localizedCopy(locale, webAppManifestGeneratorCopyBundle).ui;
}

export function webAppManifestGeneratorErrorCopyFor(
  locale: Locale,
): WebAppManifestGeneratorErrorCopy {
  return localizedCopy(locale, webAppManifestGeneratorCopyBundle).errors;
}

export function webAppManifestGeneratorSampleCopyFor(
  locale: Locale,
): WebAppManifestGeneratorSampleCopy {
  return localizedCopy(locale, webAppManifestGeneratorCopyBundle).samples;
}
