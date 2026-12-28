import Link from "next/link";
import {
  ArrowRight,
  Bot,
  Database,
  ScanLine,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { LandingNavbar } from "@/components/layout/landing-navbar";
import { HeroFloatingTiles } from "@/components/layout/hero-floating-tiles";

const CAPABILITIES = [
  {
    icon: ScanLine,
    title: "Multimodal menu digitization",
    description:
      "Upload menu photographs or PDFs and extract structured categories, dishes, prices, and variants without invented fields.",
  },
  {
    icon: Bot,
    title: "Stateful LangGraph + MCP agent",
    description:
      "Compare extracted items against existing menus, flag duplicates, and route every write through explicit human approval.",
  },
  {
    icon: Database,
    title: "Tenant-isolated operations",
    description:
      "Manage multiple restaurants, role-based staff memberships, and PostgreSQL-backed menu catalogs from one workspace.",
  },
  {
    icon: ShieldCheck,
    title: "Human-in-the-loop safety",
    description:
      "AI drafts never touch your live menu until an authorized owner or manager reviews and approves the exact diff.",
  },
];

export default function LandingPage() {
  return (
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
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link href="/register">
                <Button
                  size="lg"
                  className="h-11 rounded-xl bg-foreground px-6 text-background hover:bg-foreground/90"
                >
                  Create owner account
                  <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                </Button>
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

        <section id="capabilities" className="border-t bg-muted/40 py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mb-10 max-w-2xl">
              <h2 className="text-2xl font-semibold tracking-tight">
                Engineered for real restaurant operations
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Every workflow pairs deterministic backend enforcement with
                human-supervised AI assistance.
              </p>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              {CAPABILITIES.map((cap) => {
                const Icon = cap.icon;
                return (
                  <div
                    key={cap.title}
                    className="rounded-xl border bg-card p-6"
                  >
                    <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary">
                      <Icon className="h-4 w-4" strokeWidth={1.5} />
                    </div>
                    <h3 className="text-base font-medium">{cap.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                      {cap.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
