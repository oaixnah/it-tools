export async function decodeSanitizedSvgBitmap(svg: string) {
  const url = URL.createObjectURL(
    new Blob([svg], { type: "image/svg+xml;charset=utf-8" }),
  );
  try {
    const image = new Image();
    image.decoding = "async";
    image.src = url;
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("Sanitized SVG decode failed."));
    });
    return await createImageBitmap(image);
  } finally {
    URL.revokeObjectURL(url);
  }
}
