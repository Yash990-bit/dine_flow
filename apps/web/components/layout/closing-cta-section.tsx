"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

type ScenePhase =
  | "photo"
  | "photo_note"
  | "pdf"
  | "pdf_note"
  | "pass_clear"
  | "verified_in"
  | "match_card"
  | "connector_draw"
  | "popup_peek";

function WatercolorWashBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute -inset-12 [mask-image:radial-gradient(ellipse_70%_68%_at_50%_52%,#000_42%,transparent_86%)]"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/watercolor-bg.jpg"
        alt=""
        className="animate-watercolor-drift h-full w-full object-cover opacity-100 mix-blend-multiply [filter:hue-rotate(-14deg)_saturate(1.68)_contrast(1.08)]"
      />
      <div
        className="animate-watercolor-drift absolute inset-0 opacity-95"
        style={{
          background:
            "radial-gradient(ellipse 72% 68% at 52% 52%, rgba(231, 169, 109, 0.74) 0%, rgba(213, 138, 79, 0.56) 44%, rgba(184, 74, 20, 0.30) 68%, transparent 86%)",
        }}
      />
      <div
        className="absolute inset-0 opacity-40 mix-blend-color"
        style={{ backgroundColor: "hsl(var(--primary))" }}
      />
    </div>
  );
}

export function ClosingCtaSection() {
  const [phase, setPhase] = useState<ScenePhase>("photo");
  const [hoveredVerified, setHoveredVerified] = useState(false);

  useEffect(() => {
    let timers: ReturnType<typeof setTimeout>[] = [];

    const runCycle = () => {
      timers.forEach(clearTimeout);
      timers = [];
      setPhase("photo");
      timers.push(setTimeout(() => setPhase("photo_note"), 1800));
      timers.push(setTimeout(() => setPhase("pdf"), 4300));
      timers.push(setTimeout(() => setPhase("pdf_note"), 6200));
      timers.push(setTimeout(() => setPhase("pass_clear"), 8800));
      timers.push(setTimeout(() => setPhase("verified_in"), 9800));
      timers.push(setTimeout(() => setPhase("match_card"), 12200));
      timers.push(setTimeout(() => setPhase("connector_draw"), 13400));
      timers.push(setTimeout(() => setPhase("popup_peek"), 15200));
      timers.push(setTimeout(() => setPhase("connector_draw"), 18000));
    };

    runCycle();
    const loop = setInterval(runCycle, 19800);
    return () => {
      clearInterval(loop);
      timers.forEach(clearTimeout);
    };
  }, []);

  const activeSource: 1 | 2 | 3 | 0 =
    phase === "photo" || phase === "photo_note"
      ? 1
      : phase === "pdf" || phase === "pdf_note"
        ? 2
        : phase === "pass_clear"
          ? 0
          : 3;

  const showFloorNote = phase === "photo_note" || phase === "pdf_note";
  const floorNoteText =
    phase === "photo_note" ? "missing price" : "price mismatch";

  const isMatched =
    phase === "match_card" ||
    phase === "connector_draw" ||
    phase === "popup_peek";

  const showConnector = phase === "connector_draw" || phase === "popup_peek";
  const showPopup =
    (activeSource === 3 && hoveredVerified) || phase === "popup_peek";

  return (
    <section className="pb-16 pt-6 sm:pb-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="relative grid items-center gap-10 overflow-hidden rounded-3xl border border-border/80 bg-[#FAF9F6] p-8 shadow-[0_12px_36px_rgba(31,27,22,0.04)] sm:p-12 lg:grid-cols-12">
          {/* Left: Closing CTA Copy */}
          <div className="relative z-10 lg:col-span-6">
            <p className="text-xs font-medium text-primary">Owner sign-off</p>
            <h2 className="mt-2 font-serif text-3xl tracking-tight text-foreground sm:text-4xl">
              Ready to digitize your first menu?
            </h2>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground sm:text-base">
              DineFlow filters out missing prices and duplicates automatically—so
              only clean, verified dishes reach your live menu.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-4">
              <Link href="/register" className="group relative inline-block shrink-0">
                <span
                  aria-hidden="true"
                  className="absolute inset-0 rounded-xl border border-foreground bg-primary opacity-0 transition-[transform,opacity] duration-200 ease-out group-hover:translate-x-1.5 group-hover:translate-y-1.5 group-hover:opacity-100 group-active:translate-x-0 group-active:translate-y-0"
                />
                <span className="relative inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-foreground bg-foreground px-6 text-sm font-medium text-background transition-transform duration-200 ease-out group-hover:-translate-x-0.5 group-hover:-translate-y-0.5 group-active:translate-x-0 group-active:translate-y-0">
                  Start your workspace
                  <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                </span>
              </Link>

              <Link
                href="/login"
                className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                Sign in
              </Link>
            </div>
          </div>

          {/* Right: Crystal-Clear Isometric Menu Digitization Story */}
          <div className="relative z-10 flex flex-col items-center lg:col-span-6">
            <div className="relative w-full max-w-[490px]">
              {/* Drifting Watercolor Backdrop */}
              <WatercolorWashBackdrop />

              {/* Floating Verified Popup Card */}
              <div
                id="dineflow-verified-card"
                role="status"
                className={`absolute right-2 top-2 z-20 w-[238px] rounded-[14px] border border-black/5 bg-[#FFFEFC] px-4 py-3.5 shadow-[0_12px_36px_rgba(90,50,15,0.12)] transition-all duration-250 ease-out ${
                  showPopup
                    ? "translate-y-0 opacity-100"
                    : "pointer-events-none translate-y-1.5 opacity-0"
                }`}
              >
                <p className="text-[11px] text-[#736E68]">verified draft</p>
                <div className="mt-0.5 flex items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-[#1E1D1B]">
                    Dinner Menu
                  </h4>
                  <span className="whitespace-nowrap rounded-full bg-[#1E1D1B] px-2.5 py-0.5 text-[10px] font-medium text-white">
                    Strong match
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-[#736E68]">
                  18 dishes · INR
                </p>
                <p className="mt-2.5 font-serif text-[13px] italic leading-snug text-[#2B2623]">
                  All prices &amp; labels verified.
                </p>
              </div>

              <svg
                viewBox="0 0 460 320"
                className="relative z-10 h-auto w-full text-[#2B2623]"
                fill="none"
              >
                {/* Set-Aside Stack on Floor (bottom-left) */}
                <g>
                  <polygon
                    points="56,236 92,218 122,233 86,251"
                    fill="#FAF9F6"
                    stroke="currentColor"
                    strokeWidth="1.3"
                  />
                  <polygon
                    points="56,229 92,211 122,226 86,244"
                    fill="#FAF9F6"
                    stroke="currentColor"
                    strokeWidth="1.3"
                  />
                  <polygon
                    points="56,222 92,204 122,219 86,237"
                    fill="#FAF9F6"
                    stroke="currentColor"
                    strokeWidth="1.3"
                  />
                </g>

                {/* Falling Rejected Sheet Animation */}
                {phase === "photo_note" && (
                  <g key="drop-photo" className="animate-drop-to-stack">
                    <polygon
                      points="146,148 180,130 210,145 176,163"
                      fill="#FFFFFF"
                      stroke="currentColor"
                      strokeWidth="1.3"
                    />
                    <line x1="160" y1="146" x2="184" y2="134" stroke="currentColor" strokeWidth="0.9" opacity="0.55" />
                  </g>
                )}

                {phase === "pdf_note" && (
                  <g key="drop-pdf" className="animate-drop-to-stack">
                    <polygon
                      points="146,146 180,128 210,143 176,161"
                      fill="#FFFFFF"
                      stroke="currentColor"
                      strokeWidth="1.3"
                    />
                    <polygon
                      points="146,140 180,122 210,137 176,155"
                      fill="#FAF9F6"
                      stroke="currentColor"
                      strokeWidth="1.3"
                    />
                  </g>
                )}

                {/* Rejection reason badge over floor stack */}
                <text
                  x="48"
                  y="192"
                  className="fill-primary font-serif text-[13px] font-medium italic transition-all duration-400"
                  style={{
                    opacity: showFloorNote ? 1 : 0,
                    transform: showFloorNote ? "translateY(0px)" : "translateY(-6px)",
                  }}
                >
                  ✕ {floorNoteText}
                </text>

                {/* Isometric Pass Table */}
                <g stroke="currentColor" strokeWidth="1.45" strokeLinejoin="round">
                  <line x1="115" y1="168" x2="115" y2="255" />
                  <line x1="262" y1="242" x2="262" y2="306" />
                  <line x1="358" y1="194" x2="358" y2="274" />
                  <line x1="201" y1="124" x2="201" y2="200" />
                  <polygon
                    points="112,164 202,118 362,193 262,239"
                    fill="#FFFFFF"
                  />
                </g>

                {/* Left Source Slot (1: Photo Menu | 2: Old PDF | 3: Verified Menu) */}
                {activeSource === 1 && (
                  <g stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round">
                    <polygon points="132,148 168,130 168,88 132,106" fill="#FFFFFF" />
                    <polygon points="168,130 188,140 188,98 168,88" fill="#FAF9F6" />
                    <line x1="138" y1="115" x2="160" y2="104" strokeWidth="1" opacity="0.6" />
                    <line x1="138" y1="125" x2="156" y2="116" strokeWidth="1" opacity="0.6" />
                  </g>
                )}

                {activeSource === 2 && (
                  <g key="src-pdf" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round">
                    <polygon points="132,152 170,133 194,145 156,164" fill="#FFFFFF" className="animate-stroke-draw" />
                    <polygon points="132,144 170,125 194,137 156,156" fill="#FFFFFF" className="animate-stroke-draw" />
                    <polygon points="132,136 170,117 194,129 156,148" fill="#FAF9F6" className="animate-stroke-draw" />
                  </g>
                )}

                {activeSource === 3 && (
                  <g key="src-verified" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round">
                    <ellipse cx="162" cy="146" rx="28" ry="14" fill="#FFFFFF" className="animate-stroke-draw" />
                    <path d="M 136 144 C 136 112, 188 112, 188 144 Z" fill="#FCEAE2" className="animate-stroke-draw" />
                    <circle cx="162" cy="116" r="4" fill="#FFFFFF" className="animate-stroke-draw" />
                  </g>
                )}

                {/* Connector Line to Live Menu */}
                <path
                  d="M 188 156 L 210 167 M 266 186 L 284 195"
                  stroke="hsl(var(--primary))"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeDasharray="90"
                  strokeDashoffset={showConnector ? 0 : 90}
                  style={{ transition: "stroke-dashoffset 1400ms ease" }}
                />

                {/* Center Approval Sheet */}
                <g
                  style={{
                    opacity: activeSource !== 0 ? 1 : 0,
                    transition: "opacity 200ms ease",
                  }}
                >
                  <polygon
                    points="204,174 240,156 276,174 240,192"
                    fill={isMatched ? "#F4C3AB" : "#FFFFFF"}
                    stroke={isMatched ? "hsl(var(--primary))" : "currentColor"}
                    strokeWidth="1.3"
                    style={{ transition: "fill 400ms ease, stroke 400ms ease" }}
                  />
                  <g
                    stroke="currentColor"
                    strokeWidth="0.9"
                    style={{
                      opacity: isMatched ? 0 : 0.45,
                      transition: "opacity 200ms ease",
                    }}
                  >
                    <line x1="218" y1="172" x2="242" y2="160" />
                    <line x1="226" y1="177" x2="250" y2="165" />
                    <line x1="234" y1="182" x2="258" y2="170" />
                  </g>
                  {isMatched && (
                    <text
                      x="240"
                      y="177"
                      textAnchor="middle"
                      transform="rotate(-14 240 174)"
                      className="animate-reveal-ltr fill-[#1f1b16] font-serif text-[10px] font-semibold italic"
                    >
                      approved
                    </text>
                  )}
                </g>

                {/* Right Side: Live Menu Tablet */}
                <g stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round">
                  <polygon points="282,208 328,185 344,193 298,216" fill="#E4D6C1" />
                  <polygon
                    points="284,200 334,175 334,123 284,148"
                    fill={isMatched ? "#FCEAE2" : "#FFFFFF"}
                    style={{ transition: "fill 400ms ease" }}
                  />
                  <polygon points="284,148 334,123 340,126 290,151" fill="#FFFFFF" />
                  <line x1="292" y1="156" x2="326" y2="139" strokeWidth="1.1" opacity="0.7" />
                  <line x1="292" y1="166" x2="322" y2="151" strokeWidth="1.1" opacity="0.55" />
                  <line x1="292" y1="176" x2="324" y2="160" strokeWidth="1.1" opacity="0.55" />
                  <circle
                    cx="326"
                    cy="135"
                    r="3"
                    fill={isMatched ? "#16A34A" : "#D6CFC7"}
                    stroke="none"
                  />
                </g>

                {/* Coffee Cup + Steam */}
                <g stroke="currentColor" strokeWidth="1.2">
                  <ellipse cx="264" cy="146" rx="6.5" ry="3.5" fill="#FFFFFF" />
                  <path d="M 257.5 146 L 258.5 155 C 260.5 158, 267.5 158, 269.5 155 L 270.5 146" fill="#FFFFFF" />
                  <path d="M 262 136 Q 260 130 264 126" className="animate-steam-rise" />
                  <path
                    d="M 267 137 Q 269 131 265 127"
                    className="animate-steam-rise"
                    style={{ "--steam-delay": "0.9s" } as React.CSSProperties}
                  />
                </g>
              </svg>

              {/* Accessible hover/click button over the verified cloche */}
              {activeSource === 3 && (
                <button
                  type="button"
                  aria-expanded={showPopup}
                  aria-controls="dineflow-verified-card"
                  aria-label="Verified menu draft: why this one fits"
                  onMouseEnter={() => setHoveredVerified(true)}
                  onMouseLeave={() => setHoveredVerified(false)}
                  onFocus={() => setHoveredVerified(true)}
                  onBlur={() => setHoveredVerified(false)}
                  onClick={() => setHoveredVerified((prev) => !prev)}
                  className="absolute left-[26%] top-[30%] z-20 h-[28%] w-[22%] cursor-pointer rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
