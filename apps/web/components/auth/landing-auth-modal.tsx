"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { LoginForm, RegisterForm } from "@/components/auth/auth-forms";
import { AuthCardWatercolor } from "@/components/auth/auth-card-watercolor";
import { fetchCurrentUser } from "@/lib/auth/api";

type AuthMode = "login" | "register" | null;

const WORKSPACE_ROUTES = [
  "/dashboard",
  "/menu-import",
  "/menus",
  "/approvals",
  "/assistant",
  "/analytics",
  "/settings",
];

function isWorkspaceHref(href: string | null): href is string {
  if (!href) return false;
  return WORKSPACE_ROUTES.some(
    (route) => href === route || href.startsWith(`${route}/`),
  );
}

export function LandingAuthModalProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<AuthMode>(null);
  const [visible, setVisible] = useState(false);
  const [contentVisible, setContentVisible] = useState(true);
  const [originY, setOriginY] = useState<number | null>(null);
  const [pendingRedirect, setPendingRedirect] = useState<string | null>(null);
  const checkingRef = useRef(false);
  const switchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!mode) {
      setVisible(false);
      return;
    }
    setOriginY(window.scrollY + window.innerHeight / 2);
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setVisible(true));
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeModal();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mode]);

  const closeModal = () => {
    if (switchTimerRef.current) {
      clearTimeout(switchTimerRef.current);
      switchTimerRef.current = null;
    }
    setVisible(false);
    setTimeout(() => {
      setMode(null);
      setContentVisible(true);
      setPendingRedirect(null);
    }, 480);
  };

  const switchMode = (nextMode: "login" | "register") => {
    if (mode === nextMode) return;
    if (switchTimerRef.current) {
      clearTimeout(switchTimerRef.current);
    }
    setContentVisible(false);
    switchTimerRef.current = setTimeout(() => {
      setMode(nextMode);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setContentVisible(true);
        });
      });
    }, 220);
  };

  const handleWorkspaceClick = async (href: string) => {
    if (checkingRef.current) return;
    checkingRef.current = true;
    try {
      await fetchCurrentUser();
      window.location.assign(href);
    } catch {
      setPendingRedirect(href);
      setMode("login");
    } finally {
      checkingRef.current = false;
    }
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    const target = e.target as HTMLElement | null;
    const anchor = target?.closest("a");
    if (!anchor) return;
    const href = anchor.getAttribute("href");
    if (href === "/login") {
      e.preventDefault();
      setPendingRedirect(null);
      setMode("login");
    } else if (href === "/register") {
      e.preventDefault();
      setPendingRedirect(null);
      setMode("register");
    } else if (isWorkspaceHref(href)) {
      e.preventDefault();
      void handleWorkspaceClick(href);
    }
  };

  const isOpen = Boolean(mode && visible);

  return (
    <div onClickCapture={handleClickCapture} className="relative overflow-x-clip">
      {/* Website background smoothly recedes around the current viewport center */}
      <div
        style={
          originY !== null ? { transformOrigin: `50% ${originY}px` } : undefined
        }
        className={`transition-[transform,opacity] duration-[680ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${
          isOpen ? "scale-[0.975] opacity-85" : "scale-100 opacity-100"
        }`}
      >
        {children}
      </div>

      {mode && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={mode === "login" ? "Sign in to DineFlow AI" : "Create your account"}
          className={`fixed inset-0 z-50 flex items-center justify-center p-4 transition-[opacity,background-color,backdrop-filter] duration-[520ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isOpen
              ? "bg-foreground/25 backdrop-blur-[6px] opacity-100"
              : "bg-foreground/0 backdrop-blur-0 opacity-0"
          }`}
          onClick={closeModal}
        >
          <div
            className={`relative w-full max-w-md overflow-hidden rounded-2xl border border-border bg-[#FFFEFC] p-6 shadow-[0_28px_70px_rgba(31,27,22,0.22)] transition-[transform,opacity] duration-[580ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform sm:p-7 ${
              isOpen
                ? "translate-y-0 scale-100 opacity-100"
                : "translate-y-6 scale-[0.96] opacity-0"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <AuthCardWatercolor />

            <button
              type="button"
              onClick={closeModal}
              aria-label="Close modal"
              className="absolute right-4 top-4 z-10 inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary/80 hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="relative z-10 mb-5 flex items-center gap-2.5 pr-8">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo-mark.png"
                alt=""
                className="h-5 w-auto object-contain"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/wordmark.png"
                alt="DineFlow AI"
                className="h-3.5 w-auto object-contain"
              />
            </div>

            <div
              key={mode}
              className={`relative z-10 transition-[opacity,transform] duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                contentVisible
                  ? "translate-y-0 opacity-100"
                  : "translate-y-2 opacity-0"
              }`}
            >
              <div className="mb-5">
                <h2 className="font-serif text-2xl font-medium tracking-tight text-foreground">
                  {mode === "login" ? "Sign in to DineFlow AI" : "Create your account"}
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {mode === "login"
                    ? "Enter your credentials to access your restaurant workspace."
                    : "Start managing your restaurants and AI menu workflows on DineFlow AI."}
                </p>
              </div>

              {mode === "login" ? (
                <LoginForm
                  onSuccess={closeModal}
                  onSwitchMode={() => switchMode("register")}
                  redirectTo={pendingRedirect ?? "/dashboard"}
                />
              ) : (
                <RegisterForm
                  onSuccess={closeModal}
                  onSwitchMode={() => switchMode("login")}
                  redirectTo={pendingRedirect ?? "/dashboard"}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
