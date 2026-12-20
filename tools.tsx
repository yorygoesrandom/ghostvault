import { lazy, Suspense, useState, useEffect, useEffectEvent } from "react";
import {
  Copy,
  Download,
  Trash2,
  Dices,
  BookOpen,
  Pencil,
  Minus,
  Plus,
} from "lucide-react";
const Markdown = lazy(() => import("react-markdown"));

export function useIdle(ms: number, enabled: boolean, onIdle: () => void) {
  const expire = useEffectEvent(onIdle);
  useEffect(() => {
    if (!enabled) return;
    let deadline = Date.now() + ms;
    let timer = window.setTimeout(check, ms);
    function check() {
      const left = deadline - Date.now();
      clearTimeout(timer);
      if (left <= 0) expire();
      else timer = window.setTimeout(check, left);
    }
    function active() {
      if (Date.now() >= deadline) {
        check();
        return;
      }
      deadline = Date.now() + ms;
    }
    const events = ["keydown", "input", "pointerdown", "wheel", "touchstart"];
    events.forEach((name) =>
      window.addEventListener(name, active, { passive: true, capture: true }),
    );
    document.addEventListener("visibilitychange", check);
    window.addEventListener("pageshow", check);
    return () => {
      clearTimeout(timer);
      events.forEach((name) => window.removeEventListener(name, active, true));
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("pageshow", check);
    };
  }, [ms, enabled]);
}

export function Generator({
  value,
  change,
}: {
  value: string;
  change: (s: string) => void;
}) {
  const [length, L] = useState(20);
  const [status, notify] = useState("");
  useEffect(() => {
    notify("");
  }, [value]);
  function roll() {
    const chars =
      "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    const bytes = crypto.getRandomValues(new Uint8Array(length));
    change(Array.from(bytes, (b) => chars[b & 63]).join(""));
  }
  return (
    <details className="generator">
      <summary>
        <Dices /> Password generator
      </summary>
      <div className="generatorRow">
        <label>
          Length{" "}
          <select value={length} onChange={(e) => L(+e.target.value)}>
            {[16, 20, 24, 32, 48, 64].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <button type="button" onClick={roll}>
          <Dices />
          Generate
        </button>
        <button
          type="button"
          disabled={!value}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(value);
              notify("Password copied. Keep it separate from the link.");
            } catch {
              notify(
                "Clipboard unavailable. Reveal and copy the password manually.",
              );
            }
          }}
        >
          <Copy />
          Copy
        </button>
      </div>
      <p aria-live="polite">
        {status ||
          "Generate replaces the password field. Save the result before encrypting."}
      </p>
    </details>
  );
}

interface EditorProps {
  ghost: boolean;
  text: string;
  change: (s: string) => void;
  readonly: boolean;
}
export function Editor({ text, change, readonly, ghost }: EditorProps) {
  const [size, font] = useState(16),
    [preview, toggle] = useState(false),
    [feedback, say] = useState("");
  useEffect(() => {
    if (feedback) {
      const t = setTimeout(() => say(""), 2500);
      return () => clearTimeout(t);
    }
  }, [feedback]);
  const words = text.match(/\S+/gu)?.length ?? 0;
  function download() {
    if (!confirm("Download an unencrypted copy of this note to your device?"))
      return;
    const link = document.createElement("a");
    link.download = "ghostvault-note.txt";
    link.href = URL.createObjectURL(
      new Blob([text], { type: "text/plain;charset=utf-8" }),
    );
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  return (
    <div className="paper">
      {preview ? (
        <div
          className="rendered"
          style={{ fontSize: size }}
          tabIndex={0}
          aria-label="Markdown preview"
        >
          <Suspense fallback="Loading preview…">
            <Markdown
              skipHtml
              allowedElements={[
                "p",
                "strong",
                "em",
                "h1",
                "h2",
                "h3",
                "h4",
                "h5",
                "h6",
                "ul",
                "ol",
                "li",
                "pre",
                "code",
                "blockquote",
                "hr",
                "br",
              ]}
              unwrapDisallowed
            >
              {text}
            </Markdown>
          </Suspense>
        </div>
      ) : (
        <textarea
          autoComplete="off"
          spellCheck={false}
          style={{ fontSize: size }}
          id="message"
          aria-label="Note"
          maxLength={20000}
          required
          readOnly={readonly}
          value={text}
          placeholder={
            ghost ? "Write a disappearing message…" : "Write something private…"
          }
          onChange={(e) => change(e.target.value)}
        />
      )}
      <div className="writingTools">
        <button
          type="button"
          disabled={!text}
          aria-pressed={preview}
          title="Markdown preview"
          onClick={() => toggle(!preview)}
        >
          {preview ? (
            <>
              <Pencil />
              Source
            </>
          ) : (
            <>
              <BookOpen />
              Preview
            </>
          )}
        </button>
        <button
          type="button"
          aria-label="Decrease text size"
          disabled={size <= 14}
          onClick={() => font(size - 2)}
        >
          <Minus />
        </button>
        {size}px
        <button
          type="button"
          aria-label="Increase text size"
          disabled={size >= 26}
          onClick={() => font(size + 2)}
        >
          <Plus />
        </button>
        <button
          type="button"
          title="Copy note"
          aria-label="Copy note"
          disabled={!text}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text);
              say("Note copied");
            } catch {
              say("Select the text and copy manually.");
            }
          }}
        >
          <Copy />
        </button>
        <button
          type="button"
          title="Download plaintext"
          aria-label="Download plaintext"
          disabled={!text}
          onClick={download}
        >
          <Download />
        </button>
        {!readonly && (
          <button
            type="button"
            title="Clear note"
            aria-label="Clear note"
            disabled={!text}
            onClick={() => {
              if (confirm("Clear the editor? Unsaved text will be lost.")) {
                change("");
                toggle(false);
              }
            }}
          >
            <Trash2 />
          </button>
        )}
      </div>
      <small aria-live="polite">
        {feedback ||
          words +
            " word" +
            (words === 1 ? "" : "s") +
            " · " +
            text.length.toLocaleString() +
            " / 20,000"}
      </small>
    </div>
  );
}
