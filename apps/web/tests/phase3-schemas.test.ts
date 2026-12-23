import { describe, expect, it } from "vitest";
import { itemSchema, menuSchema } from "@/lib/menu/schemas";
import { restaurantSchema } from "@/lib/restaurant/schemas";
import { formatPrice } from "@/lib/utils/format-currency";

describe("Phase 3 validation schemas and formatters", () => {
  it("validates restaurant onboarding input and uppercases currency", () => {
    const res = restaurantSchema.safeParse({
      name: "Spice Route",
      currency: "inr",
      timezone: "Asia/Kolkata",
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.currency).toBe("INR");
    }
  });

  it("rejects negative prices in menu item schema", () => {
    const res = itemSchema.safeParse({
      category_id: "11111111-1111-4111-8111-111111111111",
      name: "Paneer Tikka",
      price: "-50.00",
      dietary_label: "vegetarian",
      is_available: true,
    });
    expect(res.success).toBe(false);
  });

  it("validates menu schema and currency formatting", () => {
    const menu = menuSchema.safeParse({
      name: "Lunch Menu",
      currency: "inr",
    });
    expect(menu.success).toBe(true);
    expect(formatPrice("220.00", "INR")).toContain("220.00");
  });
});
