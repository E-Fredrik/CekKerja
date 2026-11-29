import PDFDocument from "pdfkit";
import { strings, type Lang } from "../i18n.ts";
import { buildReport, type Block, type Verdict } from "./report.ts";
import type { ResultRequest } from "../mail/result-request.ts";

const MARGIN = 50;
const INK = "#0d1030";
const SOFT = "#454a6e";
const NIGHT = "#141d55";
const VERDICT_COLOR: Record<Verdict, string> = { red: "#d21f2c", yellow: "#f6b900", green: "#12884e" };
const REGULAR = "Helvetica";
const BOLD = "Helvetica-Bold";
const ITALIC = "Helvetica-Oblique";

const REPLACEMENTS: Record<string, string> = { "≥": ">=", "≤": "<=", "→": "->", "←": "<-", "✓": "v", "−": "-" };
const PRINTABLE = /[\n\x20-\x7e\xa0-\xff‘’‚“”„†‡•…‰‹›€™–—ŒœŠšŸŽžƒˆ˜]/;

export const UNPRINTABLE_MARK = "[?]";

const drawable = (char: string) => char in REPLACEMENTS || PRINTABLE.test(char);

const cleanInput = (value: string) => value.normalize("NFC").replace(/\r\n?/g, "\n").replace(/\t/g, " ");

export function pdfSafe(value: string): string {
  return [...cleanInput(value)]
    .map((char) => REPLACEMENTS[char] ?? (PRINTABLE.test(char) ? char : "\u0000"))
    .join("")
    .replace(/\u0000+/g, UNPRINTABLE_MARK);
}

export const losesText = (value: string) => ![...cleanInput(value)].every(drawable);

function sign(doc: PDFKit.PDFDocument, verdict: Verdict, x: number, y: number) {
  doc.save();
  if (verdict === "red") {
    doc.lineWidth(2).strokeColor(VERDICT_COLOR.red).circle(x + 6, y + 6, 5).stroke();
    doc.moveTo(x + 2.5, y + 2.5).lineTo(x + 9.5, y + 9.5).stroke();
  } else if (verdict === "yellow") {
    doc.lineWidth(1).polygon([x + 6, y], [x + 12, y + 6], [x + 6, y + 12], [x, y + 6]).fillAndStroke(VERDICT_COLOR.yellow, INK);
  } else {
    doc.roundedRect(x, y + 1.5, 12, 9, 2).fill(VERDICT_COLOR.green);
  }
  doc.restore();
}

function draw(doc: PDFKit.PDFDocument, block: Block) {
  const width = doc.page.width - MARGIN * 2;
  const write = (value: string, font: string, size: number, color: string, indent = 0) =>
    doc.font(font).fontSize(size).fillColor(color).text(pdfSafe(value), MARGIN + indent, doc.y, { width: width - indent });

  if (doc.y > doc.page.height - MARGIN - 90 && (block.type === "heading" || block.type === "verdict" || block.type === "title")) doc.addPage();

  switch (block.type) {
    case "heading":
      doc.moveDown(0.8);
      write(block.text, BOLD, 14, NIGHT);
      doc.moveTo(MARGIN, doc.y + 2).lineTo(MARGIN + width, doc.y + 2).lineWidth(1.5).strokeColor(NIGHT).stroke();
      doc.moveDown(0.6);
      break;
    case "title":
      doc.moveDown(0.5);
      write(block.text, BOLD, 11.5, INK);
      break;
    case "verdict": {
      doc.moveDown(0.6);
      sign(doc, block.verdict, MARGIN, doc.y);
      write(block.text, BOLD, 11.5, INK, 20);
      break;
    }
    case "quote":
      doc.moveDown(0.2);
      write(`"${block.text}"`, ITALIC, 10, SOFT, 20);
      doc.moveDown(0.2);
      break;
    case "label":
      doc.moveDown(0.2);
      doc.font(BOLD).fontSize(10).fillColor(INK).text(pdfSafe(`${block.label} `), MARGIN, doc.y, { width, continued: block.text !== "" });
      if (block.text !== "") doc.font(REGULAR).text(pdfSafe(block.text));
      break;
    case "bullet":
      write(`•  ${block.text}`, REGULAR, 10, INK, 12);
      break;
    case "note":
      write(block.text, ITALIC, 9, SOFT);
      break;
    case "text":
      doc.moveDown(0.2);
      write(block.text, REGULAR, 10, INK);
      break;
  }
}

export function renderResultPdf(request: ResultRequest, now = new Date()): Promise<Buffer> {
  const lang: Lang = request.lang;
  const t = strings[lang];
  const report = buildReport(request);
  const doc = new PDFDocument({ size: "A4", margin: MARGIN, bufferPages: true, info: { Title: pdfSafe(report.subject), Author: t.nav.brand } });
  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  doc.rect(0, 0, doc.page.width, 96).fill(NIGHT);
  const date = new Intl.DateTimeFormat(lang === "id" ? "id-ID" : "en-GB", { dateStyle: "long", timeZone: "Asia/Jakarta" }).format(now);
  doc.font(BOLD).fontSize(11).fillColor("#ffffff").text(`${t.nav.brand}  |  ${date}`, MARGIN, 24);
  doc.fontSize(15).text(pdfSafe(report.subject), MARGIN, 44, { width: doc.page.width - MARGIN * 2, height: 40, ellipsis: true });
  doc.y = 116;

  const texts = [report.subject, ...report.blocks.flatMap((b) => ("label" in b ? [b.label, b.text] : [b.text]))];
  if (texts.some(losesText)) draw(doc, { type: "note", text: t.report.unprintable });
  for (const block of report.blocks) draw(doc, block);

  const pages = doc.bufferedPageRange();
  for (let i = pages.start; i < pages.start + pages.count; i++) {
    doc.switchToPage(i);
    doc.page.margins.bottom = 0;
    doc
      .font(REGULAR)
      .fontSize(8)
      .fillColor(SOFT)
      .text(pdfSafe(`${t.footer.disclaimer}  ${i + 1}/${pages.count}`), MARGIN, doc.page.height - 32, { width: doc.page.width - MARGIN * 2, align: "center", lineBreak: false });
  }
  doc.end();
  return done;
}
