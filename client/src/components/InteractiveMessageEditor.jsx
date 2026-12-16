import { useCallback, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Bold, Italic, Link, List, ListOrdered, Pencil, Underline, X } from "lucide-react";
import {
  MESSAGE_BLOCK_STYLES,
  blockStyleValue,
  insertSnippet,
  jsonPathInsert,
  linkHtml,
  looksLikeHtml,
  safeLinkUrl,
  sortedPathSuggestions,
  textToEditorHtml,
} from "../lib/messageEditor";
import { IconButton, OutlineButton, PrimaryButton } from "./ui";

// The Message field on an Interactive Message step (sp:interactive-message,
// form field "message", type htmlEditor). The step form keeps a short view
// of the text; Edit opens a large Text / HTML editor.

function ToolButton({ title, onClick, children }) {
  return (
    <button
      type="button"
      title={title}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className="h-8 px-2 rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 inline-flex items-center gap-1 text-xs font-medium"
    >
      {children}
    </button>
  );
}

function MessageDialog({ value, suggestions, onApply, onClose }) {
  const listId = useId();
  const textRef = useRef(null);
  const htmlRef = useRef(null);
  const textCaret = useRef({ start: value.length, end: value.length });
  const htmlRange = useRef(null);
  const [view, setView] = useState(() => (looksLikeHtml(value) ? "html" : "text"));
  const [text, setText] = useState(value);
  const [dirty, setDirty] = useState(false);
  const [path, setPath] = useState("");
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("https://");
  const [block, setBlock] = useState("P");
  const [textColor, setTextColor] = useState("#111827");
  const paths = sortedPathSuggestions(suggestions);
  const textState = useRef(text);
  textState.current = text;

  const bindHtml = useCallback((node) => {
    htmlRef.current = node;
    if (!node || node.dataset.ready === "1") return;
    node.innerHTML = textToEditorHtml(textState.current);
    node.dataset.ready = "1";
    htmlRange.current = null;
  }, []);

  const mark = () => setDirty(true);

  const rememberTextCaret = () => {
    const el = textRef.current;
    if (!el) return;
    textCaret.current = { start: el.selectionStart, end: el.selectionEnd };
  };

  const rememberHtmlRange = () => {
    const editor = htmlRef.current;
    const selection = window.getSelection();
    if (!editor || !selection || selection.rangeCount === 0) return;
    const range = selection.getRangeAt(0);
    if (!editor.contains(range.commonAncestorContainer)) return;
    htmlRange.current = range.cloneRange();
    const next = blockStyleValue(document.queryCommandValue("formatBlock"));
    setBlock((current) => (current === next ? current : next));
  };

  const focusHtml = () => {
    const editor = htmlRef.current;
    if (!editor) return null;
    editor.focus();
    const selection = window.getSelection();
    if (!selection) return editor;
    selection.removeAllRanges();
    const saved = htmlRange.current;
    if (saved && editor.contains(saved.commonAncestorContainer)) {
      selection.addRange(saved);
    } else {
      const end = document.createRange();
      end.selectNodeContents(editor);
      end.collapse(false);
      selection.addRange(end);
    }
    return editor;
  };

  const switchView = (next) => {
    if (next === view) return;
    if (view === "html") setText(htmlRef.current?.innerHTML ?? text);
    mark();
    setView(next);
    setLinkOpen(false);
  };

  const insertPath = () => {
    const snippet = jsonPathInsert(path);
    if (!snippet) return;
    mark();
    if (view === "text") {
      const el = textRef.current;
      const start = textCaret.current?.start ?? text.length;
      const end = textCaret.current?.end ?? start;
      const next = insertSnippet(text, start, end, snippet);
      setText(next.text);
      textCaret.current = { start: next.caret, end: next.caret };
      requestAnimationFrame(() => {
        el?.focus();
        el?.setSelectionRange(next.caret, next.caret);
      });
      return;
    }
    const editor = focusHtml();
    if (!editor) return;
    document.execCommand("insertText", false, snippet);
    setText(editor.innerHTML);
    rememberHtmlRange();
  };

  const format = (command, argument) => {
    const editor = focusHtml();
    if (!editor) return;
    mark();
    document.execCommand(command, false, argument);
    setText(editor.innerHTML);
    rememberHtmlRange();
  };

  const applyLink = () => {
    const url = safeLinkUrl(linkUrl);
    const editor = focusHtml();
    if (!url || !editor) return;
    mark();
    const selection = window.getSelection();
    const selected = selection && !selection.isCollapsed ? selection.toString() : "";
    if (selected) document.execCommand("createLink", false, url);
    else document.execCommand("insertHTML", false, linkHtml(url, url));
    setText(editor.innerHTML);
    setLinkOpen(false);
    rememberHtmlRange();
  };

  const apply = () => {
    if (!dirty) {
      onApply(value);
      return;
    }
    onApply(view === "html" ? (htmlRef.current?.innerHTML ?? text) : text);
  };

  return createPortal(
    <div
      className="fixed inset-0 bg-black/40 z-40 flex items-end md:items-center justify-center"
      onClick={(event) => event.target === event.currentTarget && onClose()}
    >
      <div className="bg-white w-full max-w-6xl h-[92vh] md:mx-4 rounded-t-2xl md:rounded-2xl shadow-xl flex flex-col p-5">
        <div className="flex items-start justify-between gap-3 flex-shrink-0">
          <div>
            <h2 className="text-base font-semibold text-gray-900">Edit message</h2>
            <p className="text-xs text-gray-400 mt-0.5">Text is the message source. HTML shows it formatted.</p>
          </div>
          <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-600" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="flex gap-1 mt-3 flex-shrink-0">
          {[["text", "Text"], ["html", "HTML"]].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => switchView(id)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium ${
                view === id ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-600"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="mt-3 flex-shrink-0">
          <div className="flex gap-2 items-center">
            <label htmlFor={`${listId}-path`} className="text-xs font-medium text-gray-500 flex-shrink-0">Insert JSONPath</label>
            <input
              id={`${listId}-path`}
              className="field-input flex-1 min-w-0 rounded-xl px-3 py-2 text-xs font-mono outline-none"
              list={listId}
              value={path}
              spellCheck={false}
              placeholder="$.trigger.identity.id"
              onChange={(event) => setPath(event.target.value)}
              onKeyDown={(event) => event.key === "Enter" && (event.preventDefault(), insertPath())}
            />
            <button
              type="button"
              onClick={insertPath}
              disabled={!jsonPathInsert(path)}
              className="text-xs font-medium text-blue-600 hover:text-blue-800 disabled:opacity-40 flex-shrink-0"
            >
              Insert
            </button>
          </div>
          <datalist id={listId}>
            {paths.map((item) => <option key={item} value={item} />)}
          </datalist>
          <p className="text-[11px] text-gray-400 mt-1">Inserted as {"{{$.path}}"} so the message includes that value.</p>
        </div>

        {view === "html" && (
          <div className="mt-3 flex flex-wrap items-center gap-1 flex-shrink-0">
            <select
              aria-label="Style"
              title="Style"
              value={block}
              onMouseDown={rememberHtmlRange}
              onChange={(event) => {
                setBlock(event.target.value);
                format("formatBlock", event.target.value);
              }}
              className="field-input h-8 rounded-lg px-2 text-xs outline-none [color-scheme:light] dark:[color-scheme:dark]"
            >
              {MESSAGE_BLOCK_STYLES.map((style) => (
                <option key={style.value} value={style.value}>{style.label}</option>
              ))}
            </select>
            <label title="Text color" className="h-8 px-2 rounded-lg border border-gray-200 inline-flex items-center gap-1.5 text-xs font-medium text-gray-700">
              Color
              <input
                type="color"
                aria-label="Text color"
                value={textColor}
                onMouseDown={rememberHtmlRange}
                onChange={(event) => {
                  setTextColor(event.target.value);
                  format("foreColor", event.target.value);
                }}
                className="w-5 h-5 p-0 border-0 bg-transparent cursor-pointer [color-scheme:light] dark:[color-scheme:dark]"
              />
            </label>
            <ToolButton title="Bold" onClick={() => format("bold")}><Bold size={14} /></ToolButton>
            <ToolButton title="Italic" onClick={() => format("italic")}><Italic size={14} /></ToolButton>
            <ToolButton title="Underline" onClick={() => format("underline")}><Underline size={14} /></ToolButton>
            <ToolButton title="Link" onClick={() => setLinkOpen((open) => !open)}><Link size={14} /></ToolButton>
            <ToolButton title="Bulleted list" onClick={() => format("insertUnorderedList")}><List size={14} /></ToolButton>
            <ToolButton title="Numbered list" onClick={() => format("insertOrderedList")}><ListOrdered size={14} /></ToolButton>
          </div>
        )}
        {view === "html" && linkOpen && (
          <div className="mt-2 flex gap-2 items-center flex-shrink-0">
            <input
              className="field-input flex-1 min-w-0 rounded-xl px-3 py-2 text-xs outline-none"
              value={linkUrl}
              placeholder="https://"
              onChange={(event) => setLinkUrl(event.target.value)}
              onKeyDown={(event) => event.key === "Enter" && (event.preventDefault(), applyLink())}
            />
            <button type="button" onClick={applyLink} disabled={!safeLinkUrl(linkUrl)} className="text-xs font-medium text-blue-600 disabled:opacity-40">
              Add link
            </button>
          </div>
        )}

        <div className="mt-3 flex-1 min-h-0 flex flex-col">
          {view === "text" ? (
            <textarea
              ref={textRef}
              className="field-input w-full flex-1 min-h-0 rounded-xl px-3 py-3 text-sm font-mono outline-none resize-none"
              value={text}
              spellCheck={false}
              onChange={(event) => { mark(); setText(event.target.value); }}
              onSelect={rememberTextCaret}
              onKeyUp={rememberTextCaret}
              onMouseUp={rememberTextCaret}
              onBlur={rememberTextCaret}
            />
          ) : (
            <div
              ref={bindHtml}
              className="field-input message-html w-full flex-1 min-h-0 rounded-xl px-3 py-3 text-sm outline-none overflow-auto"
              contentEditable
              role="textbox"
              aria-multiline="true"
              aria-label="Message HTML"
              onInput={() => { mark(); setText(htmlRef.current?.innerHTML ?? ""); }}
              onKeyUp={rememberHtmlRange}
              onMouseUp={rememberHtmlRange}
              onBlur={rememberHtmlRange}
              suppressContentEditableWarning
            />
          )}
        </div>

        <div className="flex gap-2 mt-3 flex-shrink-0">
          <PrimaryButton className="!w-auto flex-1" onClick={apply}>Done</PrimaryButton>
          <OutlineButton className="!w-auto flex-1" onClick={onClose}>Cancel</OutlineButton>
        </div>
      </div>
    </div>,
    document.body
  );
}

export function InteractiveMessageField({ value, onChange, suggestions }) {
  const [open, setOpen] = useState(false);
  const text = typeof value === "string" ? value : (value == null ? "" : JSON.stringify(value));
  return (
    <div>
      <div className="flex justify-end mb-1">
        <IconButton icon={Pencil} title="Edit message" onClick={() => setOpen(true)} />
      </div>
      <textarea
        className="field-input w-full rounded-xl px-3 py-2 text-sm outline-none resize-y min-h-[4.5rem]"
        rows={3}
        spellCheck={false}
        value={text}
        onChange={(event) => onChange(event.target.value)}
      />
      {open && (
        <MessageDialog
          value={text}
          suggestions={suggestions}
          onApply={(next) => { onChange(next); setOpen(false); }}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}
