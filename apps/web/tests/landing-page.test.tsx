import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import LandingPage from "@/app/page";

describe("LandingPage", () => {
  it("renders DineFlow AI product heading and primary actions", () => {
    render(<LandingPage />);
    expect(
      screen.getByText(/Turn physical menus into verified operations\./i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Create owner account/i }),
    ).toHaveAttribute("href", "/register");
    expect(
      screen.getByRole("link", { name: /Sign in to workspace/i }),
    ).toHaveAttribute("href", "/login");
  });
});
