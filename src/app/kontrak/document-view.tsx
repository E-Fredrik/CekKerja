"use client";

import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import type { CheckedClause } from "@/lib/ai/analyze.ts";
import type { ReviewedDocument, ReviewedSegment } from "@/lib/ai/review.ts";
import type { Verdict } from "@/lib/ai/schemas.ts";
import type { NumberFinding } from "@/lib/legal/checks.ts";
import { numberLine } from "@/lib/legal/number-line.ts";
import { Notice } from "@/components/ui/Notice.tsx";
import { VerdictSign } from "@/components/ui/VerdictSign.tsx";
import { useLang } from "@/components/ui/lang.tsx";

const MARK: Record<Verdict, string> = { red: "bg-stop/25 border-stop", yellow: "bg-warn/35 border-warn-text", green: "bg-go/20 border-go" };
const WASH: Record<Verdict, string> = { red: "bg-stop-wash", yellow: "bg-warn-wash", green: "bg-go-wash" };
const MAX_PIXEL_RATIO = 1.5;

const codeOf = (index: number) => `K-${String(index + 1).padStart(2, "0")}`;
const percent = (value: number) => `${Math.min(Math.max(value, 0), 1) * 100}%`;

function usePdf(file: File) {
  const [state, setState] = useState<{ pdf: PDFDocumentProxy | null; failed: boolean }>({ pdf: null, failed: false });
  useEffect(() => {
    let active = true;
    let destroy: (() => void) | undefined;
    (async () => {
      const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
      pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
      const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
      destroy = () => void task.destroy();
      const pdf = await task.promise;
      if (active) setState({ pdf, failed: false });
    })().catch(() => {
      if (active) setState({ pdf: null, failed: true });
    });
    return () => {
      active = false;
      destroy?.();
    };
  }, [file]);
  return state;
}

function PageCanvas({ pdf, number, label }: { pdf: PDFDocumentProxy | null; number: number; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!pdf || !canvas) return;
    const observer = new IntersectionObserver(
      async ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        const page = await pdf.getPage(number);
        const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
        const viewport = page.getViewport({ scale: (canvas.clientWidth * ratio) / page.getViewport({ scale: 1 }).width });
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        await page.render({ canvas, viewport }).promise.catch(() => null);
      },
      { rootMargin: "600px" },
    );
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [pdf, number]);
  return <canvas ref={ref} role="img" aria-label={label} className="absolute inset-0 h-full w-full" />;
}

type DocumentViewProps = { file: File; document: ReviewedDocument; clauses: CheckedClause[]; numberChecks: NumberFinding[] };

export function DocumentView({ file, document: reviewed, clauses, numberChecks }: DocumentViewProps) {
  const { t } = useLang();
  const d = t.kontrak.doc;
  const { pdf, failed } = usePdf(file);
  const [active, setActive] = useState<number | null>(null);
  const unchecked = reviewed.segments.filter((s) => !s.checked).length;
  const textless = reviewed.pages.map((_, i) => i).filter((i) => !reviewed.segments.some((s) => s.page === i));
  const coverage = d.coverage
    .replace("{checked}", String(reviewed.segments.length - unchecked))
    .replace("{total}", String(reviewed.segments.length))
    .replace("{pages}", String(reviewed.pages.length - textless.length));

  function select(clause: number, target: "note" | "mark") {
    setActive(clause);
    window.document.getElementById(`${target}-${clause}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  return (
    <section className="flex flex-col gap-5" aria-labelledby="document-title">
      <div className="flex flex-col gap-2">
        <h2 id="document-title" className="text-title-1 text-ink">{d.title}</h2>
        <p className="text-body text-ink">{coverage}</p>
        <p className="text-callout text-ink-soft">{d.legendNone}</p>
      </div>
      {unchecked > 0 && <Notice variant="limit">{d.unchecked.replace("{count}", String(unchecked))}</Notice>}
      {textless.length > 0 && <Notice variant="limit">{d.textless.replace("{pages}", textless.map((i) => i + 1).join(", "))}</Notice>}
      {failed && <Notice variant="error">{d.renderFailed}</Notice>}

      {reviewed.pages.map((size, page) => {
        const segments = reviewed.segments.filter((s) => s.page === page);
        const marked = segments.filter((s): s is ReviewedSegment & { clause: number } => s.clause !== null && s.clause < clauses.length);
        const label = d.page.replace("{n}", String(page + 1));
        return (
          <div key={page} className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <figure className="flex min-w-0 flex-col gap-2">
              <figcaption className="tag">{label}</figcaption>
              <div className="relative overflow-hidden rounded-md border-[3px] border-edge bg-white shadow-(--shadow-surface)" style={{ aspectRatio: `${size.width} / ${size.height}` }}>
                <PageCanvas pdf={pdf} number={page + 1} label={label} />
                {segments.filter((s) => !s.checked).map((segment, i) =>
                  segment.boxes.map((box, j) => (
                    <span key={`${i}-${j}`} aria-hidden="true" className="absolute border-2 border-dashed border-line-strong" style={{ left: percent(box.x), top: percent(box.y), width: percent(box.width), height: percent(box.height) }} />
                  )),
                )}
                {marked.map((segment) => {
                  const clause = clauses[segment.clause];
                  return segment.boxes.map((box, j) => (
                    <button
                      key={`${segment.clause}-${j}`}
                      id={j === 0 ? `mark-${segment.clause}` : undefined}
                      type="button"
                      tabIndex={j === 0 ? 0 : -1}
                      aria-label={`${codeOf(segment.clause)} ${t.verdict[clause.verdict]} ${clause.title}`}
                      aria-pressed={active === segment.clause}
                      onClick={() => select(segment.clause, "note")}
                      className={`absolute cursor-pointer border-l-0 mix-blend-multiply ${MARK[clause.verdict]} ${active === segment.clause ? "border-2 border-solid" : "border-b-2"}`}
                      style={{ left: percent(box.x), top: percent(box.y), width: percent(box.width), height: percent(box.height) }}
                    />
                  ));
                })}
                {marked.map((segment) => (
                  <span key={segment.clause} aria-hidden="true" className="pointer-events-none absolute left-[0.5%]" style={{ top: percent(segment.boxes[0].y) }}>
                    <VerdictSign verdict={clauses[segment.clause].verdict} size={16} />
                  </span>
                ))}
              </div>
            </figure>

            <ol className="flex min-w-0 flex-col gap-3 lg:pt-9">
              {marked.length === 0 && <li className="text-callout text-ink-soft">{d.noNotes}</li>}
              {marked.map(({ clause: index }) => {
                const clause = clauses[index];
                const number = numberChecks.find((check) => check.ruleId === clause.ruleId);
                return (
                  <li key={index} id={`note-${index}`} className={`flex flex-col gap-2 rounded-md border-[3px] border-edge p-4 text-ink ${active === index ? WASH[clause.verdict] : "bg-surface"}`}>
                    <button type="button" onClick={() => select(index, "mark")} className="flex cursor-pointer items-start gap-2 text-left">
                      <VerdictSign verdict={clause.verdict} size={22} />
                      <span className="flex-1 text-headline">
                        {t.verdict[clause.verdict]} {clause.title}
                      </span>
                      <span className="text-code text-ink-soft">{codeOf(index)}</span>
                    </button>
                    {number && <p className="text-callout font-[800]">{numberLine(number, t.kontrak)}</p>}
                    <p className="text-callout">{clause.explanation}</p>
                    {clause.verdict !== "green" && (
                      <>
                        <p className="text-footnote text-ink-soft">{t.finding.legalBasis} {clause.source ?? t.kontrak.noSource}</p>
                        {clause.questionToAsk && <p className="text-callout"><span className="font-[800]">{t.finding.question}</span> {clause.questionToAsk}</p>}
                      </>
                    )}
                    {(clause.related ? [clause.related] : clause.citations).map((article) => (
                      <a key={article.label} href={article.url} target="_blank" rel="noopener noreferrer" className="text-footnote text-sign-blue underline underline-offset-4">
                        {clause.related ? t.finding.relatedArticle : t.finding.articleText}: {article.label}
                      </a>
                    ))}
                  </li>
                );
              })}
            </ol>
          </div>
        );
      })}
    </section>
  );
}
