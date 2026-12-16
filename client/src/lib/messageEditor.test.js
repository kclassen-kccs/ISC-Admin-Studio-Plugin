import {
  blockStyleValue,
  htmlForEditor,
  insertSnippet,
  jsonPathInsert,
  linkHtml,
  looksLikeHtml,
  safeLinkUrl,
  sortedPathSuggestions,
  textToEditorHtml,
} from "./messageEditor";

test("block style uses the heading level that was chosen", () => {
  expect(blockStyleValue("h2")).toBe("H2");
  expect(blockStyleValue("<h3>")).toBe("H3");
  expect(blockStyleValue("div")).toBe("P");
});

test("json path insert wraps a path and leaves a finished template alone", () => {
  expect(jsonPathInsert("$.trigger.identity.id")).toBe("{{$.trigger.identity.id}}");
  expect(jsonPathInsert("  getIdentity.name ")).toBe("{{$.getIdentity.name}}");
  expect(jsonPathInsert("{{$.trigger.id}}")).toBe("{{$.trigger.id}}");
  expect(jsonPathInsert("  ")).toBe("");
});

test("insert snippet replaces the selection and reports the caret", () => {
  expect(insertSnippet("Hello world", 6, 11, "{{$.name}}")).toEqual({
    text: "Hello {{$.name}}",
    caret: 16,
  });
  expect(insertSnippet("Hello", 5, 5, "!")).toEqual({ text: "Hello!", caret: 6 });
});

test("html for the editor drops scripts and inline handlers", () => {
  expect(htmlForEditor('<p onclick="alert(1)">Hi</p><script>alert(1)</script>')).toBe("<p>Hi</p>");
  expect(looksLikeHtml("<p>Hi</p>")).toBe(true);
  expect(looksLikeHtml("Hello {{$.trigger.id}}")).toBe(false);
});

test("plain text keeps line breaks when shown as html", () => {
  expect(textToEditorHtml("Hello\nthere")).toBe("Hello<br>there");
  expect(textToEditorHtml("<p>Hello</p>")).toBe("<p>Hello</p>");
});

test("links reject javascript urls and escape the address", () => {
  expect(safeLinkUrl("javascript:alert(1)")).toBe("");
  expect(linkHtml("https://example.com?a=1&b=2", "Docs")).toBe(
    '<a href="https://example.com?a=1&amp;b=2">Docs</a>'
  );
  expect(linkHtml("javascript:alert(1)", "x")).toBe("");
});

test("path suggestions are unique and alphabetical", () => {
  expect(sortedPathSuggestions(["$.getIdentity.", "$.trigger.", "$.getIdentity.", ""])).toEqual([
    "$.getIdentity.",
    "$.trigger.",
  ]);
});
