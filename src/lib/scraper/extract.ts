import { load } from "cheerio";

const REMOVED = new Set([
  "head", "script", "style", "noscript", "template", "svg", "canvas", "iframe", "object", "embed", "nav", "footer",
  "button", "select", "textarea",
]);

const BLOCKS = new Set([
  "address", "article", "aside", "blockquote", "dd", "details", "div", "dl", "dt", "fieldset", "figcaption",
  "figure", "form", "h1", "h2", "h3", "h4", "h5", "h6", "header", "hr", "li", "main", "ol", "p", "pre",
  "section", "summary", "table", "tbody", "td", "tfoot", "th", "thead", "tr", "ul",
]);

export const MAX_PAGE_TAGS = 60_000;

export function loadPage(html: string) {
  let end = html.length;
  let tags = 0;
  for (const { index } of html.matchAll(/<\/?[a-z]/gi)) {
    if (++tags <= MAX_PAGE_TAGS) continue;
    end = index;
    break;
  }
  return load(html.slice(0, end), { xml: { xmlMode: false, decodeEntities: true } });
}

type DomNode = { type: string; name?: string; data?: string; attribs?: Record<string, string>; children?: DomNode[] };

export function findAnchors($: ReturnType<typeof loadPage>, max: number) {
  const anchors = [];
  const stack = [$.root()[0] as unknown as DomNode];
  for (let node = stack.pop(); node !== undefined && anchors.length < max; node = stack.pop()) {
    if (node.name === "a" && node.attribs?.href !== undefined) anchors.push(node);
    const children = node.children ?? [];
    for (let i = children.length - 1; i >= 0; i--) stack.push(children[i]);
  }
  return anchors as unknown as ReturnType<ReturnType<typeof loadPage>>[number][];
}

const isRemoved = ({ name, attribs }: DomNode) =>
  (name !== undefined && REMOVED.has(name)) || attribs?.hidden !== undefined || attribs?.["aria-hidden"] === "true";
const LINE_BREAK = "\n";

export function cleanLines(text: string): string[] {
  const seen = new Set<string>();
  const lines: string[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.replace(/[​-‍⁠﻿]/g, "").replace(/\s+/g, " ").trim();
    if (!line || seen.has(line)) continue;
    seen.add(line);
    lines.push(line);
  }
  return lines;
}

export function htmlToText(html: string): string {
  const $ = loadPage(html);
  const parts: string[] = [];
  const stack: (DomNode | typeof LINE_BREAK)[] = [$.root()[0] as unknown as DomNode];
  for (let item = stack.pop(); item !== undefined; item = stack.pop()) {
    if (item === LINE_BREAK) {
      parts.push(LINE_BREAK);
      continue;
    }
    if (isRemoved(item)) continue;
    if (item.type === "text") {
      parts.push(item.data ?? "");
      continue;
    }
    if (item.name === "br") {
      parts.push(LINE_BREAK);
      continue;
    }
    if (item.name && BLOCKS.has(item.name)) {
      parts.push(LINE_BREAK);
      stack.push(LINE_BREAK);
    }
    const children = item.children ?? [];
    for (let i = children.length - 1; i >= 0; i--) stack.push(children[i]);
  }
  return cleanLines(parts.join("")).join("\n");
}

const QUESTION_PREFIX = /^(?:(?:q(?:uestion)?|pertanyaan|soal)\s*\d*\s*[:.)\-]\s*|\d{1,3}\s*[.):]\s*|[-*•·–—]\s*)+/i;
const MIN_QUESTION_LENGTH = 10;
const MAX_QUESTION_LENGTH = 300;
const MIN_QUESTION_WORDS = 3;

export function extractQuestions(text: string): string[] {
  const seen = new Set<string>();
  const questions: string[] = [];
  for (const line of cleanLines(text)) {
    for (const sentence of line.split(/(?<=[.!?？])\s+/)) {
      const question = sentence.replace(QUESTION_PREFIX, "").trim().replace(/？$/, "?");
      if (!question.endsWith("?")) continue;
      if (question.length < MIN_QUESTION_LENGTH || question.length > MAX_QUESTION_LENGTH) continue;
      if (question.split(" ").length < MIN_QUESTION_WORDS) continue;
      const key = question.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      questions.push(question);
    }
  }
  return questions;
}
