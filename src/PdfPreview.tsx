import { useEffect, useRef, useState } from "react";
import {
  getDocument,
  GlobalWorkerOptions,
  type PDFDocumentProxy,
  type RenderTask,
} from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = workerUrl;

export function PdfPreview({ url }: { url: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [document, setDocument] = useState<PDFDocumentProxy>();
  const [pageNumber, setPageNumber] = useState(1);
  const [renderedPage, setRenderedPage] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const task = getDocument({ url });
    let active = true;
    task.promise.then(
      (pdf) => {
        if (active) setDocument(pdf);
      },
      () => {
        if (active) setFailed(true);
      },
    );
    return () => {
      active = false;
      void task.destroy().catch(() => {});
    };
  }, [url]);

  useEffect(() => {
    const target = canvas.current;
    if (!document || !target) return;
    let active = true;
    let rendering: RenderTask | undefined;
    async function renderPage(
      pdf: PDFDocumentProxy,
      surface: HTMLCanvasElement,
    ) {
      try {
        const page = await pdf.getPage(pageNumber);
        if (!active) return;
        const size = page.getViewport({ scale: 1 });
        const scale = Math.min(2, 1800 / Math.max(size.width, size.height));
        const viewport = page.getViewport({ scale });
        surface.width = Math.ceil(viewport.width);
        surface.height = Math.ceil(viewport.height);
        rendering = page.render({ canvas: surface, viewport });
        await rendering.promise;
        if (active) setRenderedPage(pageNumber);
      } catch {
        if (active) setFailed(true);
      }
    }
    void renderPage(document, target);
    return () => {
      active = false;
      rendering?.cancel();
    };
  }, [document, pageNumber]);

  if (failed) return <p>Unable to preview this PDF. Download it to open it.</p>;

  return (
    <div className="pdf-preview">
      {document && document.numPages > 1 && (
        <div className="pdf-controls">
          <button
            type="button"
            disabled={pageNumber === 1 || renderedPage !== pageNumber}
            onClick={() => setPageNumber(pageNumber - 1)}
          >
            Previous page
          </button>
          <span>
            Page {pageNumber} of {document.numPages}
          </span>
          <button
            type="button"
            disabled={
              pageNumber === document.numPages || renderedPage !== pageNumber
            }
            onClick={() => setPageNumber(pageNumber + 1)}
          >
            Next page
          </button>
        </div>
      )}
      {renderedPage !== pageNumber && <p role="status">Loading PDF preview…</p>}
      <div className="pdf-page" hidden={renderedPage !== pageNumber}>
        <canvas ref={canvas} role="img" aria-label={`PDF page ${pageNumber}`} />
      </div>
    </div>
  );
}
