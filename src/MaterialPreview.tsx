import { useEffect, useRef, useState } from "react";
import { Download, X } from "lucide-react";
import type { Material } from "./library";

const textPreviewLimit = 128 * 1024;

export function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KiB", "MiB", "GiB", "TiB"];
  let unit = 0;
  let value = bytes / 1024;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value.toLocaleString(undefined, { maximumFractionDigits: 1 })} ${units[unit]}`;
}

export function MaterialPreview({
  material,
  onClose,
  onDownload,
}: {
  material: Material;
  onClose: () => void;
  onDownload: () => void;
}) {
  const { file, title } = material;
  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
  const isImage = file.type.startsWith("image/");
  const isText =
    file.type.startsWith("text/") || /\.(txt|md|csv)$/i.test(file.name);
  const dialog = useRef<HTMLDialogElement>(null);
  const [url, setUrl] = useState("");
  const [text, setText] = useState<string>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  useEffect(() => {
    if (isPdf || isImage) {
      const source = isPdf ? file.slice(0, file.size, "application/pdf") : file;
      const objectUrl = URL.createObjectURL(source);
      setUrl(objectUrl);
      return () => URL.revokeObjectURL(objectUrl);
    }
    if (!isText) return;
    let active = true;
    file
      .slice(0, textPreviewLimit)
      .text()
      .then(
        (content) => {
          if (active) setText(content);
        },
        () => {
          if (active) setFailed(true);
        },
      );
    return () => {
      active = false;
    };
  }, [file, isPdf, isImage, isText]);

  return (
    <dialog
      ref={dialog}
      className="material-preview"
      aria-labelledby="preview-title"
      onClose={onClose}
    >
      <h2 id="preview-title">
        {title}
        <button
          type="button"
          aria-label="Close preview"
          onClick={() => dialog.current?.close()}
        >
          <X size={20} />
        </button>
      </h2>
      <p className="file-details">
        {file.name} · {formatFileSize(file.size)}
      </p>
      <div className="preview-content">
        {failed ? (
          <p>Unable to preview this file. Download it to open it.</p>
        ) : isPdf ? (
          url && (
            <object
              data={url}
              type="application/pdf"
              aria-label={`PDF preview of ${title}`}
            >
              <p>
                PDF previews are unavailable in this browser. Download the file
                to open it.
              </p>
            </object>
          )
        ) : isImage ? (
          url && <img src={url} alt={title} onError={() => setFailed(true)} />
        ) : isText ? (
          text === undefined ? (
            <p>Loading preview…</p>
          ) : (
            <>
              <pre>{text}</pre>
              {file.size > textPreviewLimit && (
                <p>
                  Showing the first 128 KiB. Download the file for the full
                  text.
                </p>
              )}
            </>
          )
        ) : (
          <p>
            Preview is unavailable for this file type. Download it to open it.
          </p>
        )}
      </div>
      <button type="button" className="primary" onClick={onDownload}>
        <Download size={17} /> Download file
      </button>
    </dialog>
  );
}
