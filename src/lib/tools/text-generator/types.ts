export type TextGeneratorKind = "slug" | "lorem" | "ascii-art" | "snippet";

export type TextGeneratorRequest =
  | {
      kind: "slug";
      text: string;
      separator: "-" | "_";
      lowercase: boolean;
      asciiOnly: boolean;
      maxLength: number;
    }
  | {
      kind: "lorem";
      unit: "words" | "sentences" | "paragraphs";
      count: number;
      seed: string;
      classicStart: boolean;
    }
  | {
      kind: "ascii-art";
      text: string;
      font: "Standard" | "Small" | "Slant";
      width: number;
    }
  | {
      kind: "snippet";
      target: "vscode" | "sublime" | "jetbrains";
      name: string;
      prefix: string;
      description: string;
      scope: string;
      source: string;
    };

export interface TextGeneratorResponse {
  kind: TextGeneratorKind;
  text: string;
  fileName: string;
  mimeType: string;
  warnings: { code: string; message: string }[];
}
