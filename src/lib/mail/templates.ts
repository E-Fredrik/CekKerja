import type { Dict, Lang } from "../i18n.ts";
import { strings } from "../i18n.ts";
import type { QuickSummary } from "../summary/summarize.ts";

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const NIGHT = "#141d55";
const INK = "#0d1030";
const SOFT = "#454a6e";
const GROUND = "#e8ebf6";
const SURFACE = "#ffffff";
const INSET = "#dde2f3";
const SPOT = "#74e4f2";
const ON_NIGHT = "#c2cbf5";

const TITLE_FONT = "'Dela Gothic One','Arial Black','Segoe UI Black',Arial,sans-serif";
const BODY_FONT = "Overpass,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

export type Tally = { red: number; yellow: number; green: number };

const VERDICTS = ["red", "yellow", "green"] as const;

const SIGN: Record<keyof Tally, { wash: string; label: string; mark: string }> = {
  red: { wash: "#fbe1e3", label: "#b11a26", mark: "width:12px;height:12px;border:4px solid #d21f2c;border-radius:50%;" },
  yellow: { wash: "#fdf0c4", label: "#7a5500", mark: `width:14px;height:14px;background-color:#f6b900;border:3px solid ${INK};transform:rotate(45deg);` },
  green: { wash: "#dcf1e5", label: "#0e6c3e", mark: "width:24px;height:16px;background-color:#12884e;border-radius:4px;" },
};

const magnifier = `<table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:separate;"><tr><td width="32" height="32" bgcolor="#1c1f26" style="width:32px;height:32px;border:4px solid ${SPOT};border-radius:50%;font-size:9px;line-height:9px;text-align:center;"><span style="color:#d21f2c;">&#9679;</span><br><span style="color:#f6b900;">&#9679;</span><br><span style="color:#12884e;">&#9679;</span></td></tr></table>`;

function baseLayout(title: string, preview: string, bodyContent: string, lang: Lang): string {
  const t = strings[lang];
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light">
  <meta name="supported-color-schemes" content="light">
  <title>${escapeHtml(title)}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Dela+Gothic+One&family=Overpass:wght@400;800&display=swap');
    @media only screen and (max-width: 520px) {
      .ck-page { padding: 12px 8px !important; }
      .ck-pad { padding-left: 18px !important; padding-right: 18px !important; }
      .ck-title { font-size: 21px !important; }
      .ck-code { font-size: 28px !important; letter-spacing: 0.18em !important; }
      .ck-count { padding-left: 2px !important; padding-right: 2px !important; }
      .ck-count table td { padding: 10px 2px !important; }
      .ck-number { font-size: 21px !important; }
      .ck-label { font-size: 12px !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:${GROUND};font-family:${BODY_FONT};color:${INK};line-height:1.5;-webkit-text-size-adjust:100%;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preview)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${GROUND}">
    <tr>
      <td align="center" class="ck-page" style="padding:32px 16px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;border-collapse:separate;border:3px solid ${INK};border-radius:8px;overflow:hidden;box-shadow:6px 6px 0 ${INK};background-color:${SURFACE};">
          <tr>
            <td class="ck-pad" bgcolor="${NIGHT}" style="padding:22px 32px;border-bottom:3px solid ${INK};">
              <table role="presentation" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="padding-right:12px;vertical-align:middle;">${magnifier}</td>
                  <td style="vertical-align:middle;font-family:${TITLE_FONT};font-size:22px;color:#ffffff;">${escapeHtml(t.nav.brand)}</td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td class="ck-pad" bgcolor="${SURFACE}" style="padding:30px 32px;">
              ${bodyContent}
            </td>
          </tr>
          <tr>
            <td class="ck-pad" bgcolor="${NIGHT}" style="padding:20px 32px;border-top:3px solid ${INK};">
              <p style="margin:0 0 8px 0;font-size:14px;color:#ffffff;">${escapeHtml(t.footer.disclaimer)}</p>
              <p style="margin:0;font-size:12.5px;color:${ON_NIGHT};">${escapeHtml(t.report.automatic)}</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

const tag = (text: string) =>
  `<span style="display:inline-block;padding:4px 12px;background-color:${SPOT};border:2px solid ${INK};font-size:13.5px;font-weight:800;color:${INK};">${escapeHtml(text)}</span>`;

const heading = (text: string) =>
  `<h1 class="ck-title" style="margin:14px 0 18px 0;font-family:${TITLE_FONT};font-size:25px;font-weight:400;line-height:1.3;color:${INK};word-break:break-word;">${escapeHtml(text)}</h1>`;

const bubble = (content: string) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;"><tr><td style="padding:16px 20px;border:3px solid ${INK};border-radius:20px;background-color:${INSET};font-size:16px;color:${INK};">${content}</td></tr></table>`;

function tallyRow(tally: Tally, lang: Lang): string {
  const t = strings[lang];
  const cells = VERDICTS.map((verdict) => {
    const sign = SIGN[verdict];
    return `<td class="ck-count" width="33%" valign="top" style="padding:0 4px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;"><tr><td align="center" bgcolor="${sign.wash}" style="padding:14px 8px;border:3px solid ${INK};border-radius:6px;">
          <span style="display:inline-block;box-sizing:content-box;vertical-align:middle;margin-right:8px;${sign.mark}"></span><span class="ck-number" style="vertical-align:middle;font-family:${TITLE_FONT};font-size:26px;color:${INK};">${tally[verdict]}</span>
          <div class="ck-label" style="padding-top:4px;font-size:14px;font-weight:800;color:${sign.label};">${escapeHtml(t.verdict[verdict])}</div>
        </td></tr></table>
      </td>`;
  }).join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px 0;"><tr>${cells}</tr></table>`;
}

function summaryCard(summary: QuickSummary, lang: Lang): string {
  const s = strings[lang].summary;
  const points = summary.points.map((point) => `<li style="margin:0 0 6px 0;">${escapeHtml(point)}</li>`).join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;margin:0 0 22px 0;"><tr><td style="padding:16px 20px;border:3px solid ${INK};border-radius:12px;background-color:${SURFACE};font-family:${BODY_FONT};color:${INK};">
        <div style="font-size:13px;font-weight:800;letter-spacing:0.04em;text-transform:uppercase;color:${SOFT};">${escapeHtml(s.title)}</div>
        <div style="padding-top:6px;font-size:18px;font-weight:800;line-height:1.35;word-break:break-word;">${escapeHtml(summary.headline)}</div>
        ${points ? `<ul style="margin:12px 0 0 0;padding-left:20px;font-size:15px;line-height:1.5;word-break:break-word;">${points}</ul>` : ""}
        <div style="padding-top:12px;font-size:15px;line-height:1.5;word-break:break-word;"><strong>${escapeHtml(s.nextStep)}:</strong> ${escapeHtml(summary.next)}</div>
      </td></tr></table>`;
}

function summaryText(summary: QuickSummary, lang: Lang): string {
  const s = strings[lang].summary;
  return [s.title, summary.headline, ...summary.points.map((point) => `- ${point}`), `${s.nextStep}: ${summary.next}`].join("\n");
}

export function resultAttachedTemplate(
  subject: string,
  lang: Lang,
  fileName: string,
  tally?: Tally,
  summary?: QuickSummary,
): { subject: string; html: string; text: string } {
  const t = strings[lang].report;
  const counts = tally ? VERDICTS.map((v) => `${strings[lang].verdict[v]}: ${tally[v]}`).join("\n") : "";
  const body = `
        ${tag(t.ready)}
        ${heading(subject)}
        ${tally ? tallyRow(tally, lang) : ""}
        ${summary ? summaryCard(summary, lang) : ""}
        ${bubble(`${escapeHtml(t.attached)}<div style="padding-top:10px;font-size:14px;color:${SOFT};word-break:break-all;"><strong style="color:${INK};">PDF</strong> &nbsp;${escapeHtml(fileName)}</div>`)}`;
  const text = [subject, counts, summary ? summaryText(summary, lang) : "", t.attached, fileName, strings[lang].footer.disclaimer].filter(Boolean).join("\n\n");
  return { subject, html: baseLayout(subject, t.attached, body, lang), text };
}

function codeTemplate(t: Dict["signInEmail"], code: string, lang: Lang): { subject: string; html: string; text: string } {
  const safeCode = escapeHtml(code);
  const subject = t.subject.replace("{code}", code);
  const body = `
        ${heading(t.heading)}
        <p style="margin:0 0 20px 0;font-size:16px;color:${INK};">${escapeHtml(t.lead)}</p>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;margin:0 0 20px 0;"><tr><td align="center" class="ck-code" bgcolor="${SPOT}" style="padding:20px 8px;border:3px solid ${INK};border-radius:6px;font-family:${TITLE_FONT};font-size:36px;letter-spacing:0.28em;color:${INK};">${safeCode}</td></tr></table>
        ${bubble(escapeHtml(t.ignore))}`;
  const text = `${t.heading}\n\n${code}\n\n${t.lead}\n\n${t.ignore}`;
  return { subject, html: baseLayout(subject, t.lead, body, lang), text };
}

export const signInCodeTemplate = (code: string, lang: Lang) => codeTemplate(strings[lang].signInEmail, code, lang);

export const resetCodeTemplate = (code: string, lang: Lang) => codeTemplate(strings[lang].resetEmail, code, lang);
