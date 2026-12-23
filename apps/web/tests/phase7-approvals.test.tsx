import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ApprovalsPage from "@/app/(dashboard)/approvals/page";

vi.mock("@/hooks/use-active-restaurant", () => ({
  useActiveRestaurant: () => ({
    restaurants: [
      {
        id: "11111111-1111-4111-8111-111111111111",
        name: "Spice Route",
        currency: "INR",
        role: "OWNER",
      },
    ],
    activeRestaurant: {
      id: "11111111-1111-4111-8111-111111111111",
      name: "Spice Route",
      currency: "INR",
      role: "OWNER",
    },
    isLoading: false,
    error: null,
    selectRestaurant: vi.fn(),
    refreshRestaurants: vi.fn(),
  }),
}));

vi.mock("@/lib/approval/api", () => ({
  listApprovals: vi.fn(async () => ({
    items: [
      {
        id: "22222222-2222-4222-8222-222222222222",
        restaurant_id: "11111111-1111-4111-8111-111111111111",
        conversation_id: "33333333-3333-4333-8333-333333333333",
        execution_id: "44444444-4444-4444-8444-444444444444",
        requester_user_id: "55555555-5555-4555-8555-555555555555",
        approved_by_user_id: null,
        operation_type: "update_menu_item",
        mcp_tool_name: "update_menu_item",
        target_entity_type: "menu_item",
        target_entity_id: "66666666-6666-4666-8666-666666666666",
        human_readable_summary: "Update Paneer Tikka price from INR 220.00 to INR 250.00",
        reason: "Update price",
        risk_level: "medium",
        required_permission: "MANAGER",
        current_values: { price: "220.00" },
        proposed_values: { price: "250.00" },
        status: "PENDING",
        rejection_reason: null,
        approval_expires_at: "2026-12-24T00:00:00Z",
        decision_at: null,
        executed_at: null,
        execution_result: null,
        failure_reason: null,
        created_at: "2026-12-23T20:00:00Z",
        updated_at: "2026-12-23T20:00:00Z",
      },
    ],
    meta: { page: 1, page_size: 30, total: 1, total_pages: 1 },
  })),
}));

describe("ApprovalsPage", () => {
  it("renders pending approval summary and Review & Decide link", async () => {
    render(<ApprovalsPage />);
    expect(
      await screen.findByText(/Update Paneer Tikka price from INR 220\.00 to INR 250\.00/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Review & Decide/i }),
    ).toHaveAttribute("href", "/approvals/22222222-2222-4222-8222-222222222222");
  });
});
