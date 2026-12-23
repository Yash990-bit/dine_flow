import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import DashboardPage from "@/app/(dashboard)/dashboard/page";

vi.mock("@/hooks/use-active-restaurant", () => ({
  useActiveRestaurant: () => ({
    restaurants: [],
    activeRestaurant: null,
    isLoading: false,
    error: null,
    selectRestaurant: vi.fn(),
    refreshRestaurants: vi.fn(),
  }),
}));

describe("DashboardPage empty state", () => {
  it("renders onboarding CTA when user has no restaurants", () => {
    render(<DashboardPage />);
    expect(
      screen.getByText(/Create your first restaurant/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Onboard restaurant/i }),
    ).toHaveAttribute("href", "/onboarding");
  });
});
