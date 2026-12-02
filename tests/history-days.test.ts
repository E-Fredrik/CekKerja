import assert from "node:assert/strict";
import test from "node:test";
import { groupByDay } from "../src/lib/history-days.ts";
import { strings } from "../src/lib/i18n.ts";

const row = (id: string, created_at: string) => ({ id, created_at });

test("entries are grouped by the day they were made, newest first, in the viewer's time zone", () => {
  const rows = [
    row("a", "2026-12-01T17:30:00.000Z"),
    row("b", "2026-12-01T16:00:00.000Z"),
    row("c", "2026-11-30T05:00:00.000Z"),
  ];
  const jakarta = groupByDay(rows, "Asia/Jakarta");
  assert.deepEqual(jakarta.map((g) => [g.day, g.rows.map((r) => r.id)]), [["2026-12-02", ["a"]], ["2026-12-01", ["b"]], ["2026-11-30", ["c"]]]);
  const utc = groupByDay(rows, "UTC");
  assert.deepEqual(utc.map((g) => [g.day, g.rows.map((r) => r.id)]), [["2026-12-01", ["a", "b"]], ["2026-11-30", ["c"]]]);
});

test("grouping keeps the order of the entries and handles an empty list", () => {
  assert.deepEqual(groupByDay([], "UTC"), []);
  const same = groupByDay([row("x", "2026-12-01T10:00:00.000Z"), row("y", "2026-12-01T09:00:00.000Z")], "UTC");
  assert.deepEqual(same[0].rows.map((r) => r.id), ["x", "y"]);
});

test("the history page names the day count and the detail tray in both languages", () => {
  for (const lang of ["id", "en"] as const) {
    const h = strings[lang].history;
    assert.match(h.entryCount, /\{count\}/);
    assert.ok(h.detailOf.length > 5);
  }
  assert.notEqual(strings.id.history.detailOf, strings.en.history.detailOf);
});
