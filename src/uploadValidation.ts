const allowedTypes: Record<string, readonly string[]> = {
  pdf: ["application/pdf"],
  jpg: ["image/jpeg", "image/pjpeg"],
  jpeg: ["image/jpeg", "image/pjpeg"],
  png: ["image/png"],
  gif: ["image/gif"],
  webp: ["image/webp"],
  txt: ["text/plain"],
  md: ["text/markdown", "text/plain"],
  csv: ["text/csv", "text/plain", "application/vnd.ms-excel"],
};

export const uploadAccept = Object.keys(allowedTypes)
  .map((extension) => `.${extension}`)
  .join(",");
export const uploadTypeLabel =
  "PDF, JPG, PNG, GIF, WebP, TXT, Markdown, or CSV";
export const maxUploadMiB = 25;
const maxUploadBytes = maxUploadMiB * 1024 * 1024;

export function validateUpload(file: File): string | undefined {
  const extension = /\.([a-z0-9]+)$/i.exec(file.name)?.[1].toLowerCase();
  const mimeType = file.type.toLowerCase();
  const knownMime = mimeType !== "" && mimeType !== "application/octet-stream";
  if (
    !extension ||
    !Object.hasOwn(allowedTypes, extension) ||
    (knownMime && !allowedTypes[extension].includes(mimeType))
  ) {
    return `Unsupported file type. Choose a file in one of these formats: ${uploadTypeLabel}.`;
  }
  if (file.size === 0) return "This file is empty. Choose a non-empty file.";
  if (file.size > maxUploadBytes) {
    return `This file is too large. Choose a file that is ${maxUploadMiB} MiB or smaller.`;
  }
}
