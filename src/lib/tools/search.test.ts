import { describe, expect, it, vi } from "vitest";

import { toolRegistry } from "./registry";
import { searchTools } from "./search";

describe("searchTools", () => {
  it("returns all registered tools for an empty query", () => {
    expect(searchTools("", "zh")).toHaveLength(toolRegistry.length);
  });

  it("finds the text tools by localized concepts", () => {
    expect(searchTools("camelCase", "en")[0]?.slug).toBe("text-case-converter");
    expect(searchTools("字符频率", "zh")[0]?.slug).toBe("text-statistics");
    expect(searchTools("反转", "zh")[0]?.slug).toBe("line-processor");
    expect(searchTools("捕获组", "zh")[0]?.slug).toBe("regex-tester");
    expect(searchTools("unified diff", "en")[0]?.slug).toBe("text-diff");
    expect(searchTools("Markdown", "en")[0]?.slug).toBe("markdown-workbench");
    expect(searchTools("Lorem Ipsum", "en")[0]?.slug).toBe("text-generator");
    expect(searchTools("不可见字符", "zh")[0]?.slug).toBe("unicode-inspector");
    expect(searchTools("Base64URL", "en")[0]?.slug).toBe("base-encoder");
    expect(searchTools("Base58", "en")[0]?.slug).toBe("base-encoder");
    expect(searchTools("RFC 2047", "en")[0]?.slug).toBe("mail-encoding");
    expect(searchTools("xn--", "en")[0]?.slug).toBe("punycode-converter");
    expect(searchTools("JWT", "en")[0]?.slug).toBe("jose-inspector");
    expect(searchTools("查询字符串", "zh")[0]?.slug).toBe("url-encoder");
    expect(searchTools("HTML Entity", "en")[0]?.slug).toBe("text-escape");
    expect(searchTools("Brotli", "en")[0]?.slug).toBe("compression");
    expect(searchTools("解压缩", "zh")[0]?.slug).toBe("compression");
  });

  it("matches Chinese names and keywords", () => {
    expect(searchTools("格式化", "zh")[0]?.slug).toBe("json-formatter");
    expect(searchTools("校验", "zh")[0]?.slug).toBe("json-formatter");
  });

  it("matches English names from the Chinese interface", () => {
    expect(searchTools("formatter", "zh")[0]?.slug).toBe("json-formatter");
    expect(searchTools("JSONPath", "zh")[0]?.slug).toBe("json-formatter");
  });

  it("finds every structured data format in either locale", () => {
    expect(searchTools("YAML", "zh")[0]?.slug).toBe("yaml-formatter");
    expect(searchTools("属性", "zh")[0]?.slug).toBe("xml-formatter");
    expect(searchTools("config", "zh")[0]?.slug).toBe("toml-formatter");
    expect(searchTools("section", "zh")[0]?.slug).toBe("ini-formatter");
    expect(searchTools("Java", "zh")[0]?.slug).toBe("properties-formatter");
    expect(searchTools("CSV", "zh")[0]?.slug).toBe("csv-viewer");
    expect(searchTools("tab separated", "en")[0]?.slug).toBe("tsv-viewer");
    expect(searchTools("RFC 6902", "en")[0]?.slug).toBe("data-diff");
  });

  it("finds the certificate inspector by certificate concepts", () => {
    expect(searchTools("certificate", "en")[0]?.slug).toBe(
      "certificate-inspector",
    );
    expect(searchTools("证书", "zh")[0]?.slug).toBe("certificate-inspector");
    expect(searchTools("PKCS#10", "en")[0]?.slug).toBe("csr-inspector");
    expect(searchTools("证书签名请求", "zh")[0]?.slug).toBe("csr-inspector");
    expect(searchTools("CSR Generator", "en")[0]?.slug).toBe("csr-generator");
    expect(searchTools("CSR 生成器", "zh")[0]?.slug).toBe("csr-generator");
  });

  it("finds the .env Inspector by localized DevOps concepts", () => {
    expect(searchTools("dotenv", "en")[0]?.slug).toBe("env-inspector");
    expect(searchTools("环境变量", "zh")[0]?.slug).toBe("env-inspector");
  });

  it("finds database connections by localized credential concepts", () => {
    expect(searchTools("database connection string", "en")[0]?.slug).toBe(
      "database-connection-inspector",
    );
    expect(searchTools("数据库连接串", "zh")[0]?.slug).toBe(
      "database-connection-inspector",
    );
  });

  it("finds the SQL DDL Generator by localized schema concepts", () => {
    expect(searchTools("CREATE TABLE", "en")[0]?.slug).toBe(
      "sql-ddl-generator",
    );
    expect(searchTools("复合主键", "zh")[0]?.slug).toBe("sql-ddl-generator");
  });

  it("finds Data to SQL by localized conversion concepts", () => {
    expect(searchTools("CSV to SQL", "en")[0]?.slug).toBe("data-to-sql");
    expect(searchTools("批量插入", "zh")[0]?.slug).toBe("data-to-sql");
  });

  it("finds the PDF Merger by localized page-combination concepts", () => {
    expect(searchTools("combine PDF", "en")[0]?.slug).toBe("pdf-merger");
    expect(searchTools("拼接 PDF", "zh")[0]?.slug).toBe("pdf-merger");
  });

  it("finds the PDF Page Extractor by localized range concepts", () => {
    expect(searchTools("export PDF pages", "en")[0]?.slug).toBe(
      "pdf-page-extractor",
    );
    expect(searchTools("PDF 页范围", "zh")[0]?.slug).toBe("pdf-page-extractor");
    expect(searchTools("rotate PDF pages", "en")[0]?.slug).toBe(
      "pdf-page-organizer",
    );
    expect(searchTools("PDF 页面旋转", "zh")[0]?.slug).toBe(
      "pdf-page-organizer",
    );
    expect(searchTools("PDF metadata", "en")[0]?.slug).toBe(
      "pdf-metadata-inspector",
    );
    expect(searchTools("PDF 元数据", "zh")[0]?.slug).toBe(
      "pdf-metadata-inspector",
    );
    expect(searchTools("remove XMP", "en")[0]?.slug).toBe(
      "pdf-metadata-remover",
    );
    expect(searchTools("PDF 元数据清除", "zh")[0]?.slug).toBe(
      "pdf-metadata-remover",
    );
    expect(searchTools("PDF text watermark", "en")[0]?.slug).toBe(
      "pdf-text-watermark",
    );
    expect(searchTools("PDF 文字水印", "zh")[0]?.slug).toBe(
      "pdf-text-watermark",
    );
    expect(searchTools("credential leak", "en")[0]?.slug).toBe(
      "secret-scanner",
    );
    expect(searchTools("Secret 扫描", "zh")[0]?.slug).toBe("secret-scanner");
    expect(searchTools("payment card detection", "en")[0]?.slug).toBe(
      "personal-data-scanner",
    );
    expect(searchTools("个人数据扫描", "zh")[0]?.slug).toBe(
      "personal-data-scanner",
    );
    expect(searchTools("log redaction", "en")[0]?.slug).toBe("text-redactor");
    expect(searchTools("文本脱敏", "zh")[0]?.slug).toBe("text-redactor");
    expect(searchTools("ignore files", "en")[0]?.slug).toBe(
      "gitignore-generator",
    );
    expect(searchTools("commit message lint", "en")[0]?.slug).toBe(
      "conventional-commit-validator",
    );
    expect(searchTools("提交消息校验", "zh")[0]?.slug).toBe(
      "conventional-commit-validator",
    );
    expect(searchTools("commit message builder", "en")[0]?.slug).toBe(
      "commit-message-builder",
    );
    expect(searchTools("提交消息生成", "zh")[0]?.slug).toBe(
      "commit-message-builder",
    );
    expect(searchTools("fetch rebase", "en")[0]?.slug).toBe(
      "git-command-builder",
    );
    expect(searchTools("Git 命令生成器", "zh")[0]?.slug).toBe(
      "git-command-builder",
    );
    expect(searchTools("safe svg viewer", "en")[0]?.slug).toBe("svg-sanitizer");
    expect(searchTools("SVG 净化", "zh")[0]?.slug).toBe("svg-sanitizer");
    expect(searchTools("minify SVG", "en")[0]?.slug).toBe(
      "svg-formatter-minifier",
    );
    expect(searchTools("SVG 格式化", "zh")[0]?.slug).toBe(
      "svg-formatter-minifier",
    );
    expect(searchTools("SVG to PNG", "en")[0]?.slug).toBe("svg-converter");
    expect(searchTools("SVG Data URI", "zh")[0]?.slug).toBe("svg-converter");
    expect(searchTools("忽略文件", "zh")[0]?.slug).toBe("gitignore-generator");
    expect(searchTools("line endings", "en")[0]?.slug).toBe(
      "editorconfig-generator",
    );
    expect(searchTools("编辑器配置", "zh")[0]?.slug).toBe(
      "editorconfig-generator",
    );
    expect(searchTools("print width", "en")[0]?.slug).toBe(
      "prettier-config-generator",
    );
    expect(searchTools("lint config", "en")[0]?.slug).toBe(
      "eslint-config-generator",
    );
    expect(searchTools("静态检查", "zh")[0]?.slug).toBe(
      "eslint-config-generator",
    );
  });

  it("finds Prompt Variable Template by localized template concepts", () => {
    expect(searchTools("variable substitution", "en")[0]?.slug).toBe(
      "prompt-variable-template",
    );
    expect(searchTools("提示词模板", "zh")[0]?.slug).toBe(
      "prompt-variable-template",
    );
  });

  it("finds OpenAI definitions by localized strict Schema concepts", () => {
    expect(searchTools("function calling", "en")[0]?.slug).toBe(
      "openai-definition",
    );
    expect(searchTools("结构化输出", "zh")[0]?.slug).toBe("openai-definition");
  });

  it("finds Token Cost Estimator by localized pricing concepts", () => {
    expect(searchTools("long context pricing", "en")[0]?.slug).toBe(
      "token-cost-estimator",
    );
    expect(searchTools("Token 价格", "zh")[0]?.slug).toBe(
      "token-cost-estimator",
    );
  });

  it("finds the Dockerfile analyzer by localized container concepts", () => {
    expect(searchTools("multi-stage build", "en")[0]?.slug).toBe(
      "dockerfile-analyzer",
    );
    expect(searchTools("基础镜像", "zh")[0]?.slug).toBe("dockerfile-analyzer");
  });

  it("finds the Docker Compose analyzer by localized orchestration concepts", () => {
    expect(searchTools("compose.yaml", "en")[0]?.slug).toBe(
      "docker-compose-analyzer",
    );
    expect(searchTools("容器编排", "zh")[0]?.slug).toBe(
      "docker-compose-analyzer",
    );
  });

  it("finds the Kubernetes analyzer by localized workload concepts", () => {
    expect(searchTools("K8s", "en")[0]?.slug).toBe(
      "kubernetes-manifest-analyzer",
    );
    expect(searchTools("工作负载", "zh")[0]?.slug).toBe(
      "kubernetes-manifest-analyzer",
    );
  });

  it("finds the IP address inspector by localized address concepts", () => {
    expect(searchTools("reverse DNS", "en")[0]?.slug).toBe(
      "ip-address-inspector",
    );
    expect(searchTools("IPv6", "zh")[0]?.slug).toBe("ip-address-inspector");
  });

  it("finds the CIDR subnet calculator by localized subnet concepts", () => {
    expect(searchTools("wildcard mask", "en")[0]?.slug).toBe(
      "cidr-subnet-calculator",
    );
    expect(searchTools("子网掩码", "zh")[0]?.slug).toBe(
      "cidr-subnet-calculator",
    );
  });

  it("finds the IP range converter by localized range concepts", () => {
    expect(searchTools("minimal CIDR", "en")[0]?.slug).toBe(
      "ip-range-converter",
    );
    expect(searchTools("起止地址", "zh")[0]?.slug).toBe("ip-range-converter");
  });

  it("finds the CIDR matcher by localized membership concepts", () => {
    expect(searchTools("address membership", "en")[0]?.slug).toBe(
      "cidr-matcher",
    );
    expect(searchTools("范围重叠", "zh")[0]?.slug).toBe("cidr-matcher");
  });

  it("finds the Meta Tag Generator by localized SEO concepts", () => {
    expect(searchTools("social preview", "en")[0]?.slug).toBe(
      "meta-tag-generator",
    );
    expect(searchTools("规范 URL", "zh")[0]?.slug).toBe("meta-tag-generator");
    expect(searchTools("manifest.webmanifest", "en")[0]?.slug).toBe(
      "web-app-manifest-generator",
    );
    expect(searchTools("渐进式 Web 应用", "zh")[0]?.slug).toBe(
      "web-app-manifest-generator",
    );
    expect(searchTools("Apple Touch Icon", "en")[0]?.slug).toBe(
      "favicon-package-generator",
    );
    expect(searchTools("网站图标", "zh")[0]?.slug).toBe(
      "favicon-package-generator",
    );
    expect(searchTools("maskable icon", "en")[0]?.slug).toBe(
      "pwa-icon-package-generator",
    );
    expect(searchTools("安全区", "zh")[0]?.slug).toBe(
      "pwa-icon-package-generator",
    );
  });

  it("finds the JSON-LD Workbench by localized structured-data concepts", () => {
    expect(searchTools("structured data", "en")[0]?.slug).toBe(
      "json-ld-workbench",
    );
    expect(searchTools("面包屑", "zh")[0]?.slug).toBe("json-ld-workbench");
  });

  it("finds the robots.txt Workbench by localized crawler concepts", () => {
    expect(searchTools("crawl rules", "en")[0]?.slug).toBe(
      "robots-txt-workbench",
    );
    expect(searchTools("抓取规则", "zh")[0]?.slug).toBe("robots-txt-workbench");
  });

  it("finds the Sitemap Workbench by localized Sitemap concepts", () => {
    expect(searchTools("Sitemap index", "en")[0]?.slug).toBe(
      "sitemap-workbench",
    );
    expect(searchTools("站点地图", "zh")[0]?.slug).toBe("sitemap-workbench");
  });

  it("finds the QR Code Generator by localized QR concepts", () => {
    expect(searchTools("QR generator", "en")[0]?.slug).toBe(
      "qr-code-generator",
    );
    expect(searchTools("二维码", "zh")[0]?.slug).toBe("qr-code-generator");
  });

  it("finds the Wi-Fi QR Generator by localized network concepts", () => {
    expect(searchTools("Wi-Fi QR", "en")[0]?.slug).toBe("wifi-qr-generator");
    expect(searchTools("无线网络二维码", "zh")[0]?.slug).toBe(
      "wifi-qr-generator",
    );
  });

  it("finds the Color Converter by localized color concepts", () => {
    expect(searchTools("color converter", "en")[0]?.slug).toBe(
      "color-converter",
    );
    expect(searchTools("颜色转换", "zh")[0]?.slug).toBe("color-converter");
  });

  it("finds the Contrast Checker by localized accessibility concepts", () => {
    expect(searchTools("contrast checker", "en")[0]?.slug).toBe(
      "contrast-checker",
    );
    expect(searchTools("颜色对比度", "zh")[0]?.slug).toBe("contrast-checker");
  });

  it("finds the Color Palette Generator by localized palette concepts", () => {
    expect(searchTools("palette generator", "en")[0]?.slug).toBe(
      "color-palette-generator",
    );
    expect(searchTools("调色板生成", "zh")[0]?.slug).toBe(
      "color-palette-generator",
    );
  });

  it("finds the Image Resizer by localized resize concepts", () => {
    expect(searchTools("resize image", "en")[0]?.slug).toBe("image-resizer");
    expect(searchTools("图片缩放", "zh")[0]?.slug).toBe("image-resizer");
  });

  it("finds the Image Compressor by localized compression concepts", () => {
    expect(searchTools("compress image", "en")[0]?.slug).toBe(
      "image-compressor",
    );
    expect(searchTools("图片压缩", "zh")[0]?.slug).toBe("image-compressor");
  });

  it("finds the Image Format Converter by localized format concepts", () => {
    expect(searchTools("PNG to JPEG", "en")[0]?.slug).toBe(
      "image-format-converter",
    );
    expect(searchTools("图片格式转换", "zh")[0]?.slug).toBe(
      "image-format-converter",
    );
  });

  it("finds Image Crop & Rotate by localized editing concepts", () => {
    expect(searchTools("crop image", "en")[0]?.slug).toBe("image-crop-rotate");
    expect(searchTools("图片旋转", "zh")[0]?.slug).toBe("image-crop-rotate");
  });

  it("finds the CSS Gradient Generator by localized gradient concepts", () => {
    expect(searchTools("radial gradient", "en")[0]?.slug).toBe(
      "css-gradient-generator",
    );
    expect(searchTools("线性渐变", "zh")[0]?.slug).toBe(
      "css-gradient-generator",
    );
  });

  it("finds the File Type Inspector by localized signature concepts", () => {
    expect(searchTools("Magic Number", "en")[0]?.slug).toBe(
      "file-type-inspector",
    );
    expect(searchTools("魔数", "zh")[0]?.slug).toBe("file-type-inspector");
  });

  it("finds the Text Encoding Inspector by localized encoding concepts", () => {
    expect(searchTools("mojibake", "en")[0]?.slug).toBe(
      "text-encoding-inspector",
    );
    expect(searchTools("乱码", "zh")[0]?.slug).toBe("text-encoding-inspector");
  });

  it("finds the Hex Viewer by localized byte concepts", () => {
    expect(searchTools("hex dump", "en")[0]?.slug).toBe("hex-viewer");
    expect(searchTools("十六进制转储", "zh")[0]?.slug).toBe("hex-viewer");
  });

  it("finds the Archive Inspector by localized archive concepts", () => {
    expect(searchTools("ZIP directory", "en")[0]?.slug).toBe(
      "archive-inspector",
    );
    expect(searchTools("压缩包浏览", "zh")[0]?.slug).toBe("archive-inspector");
  });

  it("finds the LLM Tokenizer by localized token concepts", () => {
    expect(searchTools("context window", "en")[0]?.slug).toBe("llm-tokenizer");
    expect(searchTools("Token 计数", "zh")[0]?.slug).toBe("llm-tokenizer");
  });

  it("finds Prompt Diff by localized prompt comparison concepts", () => {
    expect(searchTools("prompt compare", "en")[0]?.slug).toBe("prompt-diff");
    expect(searchTools("提示词比较", "zh")[0]?.slug).toBe("prompt-diff");
  });

  it("finds the HTTP Request Builder by localized request concepts", () => {
    expect(searchTools("request builder", "en")[0]?.slug).toBe(
      "http-request-builder",
    );
    expect(searchTools("请求构建", "zh")[0]?.slug).toBe("http-request-builder");
  });

  it("finds the cURL Request Converter by localized request concepts", () => {
    expect(searchTools("curl request converter", "en")[0]?.slug).toBe(
      "curl-request-converter",
    );
    expect(searchTools("cURL 请求转换", "zh")[0]?.slug).toBe(
      "curl-request-converter",
    );
  });

  it("returns no tools for an unrelated query", () => {
    expect(searchTools("quantum teapot", "en")).toEqual([]);
  });

  it("normalizes case without depending on the device locale", () => {
    const original = String.prototype.toLocaleLowerCase;
    const spy = vi
      .spyOn(String.prototype, "toLocaleLowerCase")
      .mockImplementation(function (this: string) {
        return original.call(this, "tr");
      });

    try {
      expect(searchTools("ini", "en")[0]?.slug).toBe("ini-formatter");
      expect(searchTools("INI", "en")[0]?.slug).toBe("ini-formatter");
    } finally {
      spy.mockRestore();
    }
  });
});
