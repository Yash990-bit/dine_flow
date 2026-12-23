export type MembershipRole = "OWNER" | "MANAGER" | "STAFF";

export interface User {
  id: string;
  email: string;
  full_name: string;
  is_active: boolean;
  created_at: string;
}

export interface MembershipSummary {
  restaurant_id: string;
  restaurant_name: string;
  restaurant_slug: string;
  role: MembershipRole;
}

export interface AuthMeResponse {
  user: User;
  memberships: MembershipSummary[];
}

export interface ApiErrorDetail {
  code: string;
  message: string;
  details?: unknown;
}
