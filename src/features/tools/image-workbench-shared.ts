"use client";

import * as React from "react";

import { downloadBlob } from "./download-shared";

export function useImageObjectUrl(value: Blob | null) {
  const [url, setUrl] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (!value) {
      setUrl(null);
      return;
    }
    const next = URL.createObjectURL(value);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [value]);
  return url;
}

export function downloadImageBlob(blob: Blob, fileName: string) {
  downloadBlob(blob, fileName);
}
