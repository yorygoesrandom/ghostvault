import { useIdle } from "./tools";
import { memo, useEffect, useRef, useState } from "react";
export const Mascot = memo(function Mascot({
  ghost,
  covered,
  success,
  burned,
  failure,
}: {
  ghost: boolean;
  covered: boolean;
  success: boolean;
  burned: boolean;
  failure: number;
}) {
  const [sleep, nap] = useState(false);
  const [party, celebrate] = useState(false);
  const taps = useRef(0);
  useIdle(45000, !sleep && !covered && !success && !burned, () => nap(true));
  useEffect(() => {
    if (!sleep) return;
    const wake = () => nap(false);
    const events = ["pointerdown", "keydown", "input", "pointermove", "wheel"];
    events.forEach((e) => window.addEventListener(e, wake));
    return () => events.forEach((e) => window.removeEventListener(e, wake));
  }, [sleep]);
  useEffect(() => {
    if (party) {
      const t = setTimeout(() => celebrate(false), 1300);
      return () => clearTimeout(t);
    }
  }, [party]);
  const artRef = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const svg = artRef.current!;
    const motion = matchMedia(
      "(prefers-reduced-motion: no-preference) and (any-pointer:fine)",
    );
    function look(e: PointerEvent) {
      if (!motion.matches || e.pointerType === "touch") return;
      const box = svg.getBoundingClientRect();
      const x = e.clientX - box.left - box.width * 0.52,
        y = e.clientY - box.top - box.height * 0.36;
      const d = Math.max(120, Math.hypot(x, y));
      svg.style.setProperty("--x", (8 * x) / d + "px");
      svg.style.setProperty("--y", (6 * y) / d + "px");
    }
    function reset() {
      svg.style.removeProperty("--x");
      svg.style.removeProperty("--y");
    }
    window.addEventListener("pointermove", look);
    document.addEventListener("pointerleave", reset);
    return () => {
      window.removeEventListener("pointermove", look);
      document.removeEventListener("pointerleave", reset);
    };
  }, []);
  useEffect(() => {
    if (failure && !matchMedia("(prefers-reduced-motion: reduce)").matches)
      artRef.current?.animate(
        [0, -10, 9, -6, 5, 0].map((x) => ({
          transform: "translateX(" + x + "px)",
        })),
        { duration: 440 },
      );
  }, [failure]);
  return (
    <div
      className="keeper"
      data-sleep={sleep && !covered && !success && !burned}
      data-party={party}
      onClick={() => {
        if (++taps.current % 5 === 0) celebrate(true);
      }}
      data-pose={
        burned ? "burned" : success ? "cheer" : covered ? "shy" : "idle"
      }
    >
      <svg
        ref={artRef}
        role="img"
        aria-label={ghost ? "Ghost holding a timer" : "Ghost hugging a padlock"}
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 480 345"
      >
        <defs>
          <radialGradient id="body" cx=".38" cy=".24" r=".78">
            <stop stopColor="#fff" />
            <stop offset=".45" stopColor={ghost ? "#f6f1ff" : "#edfff9"} />
            <stop offset=".7" stopColor={ghost ? "#decaff" : "#affad9"} />
            <stop offset=".88" stopColor={ghost ? "#ab77ff" : "#55e4a2"} />
            <stop offset="1" stopColor={ghost ? "#6232c5" : "#148764"} />
          </radialGradient>
          <radialGradient id="face" cx=".36" cy="0" r=".95">
            <stop stopColor={ghost ? "#47366c" : "#28463f"} />
            <stop offset=".62" stopColor={ghost ? "#190e33" : "#071917"} />
            <stop offset="1" stopColor={ghost ? "#10091e" : "#021010"} />
          </radialGradient>
          <linearGradient id="metal">
            <stop stopColor="#164834" />
            <stop offset=".22" stopColor="#578677" />
            <stop offset=".45" stopColor="#173631" />
            <stop offset=".77" stopColor="#0b2220" />
            <stop offset="1" stopColor="#548378" />
          </linearGradient>
          <linearGradient id="lock" x2=".42" y2="1">
            <stop stopColor={ghost ? "#7656ab" : "#4d7568"} />
            <stop offset=".46" stopColor={ghost ? "#30204f" : "#1c3731"} />
            <stop offset="1" stopColor={ghost ? "#130d2c" : "#081715"} />
          </linearGradient>
          <radialGradient id="hand" cx=".4" cy=".25" r=".72">
            <stop stopColor="white" />
            <stop offset=".6" stopColor={ghost ? "#efe4ff" : "#ceffeb"} />
            <stop offset="1" stopColor={ghost ? "#bb94ff" : "#6ee9af"} />
          </radialGradient>
          <filter id="soft" x="-100%" y="-100%" width="300%" height="300%">
            <feGaussianBlur stdDeviation="6" />
          </filter>
          <path id="star" d="M0-16Q1-1 12 0Q1 1 0 16Q-1 1-12 0Q-1-1 0-16Z" />
          <mask id="fade">
            <rect width="480" height="345" fill="white" />
            <path
              fill="black"
              d="M90 190h50v11H90zm0 23h66v17H90zm0 26h45v10H90zm0 20h72v11H90zm0 18h101v15H90z"
            />
          </mask>
        </defs>
        <g fill="none" stroke={ghost ? "#bf94ff" : "#68ffaf"} opacity=".24">
          <ellipse cx="240" cy="320" rx="96" ry="9" />
          <ellipse cx="240" cy="320" rx="137" ry="16" opacity=".5" />
          <ellipse
            cx="240"
            cy="170"
            rx="213"
            ry="64"
            transform="rotate(-20 240 170)"
            strokeDasharray="3 7"
          />
        </g>
        <ellipse
          cx="240"
          cy="320"
          rx="76"
          ry="5"
          fill={ghost ? "#995eff" : "#40ff98"}
          opacity=".41"
          filter="url(#soft)"
        />
        <g fill={ghost ? "#d2aaff" : "#78ffb0"}>
          <use href="#star" transform="translate(101 91) scale(1.2)" />
          <use href="#star" transform="translate(372 65) scale(.84)" />
          <use href="#star" transform="translate(389 213)" />
          <use href="#star" transform="translate(75 235) scale(.6)" />
          <use href="#star" transform="translate(149 34) scale(.4)" />
          <circle cx="58" cy="142" r="3" />
          <circle cx="325" cy="25" r="2" />
          <circle cx="410" cy="153" r="2" />
          <circle cx="338" cy="273" r="3" />
          <circle cx="120" cy="282" r="2" />
        </g>
        <g className="float">
          <g className="tilt">
            <g className="spirit">
              {ghost && (
                <g fill="#ca9aff">
                  <rect x="87" y="193" width="40" height="7" rx="3" />
                  <rect x="101" y="218" width="34" height="9" rx="4" />
                  <rect
                    x="69"
                    y="218"
                    width="19"
                    height="9"
                    rx="4"
                    opacity=".5"
                  />
                  <rect x="83" y="261" width="43" height="6" rx="3" />
                </g>
              )}
              <path
                mask={ghost ? "url(#fade)" : undefined}
                fill="url(#body)"
                stroke={ghost ? "#dcc3ff" : "#93ffd1"}
                strokeWidth="2"
                d="M141 130C143-15 342-15 342 132Q343 211 367 241C385 270 354 290 323 268Q302 251 287 274C269 307 231 306 212 279Q198 258 175 275C145 298 88 287 112 249Q139 211 141 130Z"
              />
              <path
                fill="none"
                stroke="white"
                strokeLinecap="round"
                strokeWidth="6"
                opacity=".8"
                d="M166 84Q184 50 221 46"
              />
              <rect
                x="175"
                y="79"
                width="151"
                height="94"
                rx="47"
                fill={ghost ? "#9673c2" : "#4eac91"}
                opacity=".45"
              />
              <rect
                x="175"
                y="83"
                width="151"
                height="92"
                rx="46"
                fill="url(#face)"
                stroke={ghost ? "#f3eaff" : "#dbfff2"}
                strokeWidth="2"
              />
              <g className="gaze">
                <g className="blink" fill={ghost ? "#dfbdff" : "#76ffb4"}>
                  <g id="eyes">
                    <rect x="211" y="110" width="15" height="30" rx="8" />
                    {ghost ? (
                      <path
                        d="M273 128q11-16 23 0"
                        fill="none"
                        stroke="#dfbdff"
                        strokeWidth="8"
                        strokeLinecap="round"
                      />
                    ) : (
                      <rect x="277" y="110" width="15" height="30" rx="8" />
                    )}
                  </g>
                  <use href="#eyes" filter="url(#soft)" opacity=".55" />
                </g>
              </g>
              <path
                d="M243 139q8 10 16 0"
                stroke={ghost ? "#dabeff" : "#80ffba"}
                strokeWidth="4"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M195 105q9-12 29-13"
                fill="none"
                stroke="white"
                strokeWidth="4"
                opacity=".24"
                strokeLinecap="round"
              />
              <g className="prop" key={String(ghost)}>
                {ghost ? (
                  <g transform="rotate(-10 249 228)">
                    <rect
                      x="236"
                      y="164"
                      width="26"
                      height="16"
                      rx="6"
                      fill="#674197"
                      stroke="#e3cbff"
                      strokeWidth="2"
                    />
                    <circle
                      cx="249"
                      cy="231"
                      r="56"
                      fill="url(#lock)"
                      stroke="#f0ddff"
                      strokeWidth="3"
                    />
                    <circle
                      cx="249"
                      cy="231"
                      r="43"
                      fill="#140e2b"
                      stroke="#7957ad"
                      strokeWidth="4"
                    />
                    <g strokeLinecap="round" fill="none" stroke="#dbacff">
                      <circle
                        cx="249"
                        cy="231"
                        r="43"
                        strokeWidth="6"
                        strokeDasharray="194 77"
                        transform="rotate(-90 249 231)"
                      />
                      <path d="M249 204v27l17 10" strokeWidth="7" />
                    </g>
                    <circle cx="249" cy="231" r="6" fill="#fff" />
                  </g>
                ) : (
                  <g transform="rotate(-13 249 221)">
                    <rect
                      x="186"
                      y="199"
                      width="121"
                      height="81"
                      rx="26"
                      fill="#044936"
                      opacity=".5"
                      filter="url(#soft)"
                    />
                    <path
                      d="M218 219v-20a30 30 0 0 1 60 0v20"
                      stroke="url(#metal)"
                      strokeWidth="15"
                      fill="none"
                    />
                    <path
                      d="M214 201q0-32 32-36"
                      fill="none"
                      stroke="#fff"
                      opacity=".64"
                      strokeWidth="3"
                    />
                    <rect
                      x="193"
                      y="199"
                      width="110"
                      height="78"
                      rx="19"
                      fill="url(#lock)"
                      stroke="#699783"
                      strokeWidth="2"
                    />
                    <path
                      d="M202 207q4-5 12-5h65"
                      fill="none"
                      stroke="#abdfc5"
                      strokeWidth="2"
                    />
                    <path
                      id="hole"
                      fill="#69ffa6"
                      d="M243 239a11 11 0 1 1 10 0l4 15h-18Z"
                    />
                    <use href="#hole" filter="url(#soft)" opacity=".6" />
                  </g>
                )}
              </g>
              <g fill="url(#hand)">
                <ellipse
                  className="paw left-paw"
                  cx="186"
                  cy="228"
                  rx="31"
                  ry="21"
                />
                <ellipse
                  className="paw right-paw"
                  cx="309"
                  cy="203"
                  rx="28"
                  ry="20"
                />
              </g>
            </g>
          </g>
        </g>
      </svg>

      {(success || burned || party) && (
        <div className="sparkles" aria-hidden="true">
          {Array.from({ length: 16 }, (_, i) => (
            <i key={i} style={{ rotate: i * 22.5 + "deg" }} />
          ))}
        </div>
      )}
    </div>
  );
});
export const Atmosphere = memo(function Atmosphere() {
  return (
    <div className="atmosphere" aria-hidden="true">
      {Array.from({ length: 26 }, (_, i) => (
        <i
          key={i}
          style={{
            left: ((i * 37) % 100) + "%",
            top: ((i * 61) % 100) + "%",
            animationDuration: 12 + (i % 9) + "s",
            animationDelay: -i * 3 + "s",
          }}
        />
      ))}
    </div>
  );
});
