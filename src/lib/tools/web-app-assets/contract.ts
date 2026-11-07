export const pwaIconPackageFiles = [
  "icon-192.png",
  "icon-512.png",
  "icon-maskable-512.png",
] as const;

export const webAppManifestStandardIcons = [
  {
    src: `/icons/${pwaIconPackageFiles[0]}`,
    sizes: "192x192",
    type: "image/png",
    purpose: "any",
  },
  {
    src: `/icons/${pwaIconPackageFiles[1]}`,
    sizes: "512x512",
    type: "image/png",
    purpose: "any",
  },
  {
    src: `/icons/${pwaIconPackageFiles[2]}`,
    sizes: "512x512",
    type: "image/png",
    purpose: "maskable",
  },
] as const;
