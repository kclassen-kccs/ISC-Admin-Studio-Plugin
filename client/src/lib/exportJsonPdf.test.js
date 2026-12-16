import { jsonLineRuns, wrapRuns, jsonPdfFilename } from "./exportJsonPdf";

jest.mock("jspdf", () => function jsPDF() {});

test("colors keys, strings, literals and numbers", () => {
  expect(jsonLineRuns('  "name": "x", "n": 3, "ok": true')).toEqual([
    ["  ", "plain"],
    ['"name"', "key"], [":", "plain"],
    [" ", "plain"], ['"x"', "str"], [", ", "plain"],
    ['"n"', "key"], [":", "plain"],
    [" ", "plain"], ["3", "num"], [", ", "plain"],
    ['"ok"', "key"], [":", "plain"],
    [" ", "plain"], ["true", "lit"],
  ]);
});

test("wraps long lines without losing characters or colors", () => {
  const runs = [["abcdef", "str"], ["gh", "plain"]];
  const rows = wrapRuns(runs, 3);
  expect(rows).toEqual([
    [["abc", "str"]],
    [["def", "str"]],
    [["gh", "plain"]],
  ]);
  expect(rows.flat().map(([t]) => t).join("")).toBe("abcdefgh");
});

test("an empty line still produces one row", () => {
  expect(wrapRuns(jsonLineRuns(""), 10)).toEqual([[]]);
});

test("filename is a slug of the title", () => {
  expect(jsonPdfFilename("Transform: Get Name / v2")).toMatch(/^transform-get-name-v2_.+\.pdf$/);
});
