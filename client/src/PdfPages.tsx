import { useEffect, useRef, useState } from "react";
import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = workerUrl;

const pageWidth = 1200; // pixels drawn, then scaled to fit the card
const maxPages = 20;

// Decoders and fonts that PDF.js asks for by name, for scans and unusual text
const assets = import.meta.glob<string>(
  [
    "/node_modules/pdfjs-dist/cmaps/*.bcmap",
    "/node_modules/pdfjs-dist/standard_fonts/*.{pfb,ttf}",
    "/node_modules/pdfjs-dist/wasm/*.wasm",
  ],
  { query: "?url", import: "default" },
);

class AssetFactory {
  async fetch({ filename }: { filename: string }) {
    const key = Object.keys(assets).find((k) => k.endsWith(`/${filename}`));
    if (!key) throw new Error(`Missing PDF asset: ${filename}`);
    const res = await fetch(await assets[key]());
    if (!res.ok) throw new Error(`Could not load ${filename}`);
    return new Uint8Array(await res.arrayBuffer());
  }
}

export default function PdfPages({ url }: { url: string }) {
  const pages = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [hidden, setHidden] = useState(0);

  useEffect(() => {
    const box = pages.current!;
    let current = true;
    const task = getDocument({
      url,
      BinaryDataFactory: AssetFactory,
      useWorkerFetch: false,
    });

    async function draw() {
      const pdf = await task.promise;
      const count = Math.min(pdf.numPages, maxPages);
      for (let n = 1; n <= count && current; n++) {
        const page = await pdf.getPage(n);
        const { width } = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: pageWidth / width });
        const canvas = document.createElement("canvas");
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        await page.render({ canvas, viewport }).promise;
        if (!current) return;
        box.append(canvas);
        setState("ready");
      }
      if (current) setHidden(pdf.numPages - count);
    }

    draw().catch((err) => {
      if (!current) return;
      console.error("Could not show the PDF:", err);
      setState("failed");
    });
    return () => {
      current = false;
      box.replaceChildren();
      task.destroy().catch(() => {});
    };
  }, [url]);

  return (
    <>
      <div
        className="pages"
        ref={pages}
        role="img"
        aria-label="Original invoice"
      />
      {state === "loading" && (
        <p className="pages-note quiet" role="status">
          Loading invoice...
        </p>
      )}
      {state === "failed" && (
        <p className="pages-note quiet">
          We couldn't show this file here. Use Open original to see it.
        </p>
      )}
      {hidden > 0 && (
        <p className="pages-note quiet">
          {hidden} more {hidden === 1 ? "page" : "pages"} in the original.
        </p>
      )}
    </>
  );
}
