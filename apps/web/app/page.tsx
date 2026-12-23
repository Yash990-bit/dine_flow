import Link from "next/link";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Database,
  ScanLine,
  ShieldCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const CAPABILITIES = [
  {
    icon: ScanLine,
    title: "Multimodal Menu Digitization",
    description:
      "Upload menu photographs and extract structured categories, dishes, prices, and variants with zero hallucinated data.",
  },
  {
    icon: Bot,
    title: "Stateful LangGraph + MCP Agent",
    description:
      "Compare extracted items against existing menus, flag duplicates, and route every write through explicit human approval.",
  },
  {
    icon: Database,
    title: "Tenant-Isolated Operations",
    description:
      "Manage multiple restaurants, role-based staff memberships, and real-time PostgreSQL-backed menu catalogs.",
  },
  {
    icon: ShieldCheck,
    title: "Human-in-the-Loop Safety",
    description:
      "AI drafts never touch your live menu until an authorized owner or manager reviews and approves the exact diff.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-sm font-bold text-primary-foreground">
              DF
            </div>
            <span className="text-base font-semibold tracking-tight">
              DineFlow AI
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/login">
              <Button variant="ghost" size="sm">
                Sign in
              </Button>
            </Link>
            <Link href="/register">
              <Button size="sm">Get started</Button>
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-28">
          <div className="max-w-3xl space-y-6">
            <Badge variant="outline" className="px-3 py-1 text-xs">
              The Intelligent Operating System for Restaurants
            </Badge>
            <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
              Turn physical menus into structured, verified restaurant operations.
            </h1>
            <p className="text-lg text-muted-foreground">
              DineFlow AI combines multimodal Vision extraction, stateful
              LangGraph workflows, and strict multi-tenant PostgreSQL controls so
              restaurant teams digitize, organize, and govern menus in minutes.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link href="/register">
                <Button size="lg">
                  Create owner account
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/login">
                <Button variant="outline" size="lg">
                  Sign in to workspace
                </Button>
              </Link>
            </div>
          </div>
        </section>

        <section className="border-t bg-muted/30 py-16">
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
                  <Card key={cap.title}>
                    <CardHeader>
                      <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-md bg-primary/10 text-primary">
                        <Icon className="h-5 w-5" />
                      </div>
                      <CardTitle className="text-base">{cap.title}</CardTitle>
                      <CardDescription>{cap.description}</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
                        <span>Backed by FastAPI, PostgreSQL &amp; RBAC</span>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
