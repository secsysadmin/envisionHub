"use client";

import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from "lucide-react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Button } from "@/components/button";
import { Notice } from "@/components/notice";
import styles from "./pdf-viewer.module.css";

const ZOOM_LEVELS = [1, 1.25, 1.5, 2, 2.5];
const BASE_PAGE_WIDTH = 760;
const MAX_CANVAS_SCALE = 5;

type PdfViewerProps = {
  fileUrl: string;
  label: string;
  shouldShowFormValues?: boolean;
  renderOverlay?: (pageIndex: number) => ReactNode;
};

async function openPdf(fileUrl: string) {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
    import.meta.url,
  ).toString();
  return pdfjs.getDocument({ url: fileUrl, withCredentials: true });
}

export function PdfViewer({
  fileUrl,
  label,
  shouldShowFormValues = false,
  renderOverlay,
}: PdfViewerProps) {
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [pageIndex, setPageIndex] = useState(0);
  const [zoomIndex, setZoomIndex] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let isActive = true;
    let closeDocument: (() => Promise<void>) | undefined;
    openPdf(fileUrl)
      .then((task) => {
        closeDocument = () => task.destroy();
        if (!isActive) void task.destroy();
        return task.promise;
      })
      .then((document) => {
        if (isActive) setPdf(document);
      })
      .catch(() => {
        if (isActive) setHasFailed(true);
      });
    return () => {
      isActive = false;
      void closeDocument?.();
    };
  }, [fileUrl, attempt]);

  function goToPage(nextIndex: number) {
    setPageIndex(nextIndex);
    scrollRef.current?.scrollTo({ top: 0 });
  }

  function retry() {
    setHasFailed(false);
    setPdf(null);
    setAttempt((count) => count + 1);
  }

  if (hasFailed) {
    return (
      <div className={styles.message}>
        <Notice tone="error" title="This document didn’t load" isLive>
          <p>Check your connection and try again. Your answers haven’t been lost.</p>
        </Notice>
        <Button variant="secondary" onClick={retry}>Try again</Button>
      </div>
    );
  }

  const pageCount = pdf?.numPages ?? 0;
  return (
    <div className={styles.viewer}>
      <div className={styles.toolbar} role="group" aria-label="Document controls">
        <div>
          <button type="button" aria-label="Previous page" disabled={pageIndex === 0} onClick={() => goToPage(pageIndex - 1)}>
            <ChevronLeft aria-hidden size={20} />
          </button>
          <p className="numeric" aria-live="polite">
            {pdf ? `Page ${pageIndex + 1} of ${pageCount}` : "Loading document…"}
          </p>
          <button type="button" aria-label="Next page" disabled={pageIndex >= pageCount - 1} onClick={() => goToPage(pageIndex + 1)}>
            <ChevronRight aria-hidden size={20} />
          </button>
        </div>
        <div>
          <button type="button" aria-label="Zoom out" disabled={zoomIndex === 0} onClick={() => setZoomIndex(zoomIndex - 1)}>
            <ZoomOut aria-hidden size={20} />
          </button>
          <p className="numeric">{Math.round(ZOOM_LEVELS[zoomIndex] * 100)}%</p>
          <button type="button" aria-label="Zoom in" disabled={zoomIndex === ZOOM_LEVELS.length - 1} onClick={() => setZoomIndex(zoomIndex + 1)}>
            <ZoomIn aria-hidden size={20} />
          </button>
        </div>
      </div>
      <div ref={scrollRef} className={styles.scroll} tabIndex={0} role="region" aria-label={label}>
        {pdf ? (
          <PdfPage
            key={pageIndex}
            pdf={pdf}
            pageIndex={pageIndex}
            zoom={ZOOM_LEVELS[zoomIndex]}
            shouldShowFormValues={shouldShowFormValues}
          >
            {renderOverlay?.(pageIndex)}
          </PdfPage>
        ) : null}
      </div>
    </div>
  );
}

type PdfPageProps = {
  pdf: PDFDocumentProxy;
  pageIndex: number;
  zoom: number;
  shouldShowFormValues: boolean;
  children?: ReactNode;
};

function PdfPage({ pdf, pageIndex, zoom, shouldShowFormValues, children }: PdfPageProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [text, setText] = useState("");
  const [hasFailed, setHasFailed] = useState(false);

  useEffect(() => {
    let isActive = true;
    let stopRendering: (() => void) | undefined;

    async function renderPage() {
      const page = await pdf.getPage(pageIndex + 1);
      const canvas = canvasRef.current;
      if (!isActive || !canvas) return;
      const { AnnotationMode } = await import("pdfjs-dist/legacy/build/pdf.mjs");
      if (!isActive) return;
      const unscaledWidth = page.getViewport({ scale: 1 }).width;
      const targetScale = (BASE_PAGE_WIDTH * zoom * window.devicePixelRatio) / unscaledWidth;
      const viewport = page.getViewport({ scale: Math.min(targetScale, MAX_CANVAS_SCALE) });
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const task = page.render({
        canvas,
        viewport,
        annotationMode: shouldShowFormValues ? AnnotationMode.ENABLE : AnnotationMode.DISABLE,
      });
      stopRendering = () => task.cancel();
      await task.promise;
      const content = await page.getTextContent();
      const pageText = content.items
        .map((item) => ("str" in item ? `${item.str}${item.hasEOL ? "\n" : ""}` : ""))
        .join("");
      if (isActive) setText(pageText);
    }

    renderPage().catch(() => {
      if (isActive) setHasFailed(true);
    });
    return () => {
      isActive = false;
      stopRendering?.();
    };
  }, [pdf, pageIndex, zoom, shouldShowFormValues]);

  if (hasFailed) {
    return <Notice tone="error" isLive>This page couldn’t be displayed. Close the document and open it again.</Notice>;
  }
  return (
    <div className={styles.page} data-zoom={ZOOM_LEVELS.indexOf(zoom)}>
      <canvas ref={canvasRef} aria-hidden />
      <div className={styles.pageText}>{text}</div>
      {children}
    </div>
  );
}
