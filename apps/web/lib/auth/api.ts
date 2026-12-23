import { apiFetch } from "@/lib/api/client";
import type { LoginInput, RegisterInput } from "@/lib/auth/schemas";
import type { AuthMeResponse, User } from "@/types/auth";

export async function registerUser(input: RegisterInput): Promise<User> {
  return apiFetch<User>("/auth/register", {
    method: "POST",
    body: input,
  });
}

export async function loginUser(input: LoginInput): Promise<User> {
  return apiFetch<User>("/auth/login", {
    method: "POST",
    body: input,
  });
}

export async function logoutUser(): Promise<void> {
  return apiFetch<void>("/auth/logout", {
    method: "POST",
  });
}

export async function fetchCurrentUser(
  signal?: AbortSignal,
): Promise<AuthMeResponse> {
  return apiFetch<AuthMeResponse>("/auth/me", {
    method: "GET",
    signal,
  });
}
