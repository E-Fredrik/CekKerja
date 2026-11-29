import { segmentPages, type Segment, type TextItem } from "./segments.ts";

export const MAX_PAGES = 40;
export const MAX_SEGMENTS = 400;

export type PageSize = { width: number; height: number };
export type ExtractedPdf = { pages: PageSize[]; segments: Segment[]; tooLong: boolean };

export async function extractPdf(data: Uint8Array): Promise<ExtractedPdf> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  await import("pdfjs-dist/legacy/build/pdf.worker.mjs");
  const task = pdfjs.getDocument({ data: data.slice(), verbosity: 0, useSystemFonts: false });
  try {
    const pdf = await task.promise;
    if (pdf.numPages > MAX_PAGES) return { pages: [], segments: [], tooLong: true };
    const pages: PageSize[] = [];
    const items: TextItem[][] = [];
    for (let number = 1; number <= pdf.numPages; number++) {
      const page = await pdf.getPage(number);
      const view = page.getViewport({ scale: 1 });
      pages.push({ width: view.width, height: view.height });
      const content = await page.getTextContent();
      items.push(
        content.items.flatMap((item) => {
          if (!("str" in item)) return [];
          const [a, b, c, d, x, baseline] = pdfjs.Util.transform(view.transform, item.transform);
          const height = Math.hypot(c, d) || Math.hypot(a, b);
          return [{ str: item.str, x: x / view.width, y: (baseline - height) / view.height, width: item.width / view.width, height: (height * 1.25) / view.height }];
        }),
      );
    }
    const segments = segmentPages(items);
    return { pages, segments, tooLong: segments.length > MAX_SEGMENTS };
  } finally {
    await task.destroy();
  }
}
