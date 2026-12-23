"use client";

import { AppShell } from "@/components/layout/app-shell";
import { StatusCard } from "@/components/shared/status-card";
import { ActiveRestaurantProvider } from "@/hooks/use-active-restaurant";
import { useAuth } from "@/hooks/use-auth";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { data, isLoading, error } = useAuth(true);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/30">
        <p className="text-sm text-muted-foreground">
          Verifying workspace session...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <StatusCard
        title="Session verification failed"
        description={error}
        actionHref="/login"
        actionLabel="Go to sign in"
      />
    );
  }

  if (!data) {
    return null;
  }

  return (
    <ActiveRestaurantProvider>
      <AppShell auth={data}>{children}</AppShell>
    </ActiveRestaurantProvider>
  );
}
