"use client";

import { useEffect, useState } from "react";
import {
  BarChart3,
  Bot,
  CheckCircle2,
  ChefHat,
  Cpu,
  Database,
  FileSpreadsheet,
  Flame,
  Layers,
  Receipt,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Store,
  UtensilsCrossed,
  Workflow,
} from "lucide-react";

interface TileDef {
  bg: string;
  fg: string;
  icon: typeof ScanLine;
}

interface SlotDef {
  pos: string;
  rotate: number;
  depth: number;
  items: [TileDef, TileDef];
}

const SLOTS: SlotDef[] = [
  // Left arc (4 app-logo tiles)
  {
    pos: "left-[9%] top-[10%] lg:left-[12%]",
    rotate: -8,
    depth: 12,
    items: [
      { bg: "bg-[#1c1917] border-black/10", fg: "text-white", icon: Layers },
      { bg: "bg-[#15803d] border-[#166534]/20", fg: "text-white", icon: ChefHat },
    ],
  },
  {
    pos: "left-[3%] top-[38%] lg:left-[5%]",
    rotate: 6,
    depth: 9,
    items: [
      { bg: "bg-white border-border", fg: "text-[#c2410c]", icon: ScanLine },
      { bg: "bg-white border-border", fg: "text-[#2563eb]", icon: Workflow },
    ],
  },
  {
    pos: "left-[11%] top-[64%] lg:left-[14%]",
    rotate: -5,
    depth: 14,
    items: [
      { bg: "bg-[#2563eb] border-[#1d4ed8]/20", fg: "text-white", icon: Bot },
      { bg: "bg-[#c2410c] border-[#9a3412]/20", fg: "text-white", icon: UtensilsCrossed },
    ],
  },
  {
    pos: "left-[5%] bottom-[8%] lg:left-[7%]",
    rotate: 8,
    depth: 10,
    items: [
      { bg: "bg-white border-border", fg: "text-[#c2410c]", icon: Flame },
      { bg: "bg-[#1c1917] border-black/10", fg: "text-[#fb923c]", icon: Database },
    ],
  },
  // Right arc (4 app-logo tiles)
  {
    pos: "right-[9%] top-[8%] lg:right-[12%]",
    rotate: 8,
    depth: 12,
    items: [
      { bg: "bg-[#18181b] border-black/10", fg: "text-white", icon: ShieldCheck },
      { bg: "bg-[#0f766e] border-[#115e59]/20", fg: "text-white", icon: Cpu },
    ],
  },
  {
    pos: "right-[14%] top-[34%] lg:right-[17%]",
    rotate: -7,
    depth: 10,
    items: [
      { bg: "bg-[#4f46e5] border-[#4338ca]/20", fg: "text-white", icon: BarChart3 },
      { bg: "bg-white border-border", fg: "text-[#15803d]", icon: CheckCircle2 },
    ],
  },
  {
    pos: "right-[4%] top-[48%] lg:right-[6%]",
    rotate: 5,
    depth: 14,
    items: [
      { bg: "bg-white border-border", fg: "text-[#18181b]", icon: Store },
      { bg: "bg-[#d97706] border-[#b45309]/20", fg: "text-white", icon: FileSpreadsheet },
    ],
  },
  {
    pos: "right-[10%] bottom-[10%] lg:right-[13%]",
    rotate: -6,
    depth: 11,
    items: [
      { bg: "bg-white border-border", fg: "text-[#c2410c]", icon: Sparkles },
      { bg: "bg-[#0f766e] border-[#115e59]/20", fg: "text-white", icon: Receipt },
    ],
  },
];

// Alternating left & right so only one tile transitions at a time
const SEQUENCE = [0, 5, 2, 7, 1, 4, 3, 6];

export function HeroFloatingTiles() {
  const [mouse, setMouse] = useState({ x: 0, y: 0 });
  const [reducedMotion, setReducedMotion] = useState(false);
  const [slotIndices, setSlotIndices] = useState<number[]>(() =>
    SLOTS.map(() => 0),
  );
  const [fadingSlot, setFadingSlot] = useState<number | null>(null);

  useEffect(() => {
    const prefersReduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setReducedMotion(prefersReduced);
    if (prefersReduced) return;

    const onMove = (e: MouseEvent) => {
      const nx = (e.clientX / window.innerWidth - 0.5) * 2;
      const ny = (e.clientY / window.innerHeight - 0.5) * 2;
      setMouse({ x: nx, y: ny });
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    return () => window.removeEventListener("mousemove", onMove);
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    let step = 0;
    let cancelled = false;
    let t1: ReturnType<typeof setTimeout> | undefined;
    let t2: ReturnType<typeof setTimeout> | undefined;

    const runNext = () => {
      if (cancelled) return;
      const targetSlot = SEQUENCE[step % SEQUENCE.length] ?? 0;
      setFadingSlot(targetSlot);

      t1 = setTimeout(() => {
        if (cancelled) return;
        setSlotIndices((prev) =>
          prev.map((val, idx) => (idx === targetSlot ? (val + 1) % 2 : val)),
        );
        setFadingSlot(null);

        t2 = setTimeout(() => {
          if (cancelled) return;
          step += 1;
          runNext();
        }, 2400);
      }, 950);
    };

    const t3 = setTimeout(runNext, 1800);

    return () => {
      cancelled = true;
      if (t1) clearTimeout(t1);
      if (t2) clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [reducedMotion]);

  return (
    <>
      {SLOTS.map((slot, idx) => {
        const activeIndex = slotIndices[idx] ?? 0;
        const tile = slot.items[activeIndex] ?? slot.items[0];
        const Icon = tile.icon;
        const isFading = fadingSlot === idx;
        const tx = reducedMotion ? 0 : mouse.x * slot.depth;
        const ty = reducedMotion ? 0 : mouse.y * slot.depth;

        return (
          <div
            key={idx}
            className={`pointer-events-none absolute hidden select-none transition-transform duration-500 ease-out md:block ${slot.pos}`}
            style={{
              transform: `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotate(${slot.rotate}deg)`,
            }}
            aria-hidden="true"
          >
            <div
              className="animate-hero-float"
              style={
                {
                  "--float-duration": `${5.5 + (idx % 4) * 0.7}s`,
                  "--float-delay": `${-(idx * 0.85)}s`,
                } as React.CSSProperties
              }
            >
              <div
                className={`flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border shadow-[0_14px_34px_rgba(31,27,22,0.10)] transition-[opacity,transform,filter] duration-[900ms] ease-in-out ${tile.bg} ${tile.fg} ${
                  isFading
                    ? "scale-90 opacity-0 blur-[8px]"
                    : "scale-100 opacity-100 blur-0"
                }`}
              >
                <Icon className="h-7 w-7" strokeWidth={1.75} />
              </div>
            </div>
          </div>
        );
      })}
    </>
  );
}
