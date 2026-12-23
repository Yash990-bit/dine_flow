import { z } from "zod";

export const restaurantSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Restaurant name must be at least 2 characters")
    .max(150),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  cuisine_type: z.string().trim().max(80).optional().or(z.literal("")),
  email: z
    .string()
    .trim()
    .email("Enter a valid email")
    .optional()
    .or(z.literal("")),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  address_line1: z.string().trim().max(255).optional().or(z.literal("")),
  city: z.string().trim().max(100).optional().or(z.literal("")),
  state: z.string().trim().max(100).optional().or(z.literal("")),
  postal_code: z.string().trim().max(30).optional().or(z.literal("")),
  country: z.string().trim().max(80).optional().or(z.literal("")),
  currency: z
    .string()
    .trim()
    .length(3, "Use a 3-letter currency code (e.g. USD, INR)")
    .transform((v) => v.toUpperCase()),
  timezone: z.string().trim().min(1, "Timezone is required").max(64),
});

export type RestaurantFormInput = z.infer<typeof restaurantSchema>;
