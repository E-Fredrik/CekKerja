import type { Dict } from "../i18n.ts";
import type { NumberFinding } from "./checks.ts";

export const rupiah = (n: number) => n.toLocaleString("id-ID");

export function numberLine(f: NumberFinding, k: Dict["kontrak"]): string {
  const money = f.ruleId === "minimum-wage";
  const red = f.verdict === "red";
  let template = red ? k.lengthOver : k.lengthOk;
  if (money) template = red ? k.wageBelow : k.wageAbove;
  return template
    .replace("{found}", money ? rupiah(f.found) : String(f.found))
    .replace("{limit}", money ? rupiah(f.limit) : String(f.limit))
    .replace("{basis}", f.basis ?? "");
}
