"use client";

import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import type { CheckedClause } from "@/lib/ai/analyze.ts";
import type { ReviewedDocument } from "@/lib/ai/review.ts";
import type { Verdict } from "@/lib/ai/schemas.ts";
import type { NumberFinding } from "@/lib/legal/checks.ts";
import { numberLine } from "@/lib/legal/number-line.ts";
import { Notice } from "@/components/ui/Notice.tsx";
import { VerdictSign } from "@/components/ui/VerdictSign.tsx";
import { useLang } from "@/components/ui/lang.tsx";
import { plural } from "@/lib/i18n.ts";
import type { Box } from "@/lib/review/segments.ts";

const MARK: Record<Verdict, string> = { red: "bg-stop/25 border-stop", yellow: "bg-warn/35 border-warn-text", green: "bg-go/20 border-go" };
const WASH: Record<Verdict, string> = { red: "bg-stop-wash", yellow: "bg-warn-wash", green: "bg-go-wash" };
const MAX_PIXEL_RATIO = 1.5;
const OPEN_GREENS = 2;

const codeOf = (index: number) => `K-${String(index + 1).padStart(2, "0")}`;
const percent = (value: number) => `${Math.min(Math.max(value, 0), 1) * 100}%`;
const place = (box: Box) => ({ left: percent(box.x), top: percent(box.y), width: percent(box.width), height: percent(box.height) });
const VERDICT_ORDER: Record<Verdict, number> = { red: 0, yellow: 1, green: 2 };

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
  const readPages = reviewed.pages.length - textless.length;
  const coverage = plural(d.coverage, readPages)
    .replace("{checked}", String(reviewed.segments.length - unchecked))
    .replace("{total}", String(reviewed.segments.length))
    .replace("{pages}", String(readPages));
  const codes: string[] = [];
  clauses
    .map((_, i) => i)
    .sort((a, b) => VERDICT_ORDER[clauses[a].verdict] - VERDICT_ORDER[clauses[b].verdict] || a - b)
    .forEach((clause, rank) => (codes[clause] = codeOf(rank)));

  function select(clause: number, target: "note" | "mark") {
    setActive(clause);
    const element = window.document.getElementById(`${target}-${clause}`);
    const group = element?.closest("details");
    if (group) group.open = true;
    element?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  return (
    <section className="flex flex-col gap-5" aria-labelledby="document-title">
      <div className="flex flex-col gap-2">
        <h2 id="document-title" className="text-title-1 text-ink">{d.title}</h2>
        <p className="text-body text-ink">{coverage}</p>
        <p className="text-callout text-ink-soft">{d.legendNone}</p>
      </div>
      {unchecked > 0 && <Notice variant="limit">{plural(d.unchecked, unchecked).replace("{count}", String(unchecked))}</Notice>}
      {textless.length > 0 && <Notice variant="limit">{plural(d.textless, textless.length).replace("{pages}", textless.map((i) => i + 1).join(", "))}</Notice>}
      {failed && <Notice variant="error">{d.renderFailed}</Notice>}

      {reviewed.pages.map((size, page) => {
        const segments = reviewed.segments.filter((s) => s.page === page);
        const marked = segments.flatMap((segment) => {
          if (!segment.checked) return [];
          const index = segment.clause !== null && segment.clause < clauses.length ? segment.clause : null;
          return [{ boxes: segment.boxes, index, verdict: index === null ? ("green" as const) : clauses[index].verdict }];
        });
        const noted = [...new Set(marked.flatMap((m) => (m.index === null ? [] : [m.index])))];
        const concerns = noted.filter((i) => clauses[i].verdict !== "green").sort((a, b) => VERDICT_ORDER[clauses[a].verdict] - VERDICT_ORDER[clauses[b].verdict] || a - b);
        const fine = noted.filter((i) => clauses[i].verdict === "green").sort((a, b) => a - b);
        const scanned = segments.length > 0 && segments.every((s) => s.boxes.length === 0);
        const label = d.page.replace("{n}", String(page + 1));
        const note = (index: number) => (
          <Note key={index} index={index} code={codes[index]} clause={clauses[index]} active={active === index} numberChecks={numberChecks} quoted={scanned} onSelect={() => select(index, "mark")} />
        );
        return (
          <div key={page} className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <figure className="flex min-w-0 flex-col gap-2 self-start">
              <figcaption className="tag">{label}</figcaption>
              <div className="relative overflow-hidden rounded-md border-[3px] border-edge bg-white shadow-(--shadow-surface) [--ink:black] [--surface:white]" style={{ aspectRatio: `${size.width} / ${size.height}` }}>
                <PageCanvas pdf={pdf} number={page + 1} label={label} />
                {segments.filter((s) => !s.checked).map((segment, i) =>
                  segment.boxes.map((box, j) => (
                    <span key={`${i}-${j}`} aria-hidden="true" className="absolute border-2 border-dashed border-line-strong" style={place(box)} />
                  )),
                )}
                {marked.map(({ boxes, index, verdict }, m) =>
                  boxes.map((box, j) =>
                    index === null ? (
                      <span key={`${m}-${j}`} aria-hidden="true" className={`absolute border-b-2 mix-blend-multiply ${MARK[verdict]}`} style={place(box)} />
                    ) : (
                      <button
                        key={`${m}-${j}`}
                        id={j === 0 ? `mark-${index}` : undefined}
                        type="button"
                        tabIndex={j === 0 ? 0 : -1}
                        aria-label={`${codes[index]} ${t.verdict[verdict]} ${clauses[index].title}`}
                        aria-pressed={active === index}
                        onClick={() => select(index, "note")}
                        className={`absolute cursor-pointer border-l-0 mix-blend-multiply ${MARK[verdict]} ${active === index ? "border-2 border-solid animate-[markFlash_900ms_ease-out_2] motion-reduce:animate-none" : "border-b-2"}`}
                        style={place(box)}
                      />
                    ),
                  ),
                )}
                {marked.filter((m) => m.boxes.length > 0).map(({ boxes, verdict }, m) => (
                  <span key={m} aria-hidden="true" className="pointer-events-none absolute left-[0.5%]" style={{ top: percent(boxes[0].y) }}>
                    <VerdictSign verdict={verdict} size={16} />
                  </span>
                ))}
              </div>
            </figure>

            <div className="relative min-w-0 lg:min-h-48">
              <div tabIndex={0} role="region" aria-label={`${d.notes} ${label}`} className="flex flex-col gap-3 lg:absolute lg:inset-0 lg:overflow-y-auto lg:overscroll-contain lg:pt-9 lg:pr-2 lg:pb-2">
                {scanned && <p className="text-callout text-ink-soft">{d.scanned}</p>}
                {noted.length === 0 && <p className="text-callout text-ink-soft">{d.noNotes}</p>}
                {concerns.length > 0 && <ol className="flex flex-col gap-3">{concerns.map(note)}</ol>}
                {fine.length > 0 && (
                  <details open={fine.length <= OPEN_GREENS} className="group shrink-0 rounded-md border-[3px] border-edge bg-go-wash">
                    <summary className="flex cursor-pointer items-center gap-2 p-4 text-headline text-ink">
                      <VerdictSign verdict="green" size={22} />
                      <span className="flex-1">{plural(d.fine, fine.length).replace("{count}", String(fine.length))}</span>
                      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="shrink-0 transition-transform group-open:rotate-180">
                        <path d="M3 6l5 5 5-5" stroke="currentColor" strokeWidth="2.5" />
                      </svg>
                    </summary>
                    <ol className="flex flex-col gap-3 px-3 pb-3">{fine.map(note)}</ol>
                  </details>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </section>
  );
}

type NoteProps = { index: number; code: string; clause: CheckedClause; active: boolean; numberChecks: NumberFinding[]; quoted: boolean; onSelect: () => void };

function Note({ index, code, clause, active, numberChecks, quoted, onSelect }: NoteProps) {
  const { t } = useLang();
  const number = numberChecks.find((check) => check.ruleId === clause.ruleId);
  return (
    <li id={`note-${index}`} className={`flex flex-col gap-2 rounded-md border-[3px] border-edge p-4 text-ink ${active ? WASH[clause.verdict] : "bg-surface"}`}>
      <button type="button" onClick={onSelect} className="flex cursor-pointer items-start gap-2 text-left">
        <VerdictSign verdict={clause.verdict} size={22} />
        <span className="flex flex-1 flex-col gap-0.5">
          <span className="text-headline">{t.verdict[clause.verdict]} {clause.title}</span>
          <span className="text-footnote font-[650] text-sign-blue underline underline-offset-4">{t.kontrak.doc.locate}</span>
        </span>
        <span className="text-code text-ink-soft">{code}</span>
      </button>
      {number && <p className="text-callout font-[800]">{numberLine(number, t.kontrak)}</p>}
      {quoted && <blockquote className="rounded-md bg-surface-2 px-3 py-2 text-quote">{clause.text}</blockquote>}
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
}
