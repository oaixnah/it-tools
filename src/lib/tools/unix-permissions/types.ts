export interface UnixPermissionClass {
  read: boolean;
  write: boolean;
  execute: boolean;
}

export interface UnixPermissionBits {
  owner: UnixPermissionClass;
  group: UnixPermissionClass;
  other: UnixPermissionClass;
  setuid: boolean;
  setgid: boolean;
  sticky: boolean;
}

export interface UnixPermissionConvertRequest {
  mode: "convert";
  input: string;
}

export interface UnixPermissionApplyRequest {
  mode: "apply";
  base: string;
  expression: string;
}

export type UnixPermissionsRequest =
  UnixPermissionConvertRequest | UnixPermissionApplyRequest;

export interface UnixPermissionResultBase {
  octal: string;
  symbolic: string;
  chmod: string;
  permissions: UnixPermissionBits;
}

export interface UnixPermissionConvertResult extends UnixPermissionResultBase {
  mode: "convert";
}

export interface UnixPermissionApplyResult extends UnixPermissionResultBase {
  mode: "apply";
}

export type UnixPermissionsResult =
  UnixPermissionConvertResult | UnixPermissionApplyResult;
