export const MAX_SEGMENT_CHARS = 1500;

export type TextItem = { str: string; x: number; y: number; width: number; height: number };
export type Box = { x: number; y: number; width: number; height: number };
export type Segment = { id: number; page: number; text: string; boxes: Box[] };

type Line = { text: string; box: Box };

const STARTS_BLOCK = /^(pasal\s+\d+|bab\s+[ivxlc\d]+|article\s+\d+|\d{1,2}(\.\d{1,2})+[.)]?\s|\d{1,2}[.)]\s|\(\d{1,2}\)|[a-z][.)]\s|[-•‣▪]\s)/i;

function union(a: Box, b: Box): Box {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return { x, y, width: Math.max(a.x + a.width, b.x + b.width) - x, height: Math.max(a.y + a.height, b.y + b.height) - y };
}

function toLines(items: TextItem[]): Line[] {
  const rows: TextItem[][] = [];
  for (const item of items.filter((i) => i.str.trim() !== "").sort((a, b) => a.y - b.y || a.x - b.x)) {
    const row = rows.at(-1);
    if (row && Math.abs(item.y - row[0].y) < Math.max(row[0].height, item.height) * 0.5) row.push(item);
    else rows.push([item]);
  }
  return rows.map((row) => {
    row.sort((a, b) => a.x - b.x);
    let text = "";
    let end = 0;
    for (const item of row) {
      const gap = text !== "" && item.x - end > item.height * 0.15 && !text.endsWith(" ") && !item.str.startsWith(" ");
      text += `${gap ? " " : ""}${item.str}`;
      end = item.x + item.width;
    }
    return { text: text.replace(/\s+/g, " ").trim(), box: row.map(({ x, y, width, height }) => ({ x, y, width, height })).reduce(union) };
  });
}

function startsNewBlock(previous: Line, line: Line, length: number): boolean {
  const gap = line.box.y - (previous.box.y + previous.box.height);
  const resized = Math.abs(line.box.height - previous.box.height) > previous.box.height * 0.2;
  return gap > previous.box.height * 0.8 || gap < -previous.box.height || resized || STARTS_BLOCK.test(line.text) || length + line.text.length > MAX_SEGMENT_CHARS;
}

export function segmentPages(pages: TextItem[][]): Segment[] {
  const segments: Segment[] = [];
  pages.forEach((items, page) => {
    let previous: Line | null = null;
    for (const line of toLines(items)) {
      const current = segments.at(-1);
      if (!previous || !current || startsNewBlock(previous, line, current.text.length)) {
        segments.push({ id: segments.length + 1, page, text: line.text, boxes: [line.box] });
      } else {
        current.text = current.text.endsWith("-") ? `${current.text}${line.text}` : `${current.text} ${line.text}`;
        current.boxes.push(line.box);
      }
      previous = line;
    }
  });
  return segments;
}

const ENDS_SENTENCE = /[.;:!?)]$/;
const MIN_CARRIED_CHARS = 40;

const PAGE_NUMBER = /^[-–—\s]*((halaman|hal\.?|page)\s*)?\d{1,3}(\s*(dari|of|\/)\s*\d{1,3})?[-–—\s]*$/i;
const MAX_MARGIN_CHARS = 80;

function marginSegments(segments: Segment[]): Set<number> {
  const shape = (s: Segment) => s.text.toLowerCase().replace(/\d+/g, "#");
  const short = segments.filter((s) => s.text.length <= MAX_MARGIN_CHARS);
  const pagesOf = new Map<string, Set<number>>();
  for (const s of short) pagesOf.set(shape(s), (pagesOf.get(shape(s)) ?? new Set()).add(s.page));
  return new Set(short.filter((s) => PAGE_NUMBER.test(s.text) || (pagesOf.get(shape(s))?.size ?? 0) > 1).map((s) => s.id));
}

export function pageContinuations(segments: Segment[]): Map<number, number> {
  const headOf = new Map<number, number>();
  const margins = marginSegments(segments);
  const body = segments.filter((s) => !margins.has(s.id));
  body.forEach((segment, i) => {
    const previous = body[i - 1];
    if (!previous || segment.page !== previous.page + 1) return;
    const carried = previous.text.length >= MIN_CARRIED_CHARS && !ENDS_SENTENCE.test(previous.text);
    if (carried && /^\p{Ll}/u.test(segment.text) && !STARTS_BLOCK.test(segment.text)) headOf.set(segment.id, headOf.get(previous.id) ?? previous.id);
  });
  return headOf;
}
