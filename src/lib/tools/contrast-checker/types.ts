export interface ContrastCheckRequest {
  foreground: string;
  foregroundAlpha: string;
  background: string;
}

export interface ContrastLevelResult {
  aa: boolean;
  aaa: boolean;
}

export interface ContrastCheckResult {
  version: 1;
  foreground: string;
  foregroundAlpha: string;
  background: string;
  effectiveForeground: string;
  foregroundLuminance: string;
  backgroundLuminance: string;
  ratio: string;
  normalText: ContrastLevelResult;
  largeText: ContrastLevelResult;
  json: string;
}
