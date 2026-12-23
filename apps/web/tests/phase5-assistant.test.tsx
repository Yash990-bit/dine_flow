import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import AssistantPage from "@/app/(dashboard)/assistant/page";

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

describe("AssistantPage", () => {
  it("renders assistant heading and quick operation prompts", () => {
    render(<AssistantPage />);
    expect(
      screen.getByText(/Restaurant Operations AI Assistant/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: /Show my restaurant's available menu items\./i,
      }),
    ).toBeInTheDocument();
  });
});
