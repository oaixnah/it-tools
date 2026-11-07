declare module "csso/dist/csso.esm" {
  export function minify(
    source: string,
    options?: { restructure?: boolean },
  ): { css: string };
}

declare module "html-minifier-terser/dist/htmlminifier.esm.bundle" {
  export interface HtmlMinifyOptions {
    collapseWhitespace?: boolean;
    conservativeCollapse?: boolean;
    removeComments?: boolean;
    removeOptionalTags?: boolean;
    removeAttributeQuotes?: boolean;
    collapseBooleanAttributes?: boolean;
    minifyCSS?: boolean;
    minifyJS?: boolean;
    processConditionalComments?: boolean;
  }
  export function minify(
    source: string,
    options?: HtmlMinifyOptions,
  ): Promise<string>;
}
