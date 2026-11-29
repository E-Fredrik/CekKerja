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
