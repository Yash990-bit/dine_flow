import { z } from "zod";

export const menuSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Menu name must be at least 2 characters")
    .max(120),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  currency: z
    .string()
    .trim()
    .length(3, "3-letter currency code required")
    .transform((v) => v.toUpperCase()),
});

export const categorySchema = z.object({
  name: z.string().trim().min(1, "Category name is required").max(120),
  description: z.string().trim().max(500).optional().or(z.literal("")),
});

export const itemSchema = z.object({
  category_id: z.string().uuid("Select a category"),
  name: z.string().trim().min(1, "Item name is required").max(160),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  price: z
    .string()
    .trim()
    .regex(/^\d+(\.\d{1,2})?$/, "Enter a valid non-negative price (e.g. 220.00)"),
  dietary_label: z.enum([
    "vegetarian",
    "non_vegetarian",
    "vegan",
    "gluten_free",
    "unknown",
  ]),
  is_available: z.boolean(),
});

export const variantSchema = z.object({
  name: z.string().trim().min(1, "Variant name is required").max(100),
  price: z
    .string()
    .trim()
    .regex(/^\d+(\.\d{1,2})?$/, "Enter a valid non-negative price"),
});

export type MenuFormInput = z.infer<typeof menuSchema>;
export type CategoryFormInput = z.infer<typeof categorySchema>;
export type ItemFormInput = z.infer<typeof itemSchema>;
export type VariantFormInput = z.infer<typeof variantSchema>;
