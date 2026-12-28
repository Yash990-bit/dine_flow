import Link from "next/link";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Database,
  ScanLine,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";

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

const PREVIEW_ITEMS = [
  { name: "Paneer Tikka", category: "Starters", price: "250.00 INR", status: "Approved" },
  { name: "Dal Makhani", category: "Mains", price: "320.00 INR", status: "Verified" },
  { name: "Butter Naan", category: "Breads", price: "65.00 INR", status: "Verified" },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border/80">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.png"
              alt="DineFlow AI"
              className="h-7 w-7 rounded-md object-cover"
            />
            <span className="text-base font-semibold tracking-tight">
              DineFlow AI
            </span>
          </Link>
          <div className="flex items-center gap-5">
            <Link
              href="/login"
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              Sign in
            </Link>
            <Link href="/register">
              <Button size="sm">Get started</Button>
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-24">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-6">
              <p className="text-xs font-medium text-primary">
                The Intelligent Operating System for Restaurants
              </p>
              <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
                Turn physical menus into structured, verified restaurant operations
              </h1>
              <p className="text-base leading-relaxed text-muted-foreground sm:text-lg">
                DineFlow AI combines multimodal Vision extraction, stateful
                LangGraph workflows, and multi-tenant PostgreSQL controls so
                restaurant teams digitize, organize, and govern menus in minutes.
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Link href="/register">
                  <Button size="lg">
                    Create owner account
                    <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                  </Button>
                </Link>
                <Link
                  href="/login"
                  className="px-2 py-2 text-sm font-medium text-foreground underline-offset-4 hover:underline"
                >
                  Sign in to workspace
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-2xl border bg-secondary/70 p-3">
                <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
                  <div className="h-1.5 w-full bg-primary" aria-hidden="true" />
                  <div className="p-5">
                    <div className="flex items-center justify-between border-b pb-3">
                      <div>
                        <p className="text-sm font-medium">Menu extraction draft</p>
                        <p className="text-xs text-muted-foreground">
                          Bistro Kitchen · 3 items ready for review
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-primary/25 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
                        <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                        Owner approval
                      </span>
                    </div>

                    <div className="mt-3 divide-y">
                      {PREVIEW_ITEMS.map((item) => (
                        <div
                          key={item.name}
                          className="flex items-center justify-between py-3 text-sm"
                        >
                          <div>
                            <p className="font-medium">{item.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {item.category}
                            </p>
                          </div>
                          <div className="flex items-center gap-4">
                            <span className="font-mono text-xs font-medium tabular-nums text-foreground">
                              {item.price}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800">
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" strokeWidth={1.5} />
                              {item.status}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="border-t bg-muted/40 py-16">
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
