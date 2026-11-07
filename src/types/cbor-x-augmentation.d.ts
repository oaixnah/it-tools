import "cbor-x";

declare module "cbor-x" {
  export function setSizeLimits(options: {
    maxArraySize: number;
    maxMapSize: number;
    maxObjectSize: number;
  }): void;
}
