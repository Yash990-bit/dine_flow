"use client";

export function AuthCardWatercolor() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/watercolor-bg.jpg"
        alt=""
        className="animate-watercolor-drift h-full w-full object-cover opacity-40 mix-blend-multiply [filter:hue-rotate(-14deg)_saturate(1.55)_contrast(1.05)]"
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 76% 72% at 50% 46%, rgba(255, 253, 248, 0.86) 0%, rgba(255, 253, 248, 0.56) 62%, rgba(231, 169, 109, 0.24) 100%)",
        }}
      />
    </div>
  );
}
