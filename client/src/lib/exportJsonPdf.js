import jsPDF from "jspdf";
import { filenameStamp, downloadPdf, stampSectionPages } from "./pdfUtils";

// Same token pattern as JsonEditor's highlightJson, with its light-theme
// palette — this is going onto paper, whatever theme the app is in.
const JSON_TOKEN = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b/g;
const COLORS = {
  plain: [17, 24, 39],
  key: [124, 58, 237],
  str: [4, 120, 87],
  lit: [180, 83, 9],
  num: [29, 78, 216],
};

/** Splits one line of JSON into [text, colorKey] runs. */
export function jsonLineRuns(line) {
  const runs = [];
  let last = 0;
  for (const m of line.matchAll(JSON_TOKEN)) {
    if (m.index > last) runs.push([line.slice(last, m.index), "plain"]);
    const [match, str, colon, lit] = m;
    if (str) {
      runs.push([str, colon ? "key" : "str"]);
      if (colon) runs.push([colon, "plain"]);
    } else {
      runs.push([match, lit ? "lit" : "num"]);
    }
    last = m.index + match.length;
  }
  if (last < line.length) runs.push([line.slice(last), "plain"]);
  return runs;
}

/** Breaks runs into rows of at most `cols` characters, keeping each run's color. */
export function wrapRuns(runs, cols) {
  const rows = [[]];
  let used = 0;
  for (const [text, color] of runs) {
    let rest = text;
    while (rest.length) {
      if (used === cols) { rows.push([]); used = 0; }
      const take = rest.slice(0, cols - used);
      rows[rows.length - 1].push([take, color]);
      used += take.length;
      rest = rest.slice(take.length);
    }
  }
  return rows;
}

export function jsonPdfFilename(title) {
  const slug = String(title || "json").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "json";
  return `${slug}_${filenameStamp(new Date())}.pdf`;
}

/** Downloads the JSON document as a syntax-highlighted PDF. */
export function downloadJsonPdf(text, title = "JSON") {
  const doc = new jsPDF();
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const left = 14;
  const top = 20;
  const bottom = height - 16;
  const lineHeight = 4;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(55, 65, 81);
  doc.text(doc.splitTextToSize(title, width - 2 * left)[0], left, 14);

  doc.setFont("courier", "normal");
  doc.setFontSize(8);
  const charWidth = doc.getTextWidth("M");
  const cols = Math.max(20, Math.floor((width - 2 * left) / charWidth));

  let y = top;
  for (const line of String(text ?? "").split("\n")) {
    for (const row of wrapRuns(jsonLineRuns(line), cols)) {
      if (y > bottom) { doc.addPage(); y = top; }
      let x = left;
      for (const [chunk, color] of row) {
        doc.setTextColor(...COLORS[color]);
        doc.text(chunk, x, y);
        x += chunk.length * charWidth;
      }
      y += lineHeight;
    }
  }

  doc.setFont("helvetica", "normal");
  stampSectionPages(doc, [{ name: title, first: 1, last: doc.getNumberOfPages() }]);
  return downloadPdf(doc, jsonPdfFilename(title));
}
