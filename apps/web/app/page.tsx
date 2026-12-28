import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { LandingNavbar } from "@/components/layout/landing-navbar";
import { HeroFloatingTiles } from "@/components/layout/hero-floating-tiles";
import { ComparisonSection } from "@/components/layout/comparison-section";
import { FeaturesShowcase } from "@/components/layout/features-showcase";
import { StorytellingSection } from "@/components/layout/storytelling-section";
import { QuestionsShowcase } from "@/components/layout/questions-showcase";
import { TeamRolesSection } from "@/components/layout/team-roles-section";
import { ClosingCtaSection } from "@/components/layout/closing-cta-section";
import { LandingAuthModalProvider } from "@/components/auth/landing-auth-modal";

export default function LandingPage() {
  return (
    <LandingAuthModalProvider>
      <div className="min-h-screen bg-background text-foreground">
      <LandingNavbar />

      <main>
        <section
          id="workflow"
          className="relative mx-auto max-w-6xl overflow-hidden px-4 pb-16 pt-20 sm:px-6 lg:pb-24 lg:pt-28"
        >
          <HeroFloatingTiles />

          <div className="relative z-10 mx-auto max-w-2xl text-center">
            <h1 className="text-4xl font-semibold tracking-[-0.03em] text-foreground sm:text-5xl lg:text-6xl lg:leading-[1.06]">
              Turn physical menus into verified operations.
            </h1>
            <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Upload a menu photo or PDF, edit extracted dishes and prices in
              seconds, and approve every update before it goes live.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <Link href="/register" className="group relative inline-block">
                <span
                  aria-hidden="true"
                  className="absolute inset-0 rounded-xl border border-foreground bg-primary opacity-0 transition-[transform,opacity] duration-200 ease-out group-hover:translate-x-1.5 group-hover:translate-y-1.5 group-hover:opacity-100 group-active:translate-x-0 group-active:translate-y-0"
                />
                <span className="relative inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-foreground bg-foreground px-6 text-sm font-medium text-background transition-transform duration-200 ease-out group-hover:-translate-x-0.5 group-hover:-translate-y-0.5 group-active:translate-x-0 group-active:translate-y-0">
                  Create owner account
                  <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                </span>
              </Link>
              <Link
                href="/login"
                className="inline-flex h-11 items-center justify-center rounded-xl border border-border bg-card px-6 text-sm font-medium text-foreground shadow-[0_1px_2px_rgba(31,27,22,0.05)] transition-colors hover:bg-secondary/70"
              >
                Sign in to workspace
              </Link>
            </div>
          </div>
        </section>

        <ComparisonSection />

        <FeaturesShowcase />

        <StorytellingSection />

        <QuestionsShowcase />

        <TeamRolesSection />

        <ClosingCtaSection />
      </main>

      <footer className="border-t border-border/80 bg-card/80">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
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
              className="h-3 w-auto object-contain"
            />
          </Link>
          <div className="flex items-center gap-6 text-xs text-muted-foreground">
            <Link href="/login" className="hover:text-foreground">
              Log in
            </Link>
            <Link href="/register" className="hover:text-foreground">
              Create account
            </Link>
            <Link href="/dashboard" className="hover:text-foreground">
              Workspace
            </Link>
          </div>
        </div>
      </footer>
      </div>
    </LandingAuthModalProvider>
  );
}
