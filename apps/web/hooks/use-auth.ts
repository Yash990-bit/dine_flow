"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { fetchCurrentUser } from "@/lib/auth/api";
import { ApiClientError } from "@/lib/api/client";
import type { AuthMeResponse } from "@/types/auth";

export function useAuth(redirectToLogin = true) {
  const router = useRouter();
  const [data, setData] = useState<AuthMeResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        setIsLoading(true);
        const me = await fetchCurrentUser(controller.signal);
        setData(me);
        setError(null);
      } catch (err) {
        if (controller.signal.aborted) return;
        if (err instanceof ApiClientError && err.status === 401) {
          if (redirectToLogin) {
            router.replace("/login");
          }
          return;
        }
        setError(
          err instanceof Error ? err.message : "Failed to verify session.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    void load();
    return () => controller.abort();
  }, [redirectToLogin, router]);

  return { data, isLoading, error };
}
