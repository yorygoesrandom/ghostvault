import { Editor, Generator, useIdle } from "./tools";
import { Mascot, Atmosphere } from "./Mascot";
import { useLayoutEffect, useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  LockKeyhole,
  Ghost,
  Download,
  LoaderCircle,
  ArrowRight,
  FolderOpen,
  CircleHelp,
  X,
  Maximize2,
  Minimize2,
  Eye,
  EyeOff,
  Link2,
  Copy,
  ShieldCheck,
  Plus,
  Check,
  Flame,
  Clock3,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { random, derive, seal, unseal } from "./crypto";
import "@fontsource-variable/manrope/index.css";
import "./style.css";

const slug = location.pathname.split("/")[1] || "";
const prefix = location.origin + "/";
async function api(id: string, method = "GET", data?: object) {
  const r = await fetch("/api/" + encodeURIComponent(id), {
    method,
    signal: AbortSignal.timeout(30000),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!r.headers.get("content-type")?.includes("application/json"))
    throw Error("Check that the API is running.");
  if (r.status === 429) {
    const seconds = Number(r.headers.get("Retry-After")) || 60;
    throw Error(
      "Too many attempts. Try again in " + Math.ceil(seconds / 60) + " min.",
    );
  }
  const out = await r.json();
  if (!r.ok) throw Error(out.error);
  return out;
}
type Meta = {
  salt: string;
  expires: string | null;
  burn: boolean;
  revision: number;
};
function App() {
  const [covered, cover] = useState(false);
  const qr = useRef<SVGSVGElement>(null);
  function downloadQr() {
    if (!qr.current) return;
    const svg = qr.current.cloneNode(true) as SVGSVGElement;
    svg.setAttribute("width", "768");
    svg.setAttribute("height", "768");
    const card = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    card.setAttribute("viewBox", "0 0 768 864");
    card.setAttribute("width", "768");
    card.setAttribute("height", "864");
    const bar = document.createElementNS(card.namespaceURI, "rect");
    bar.setAttribute("width", "768");
    bar.setAttribute("height", "864");
    bar.setAttribute("fill", "#0c0f12");
    const label = document.createElementNS(card.namespaceURI, "text");
    label.setAttribute("x", "384");
    label.setAttribute("y", "830");
    label.setAttribute("text-anchor", "middle");
    label.setAttribute("font-family", "sans-serif");
    label.setAttribute("font-size", "40");
    label.setAttribute("fill", ghost ? "#cca4ff" : "#72fda7");
    label.textContent = ghost
      ? "GhostVault · Ghost Mode"
      : "GhostVault · Vault Mode";
    card.append(bar, svg, label);
    const file = new Blob([new XMLSerializer().serializeToString(card)], {
      type: "image/svg+xml",
    });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = "ghostvault-qr.svg";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  const help = useRef<HTMLDialogElement>(null);
  const [wide, expand] = useState(false);
  const [page, set] = useState(slug ? "loading" : "new");
  const [meta, M] = useState<Meta>();
  const [ghost, G] = useState(false),
    [burn, B] = useState(true),
    [ttl, T] = useState(3600);
  const [id, I] = useState(slug),
    [msg, N] = useState(""),
    [pw, P] = useState(""),
    [show, S] = useState(false);
  const [error, E] = useState(""),
    [busy, W] = useState(false),
    [notice, A] = useState("");
  const [keys, K] = useState<Awaited<ReturnType<typeof derive>>>();
  const [now, D] = useState(Date.now());
  useEffect(() => {
    if (slug)
      api(slug)
        .then((m) => {
          M(m);
          G(!!m.expires);
          set("locked");
        })
        .catch((e) => {
          E(e.message);
          set("missing");
        });
  }, []);
  useEffect(() => {
    if (meta?.expires) {
      const tick = setInterval(() => {
        D(Date.now());
        if (Date.now() >= Number(meta.expires)) {
          N("");
          P("");
          K(undefined);
          set("missing");
          E("This message has expired.");
          clearInterval(tick);
        }
      }, 1000);
      return () => clearInterval(tick);
    }
  }, [meta]);
  useLayoutEffect(() => {
    document.documentElement.dataset.mode = ghost ? "ghost" : "vault";
  }, [ghost]);
  const logo = ghost ? "/phantom-mark.svg" : "/mark.svg";
  useEffect(() => {
    const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (icon) icon.href = logo;
  }, [logo]);
  const fresh = page === "new",
    locked = page === "locked",
    share = page === "share",
    edit = page === "edit";
  const [saved, setSaved] = useState("");
  const [draft, keep] = useState<Awaited<ReturnType<typeof seal>>>();
  const [minutes, interval] = useState(5);
  const [failure, shake] = useState(0);
  const generated = useRef(false);
  const dirty =
    !!draft || page === "locking" || ((fresh || edit) && msg !== saved);
  const locking = useRef(false);
  async function lockVault() {
    if (!edit || !keys || busy || locking.current) return;
    locking.current = true;
    expand(false);
    help.current?.close();
    A("");
    E("");
    P("");
    S(false);
    set("locking");
    try {
      if (dirty) keep(await seal(keys.key, id + "#draft", msg));
      N("");
      setSaved("");
      K(undefined);
      set("locked");
    } catch {
      E("Could not protect this draft. Save your edits and lock again.");
      set("edit");
    } finally {
      locking.current = false;
    }
  }
  useIdle(minutes * 60000, edit && !busy, lockVault);
  useEffect(() => {
    if (!dirty) return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const seconds = Math.max(0, Math.ceil((Number(meta?.expires) - now) / 1000));
  useEffect(() => {
    if (notice) {
      const t = setTimeout(() => A(""), 3000);
      return () => clearTimeout(t);
    }
  }, [notice]);
  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") expand(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  const score =
    pw.length < 12 || new Set(pw).size < 6 || /(.)\1{5,}/.test(pw)
      ? 1
      : pw.length < 16
        ? 2
        : pw.length < 20
          ? 3
          : 4;
  async function submit() {
    W(true);
    E("");
    A("");
    try {
      if (!crypto.subtle) throw Error("Open GhostVault on localhost or HTTPS.");
      if ((fresh || edit) && !msg.trim())
        throw Error("Write something before saving.");
      if (fresh) {
        if (
          generated.current &&
          !confirm(
            "Have you saved the generated password? You will need it to unlock this note.",
          )
        )
          return;
        const name = id || crypto.randomUUID().replaceAll("-", "").slice(0, 20);
        const salt = random(16),
          k = await derive(pw, salt);
        const m = await api(name, "POST", {
          salt,
          token: k.token,
          ...(await seal(k.key, name, msg)),
          ttl: ghost ? ttl : 0,
          burn: ghost && burn,
        });
        I(name);
        M(m);
        D(Date.now());
        N("");
        set("share");
        history.replaceState(null, "", "/" + name);
      } else if (locked && meta) {
        const k = await derive(pw, meta.salt);
        const data = await api(id, "POST", { read: true, token: k.token });
        const plaintext = await unseal(k.key, id, data);
        if (meta.expires && Date.now() >= Number(meta.expires))
          throw Error("This message has expired.");
        if (draft) {
          const restored = await unseal(k.key, id + "#draft", draft);
          N(restored);
          keep(undefined);
          if (meta.revision !== data.revision)
            E(
              "This vault changed while locked. Copy your draft before reopening the newer version.",
            );
          else A("Unsaved draft restored");
        } else N(plaintext);
        if (!ghost) setSaved(plaintext);
        if (!draft) M({ ...meta, revision: data.revision });
        K(k);
        set(ghost ? "read" : "edit");
      } else if (edit && keys && meta) {
        const result = await api(id, "PUT", {
          token: keys.token,
          revision: meta.revision,
          ...(await seal(keys.key, id, msg)),
        });
        M({ ...meta, revision: result.revision });
        setSaved(msg);
        A("Changes saved");
      }
      cover(false);
      P("");
      S(false);
    } catch (e) {
      if (
        locked &&
        e instanceof Error &&
        e.message.startsWith("Incorrect password")
      )
        shake((n) => n + 1);
      E(
        e instanceof TypeError
          ? "Could not reach GhostVault. Check your connection."
          : e instanceof Error
            ? e.message
            : "Please try again.",
      );
    } finally {
      W(false);
    }
  }
  return (
    <>
      <Atmosphere />
      <header>
        <nav className="flex items-center justify-between mx-auto">
          <a href="/" className="brand flex items-center">
            <svg viewBox="0 0 40 44" aria-hidden="true">
              <path
                fill="currentColor"
                d="M2 40V20a18 18 0 0 1 36 0v20q0 4-5 1l-5-4-6 5q-2 2-4 0l-6-5-6 4q-4 3-4-1Z"
              />
              <rect
                x="7"
                y="12"
                rx="9"
                width="26"
                height="17"
                fill="var(--page)"
              />
              <path
                stroke="currentColor"
                strokeLinecap="round"
                strokeWidth="3.6"
                d="M15 19v4m10-4v4"
              />
            </svg>
            Ghost<span>Vault</span>
          </a>
          <div className="actions flex items-center">
            <button
              className="help"
              aria-label="How it works"
              onClick={() => help.current?.showModal()}
            >
              <CircleHelp />
              <b>How it works</b>
            </button>
            <a
              className="navbtn"
              href={fresh ? "#open" : "/"}
              onClick={(e) => {
                if (fresh) {
                  e.preventDefault();
                  if (
                    busy ||
                    (dirty &&
                      !window.confirm(
                        "Discard this unsaved note and open another?",
                      ))
                  )
                    return;
                  N("");
                  P("");
                  S(false);
                  G(false);
                  expand(false);
                  set("open");
                  I("");
                  E("");
                }
              }}
            >
              {fresh ? (
                <>
                  <FolderOpen />
                  Open note
                </>
              ) : (
                <>
                  <Plus />
                  New note
                </>
              )}
            </a>
          </div>
        </nav>
      </header>
      <main>
        <section>
          <Mascot
            failure={failure}
            ghost={ghost}
            covered={covered && !busy && (fresh || locked)}
            success={share || notice === "Changes saved"}
            burned={page === "read" && !!meta?.burn}
          />
          <div key={logo} className="intro">
            <h1>
              {ghost ? "Private messages." : "Private notes."}
              <br />
              <span>{ghost ? "On a timer." : "Zero accounts."}</span>
            </h1>
            <p aria-live="polite">
              {!ghost
                ? "Save an encrypted note and come back with your password to edit it anytime."
                : (meta?.burn ?? burn)
                  ? "The message disappears from the server after the first unlock or when time runs out."
                  : "Reopen the message with your password until the timer runs out."}
            </p>
          </div>
        </section>
        <form
          className={share ? "success" : undefined}
          aria-busy={busy}
          onSubmit={(e) => {
            e.preventDefault();
            if (page === "open") {
              location.assign("/" + id);
            } else if (!busy) submit();
          }}
        >
          <fieldset disabled={busy} className="grid gap-5 min-w-0">
            {!fresh && (
              <div>
                {share && (
                  <div className="seal">
                    <Check />
                  </div>
                )}
                <h2 aria-live="polite">
                  {page === "open"
                    ? "Open a note"
                    : share
                      ? "Your link is ready"
                      : locked
                        ? "Unlock note"
                        : edit
                          ? "Your vault"
                          : page === "read"
                            ? "Ghost message"
                            : page === "locking"
                              ? "Locking…"
                              : page === "loading"
                                ? "Loading…"
                                : "Note unavailable"}
                </h2>
                <p>
                  {share
                    ? "Send the password separately from this link."
                    : locked && meta?.burn
                      ? "Unlocking deletes this message from the server."
                      : page === "read" && meta?.burn
                        ? "Deleted from the server. Close this page when finished."
                        : edit
                          ? "Save your changes before leaving."
                          : page === "open"
                            ? "Paste your link or type the note name."
                            : locked
                              ? "Enter the password to decrypt this note."
                              : ""}
                </p>
              </div>
            )}
            {fresh && (
              <div className="tabs grid grid-cols-2">
                {[false, true].map((g) => (
                  <button
                    key={String(g)}
                    type="button"
                    aria-pressed={ghost === g}
                    onClick={() => G(g)}
                  >
                    {g ? <Ghost /> : <LockKeyhole />}
                    {g ? "Ghost Mode" : "Vault Mode"}
                  </button>
                ))}
              </div>
            )}
            {locked && draft && (
              <p role="note">
                Unsaved edits are encrypted in this tab. Unlock to restore them
                before closing or refreshing.
              </p>
            )}
            {edit && (
              <div className="lockBar">
                <label>
                  Auto-lock{" "}
                  <select
                    value={minutes}
                    onChange={(e) => interval(+e.target.value)}
                  >
                    {[1, 5, 10, 15, 30].map((n) => (
                      <option key={n} value={n}>
                        {n} min
                      </option>
                    ))}
                  </select>
                </label>
                <button type="button" onClick={lockVault}>
                  <LockKeyhole />
                  Lock now
                </button>
              </div>
            )}
            {meta?.expires && page !== "missing" && (
              <span className="flex items-center gap-2">
                <Clock3 />
                Expires in {Math.floor(seconds / 3600)}h{" "}
                {Math.floor(seconds / 60) % 60}m {seconds % 60}s
              </span>
            )}
            {(fresh || edit || page === "read") && (
              <div className={wide ? "editor expanded" : "editor"}>
                <div className="row">
                  <label htmlFor="message">
                    {ghost ? "Message" : "Your note"}
                  </label>
                  <button
                    type="button"
                    aria-label={wide ? "Collapse editor" : "Expand editor"}
                    onClick={() => expand(!wide)}
                  >
                    {wide ? <Minimize2 /> : <Maximize2 />}
                  </button>
                </div>
                <Editor
                  text={msg}
                  readonly={page === "read"}
                  ghost={ghost}
                  change={(text) => {
                    N(text);
                    A("");
                  }}
                />
              </div>
            )}
            {(fresh || page === "open") && (
              <label>
                {fresh ? "Custom URL" : "Note URL"}{" "}
                {fresh && <em>(optional)</em>}
                <div className="input">
                  <Link2 />
                  {location.host}/
                  <input
                    required={!fresh}
                    pattern="[a-z0-9_\-]{3,50}"
                    title="3–50 lowercase letters, digits, hyphens or underscores"
                    placeholder={fresh ? "auto-generated" : "note-name"}
                    value={id}
                    onChange={(e) =>
                      I(e.target.value.replace(prefix, "").toLowerCase())
                    }
                  />
                </div>
              </label>
            )}
            {(fresh || locked) && (
              <label>
                Password
                <div className="input">
                  <LockKeyhole />
                  <input
                    onFocus={() => cover(true)}
                    onBlur={() => cover(false)}
                    autoComplete={fresh ? "new-password" : "current-password"}
                    required
                    minLength={fresh ? 12 : 1}
                    type={show ? "text" : "password"}
                    placeholder={
                      fresh ? "At least 12 characters" : "Enter password"
                    }
                    value={pw}
                    onChange={(e) => {
                      generated.current = false;
                      P(e.target.value);
                    }}
                  />
                  <button
                    type="button"
                    aria-label="Toggle password visibility"
                    onClick={() => S(!show)}
                  >
                    {show ? <EyeOff /> : <Eye />}
                  </button>
                </div>
                {fresh && pw && (
                  <div className="meter">
                    {[1, 2, 3, 4].map((n) => (
                      <i key={n} className={n <= score ? "lit" : ""} />
                    ))}
                    {pw.length < 12
                      ? 12 - pw.length + " more characters"
                      : score === 4
                        ? "Long password"
                        : score === 1
                          ? "Avoid repetition"
                          : score === 2
                            ? "Try 16+ characters"
                            : "Good length"}
                  </div>
                )}
              </label>
            )}
            {fresh && (
              <Generator
                value={pw}
                change={(value) => {
                  generated.current = true;
                  P(value);
                  S(false);
                }}
              />
            )}
            {fresh && ghost && (
              <div className="settings flex flex-wrap gap-4 justify-between items-center">
                <label>
                  Expires in{" "}
                  <select value={ttl} onChange={(e) => T(+e.target.value)}>
                    <option value="300">5 minutes</option>
                    <option value="3600">1 hour</option>
                    <option value="86400">1 day</option>
                    <option value="604800">7 days</option>
                  </select>
                </label>
                <label className="flex gap-2 items-center">
                  <Flame />
                  Burn after reading
                  <input
                    type="checkbox"
                    checked={burn}
                    onChange={(e) => B(e.target.checked)}
                  />
                </label>
              </div>
            )}
            {(share || edit) && (
              <>
                <div className="input">
                  <input
                    aria-label="Share link"
                    readOnly
                    onFocus={(e) => e.target.select()}
                    value={prefix + id}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      navigator.clipboard
                        .writeText(prefix + id)
                        .then(() => A("Link copied"))
                        .catch(() => E("Select the link to copy manually."))
                    }
                  >
                    <Copy />
                    Copy
                  </button>
                </div>
                {share && (
                  <>
                    <div className="qr">
                      <QRCodeSVG
                        ref={qr}
                        className="mx-auto rounded-lg"
                        value={prefix + id}
                        marginSize={4}
                        size={168}
                      />
                      <button type="button" onClick={downloadQr}>
                        <Download />
                        Download QR code
                      </button>
                    </div>
                    {["localhost", "127.0.0.1"].includes(location.hostname) && (
                      <p>Local link only. Other devices cannot open it yet.</p>
                    )}
                    <a className="primary" href={"/" + id}>
                      {meta?.burn ? "Go to unlock screen" : "Open note"}
                    </a>
                  </>
                )}
              </>
            )}
            {error && <p role="alert">{error}</p>}
            {notice && (
              <span role="status" className="flex gap-2">
                <Check />
                {notice}
              </span>
            )}
            {(fresh || locked || edit || page === "open") && (
              <button className="primary">
                {busy ? (
                  <>
                    <LoaderCircle className="spin" />
                    {fresh || edit ? "Encrypting…" : "Unlocking…"}
                  </>
                ) : fresh ? (
                  ghost ? (
                    "Create ghost message"
                  ) : (
                    "Encrypt & save"
                  )
                ) : locked ? (
                  meta?.burn ? (
                    "Unlock & burn"
                  ) : (
                    "Unlock note"
                  )
                ) : edit ? (
                  "Save changes"
                ) : (
                  "Open note"
                )}
                {!busy && <ArrowRight />}
              </button>
            )}
            {(edit || page === "read") && (
              <a className="text-center" href="/">
                Close note
              </a>
            )}
            {page === "missing" && (
              <a className="primary" href="/">
                Create a new note
              </a>
            )}
            {fresh && (
              <aside>
                <ShieldCheck />
                Encrypted in your browser with AES-256-GCM
              </aside>
            )}
          </fieldset>
        </form>
      </main>
      <footer>
        <div>
          <span>
            <ShieldCheck />
            Client-side encryption
          </span>
          <small className="credit">
            Developed by <strong>Yory</strong>
          </small>
          <button onClick={() => help.current?.showModal()}>
            Privacy & FAQ
          </button>
        </div>
      </footer>
      <dialog
        ref={help}
        onClick={(e) => {
          if (e.target === help.current) help.current.close();
        }}
      >
        <article>
          <div className="row">
            <h2>How it works</h2>
            <button aria-label="Close" onClick={() => help.current?.close()}>
              <X />
            </button>
          </div>
          <h3>1. Choose a mode</h3>
          <p>
            Vault notes stay editable. Ghost messages expire on a timer. With
            burn enabled, the first successful unlock request deletes the server
            copy, even if the connection drops.
          </p>
          <h3>2. Set a password</h3>
          <p>
            Use a unique passphrase of at least 12 characters. Your browser
            encrypts the text before sending it. Anyone with the link and
            password can read the note and edit a vault.
          </p>
          <h3>3. Save the link</h3>
          <p>Bookmark it or share the QR code. Send the password separately.</p>
          <details>
            <summary>Can I recover a password?</summary>
            <p>No. Save it somewhere safe before you leave.</p>
          </details>
          <details>
            <summary>What stays visible?</summary>
            <p>
              The server sees the URL name, expiration, burn setting and
              encrypted size. Keep sensitive details out of custom URLs. Readers
              can copy messages before they disappear.
            </p>
          </details>
        </article>
      </dialog>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
