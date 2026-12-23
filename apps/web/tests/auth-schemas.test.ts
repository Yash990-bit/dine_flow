import { describe, expect, it } from "vitest";
import { loginSchema, registerSchema } from "@/lib/auth/schemas";

describe("auth validation schemas", () => {
  it("accepts valid registration input", () => {
    const parsed = registerSchema.safeParse({
      full_name: "Aarav Mehta",
      email: "owner@dineflow.ai",
      password: "StrongPassword123!",
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects short password on registration", () => {
    const parsed = registerSchema.safeParse({
      full_name: "Aarav Mehta",
      email: "owner@dineflow.ai",
      password: "short",
    });
    expect(parsed.success).toBe(false);
  });

  it("rejects invalid email on login", () => {
    const parsed = loginSchema.safeParse({
      email: "not-an-email",
      password: "secret",
    });
    expect(parsed.success).toBe(false);
  });
});
