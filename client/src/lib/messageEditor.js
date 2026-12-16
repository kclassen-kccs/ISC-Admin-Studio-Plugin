// Helpers for the Interactive Message editor. A message is plain text that
// may contain HTML. A value from the workflow is inserted as {{$.path}},
// which is how ISC fills a text field (a ".$" key can hold only one path).

// Block styles for the HTML toolbar. The value is the tag formatBlock writes.
export const MESSAGE_BLOCK_STYLES = [
  { value: "P", label: "Paragraph" },
  { value: "H1", label: "Heading 1" },
  { value: "H2", label: "Heading 2" },
  { value: "H3", label: "Heading 3" },
  { value: "H4", label: "Heading 4" },
  { value: "BLOCKQUOTE", label: "Quote" },
];

export function blockStyleValue(commandValue) {
  const raw = String(commandValue || "").replace(/[<>]/g, "").toUpperCase();
  return MESSAGE_BLOCK_STYLES.some((style) => style.value === raw) ? raw : "P";
}

export function looksLikeHtml(value) {
  return /<\/?[a-z][\s\S]*?>/i.test(String(value ?? ""));
}

export function jsonPathInsert(raw) {
  const trimmed = String(raw ?? "").trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("{{") && trimmed.endsWith("}}")) return trimmed;
  const path = trimmed.startsWith("$") ? trimmed : `$.${trimmed}`;
  return `{{${path}}}`;
}

export function insertSnippet(text, start, end, snippet) {
  const value = String(text ?? "");
  const from = Math.max(0, Math.min(start ?? value.length, value.length));
  const to = Math.max(from, Math.min(end ?? from, value.length));
  return {
    text: value.slice(0, from) + snippet + value.slice(to),
    caret: from + snippet.length,
  };
}

export function sortedPathSuggestions(suggestions) {
  return [...new Set((suggestions || []).map((item) => String(item).trim()).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base", numeric: true }));
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Drop script and inline handlers before the HTML view renders the message.
export function htmlForEditor(value) {
  return String(value ?? "")
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
}

export function textToEditorHtml(value) {
  const raw = String(value ?? "");
  if (looksLikeHtml(raw)) return htmlForEditor(raw);
  return escapeHtml(raw).replace(/\r\n|\r|\n/g, "<br>");
}

export function safeLinkUrl(url) {
  const trimmed = String(url ?? "").trim();
  if (!trimmed || /^\s*javascript:/i.test(trimmed)) return "";
  return trimmed;
}

export function linkHtml(url, text) {
  const safe = safeLinkUrl(url);
  if (!safe) return "";
  const label = text && String(text).trim() ? String(text) : safe;
  return `<a href="${escapeHtml(safe)}">${escapeHtml(label)}</a>`;
}
