declare module "msgpackr/index-no-eval" {
  import type { Options } from "msgpackr";

  interface Extension {
    Class?: Function;
    type?: number;
    pack?(value: any): Uint8Array;
    unpack?(data: Uint8Array): any;
  }

  export function addExtension(extension: Extension): void;
  export class Unpackr {
    constructor(options?: Options);
    unpack(bytes: Uint8Array): any;
  }
  export class Packr extends Unpackr {
    pack(value: any): Uint8Array;
  }
}
