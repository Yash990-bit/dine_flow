import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import MenuImportPage from "@/app/(dashboard)/menus/import/page";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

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

describe("MenuImportPage", () => {
  it("renders upload dropzone and rejects unsupported file types", () => {
    render(<MenuImportPage />);
    expect(screen.getByText(/AI Menu Import/i)).toBeInTheDocument();

    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    expect(input).toBeTruthy();

    const badFile = new File(["hello"], "notes.txt", { type: "text/plain" });
    fireEvent.change(input, { target: { files: [badFile] } });

    expect(
      screen.getByText(/Unsupported file "notes\.txt"/i),
    ).toBeInTheDocument();
  });

  it("accepts valid PNG image and enables Extract button", () => {
    render(<MenuImportPage />);
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const pngFile = new File(["pngbytes"], "menu-page-1.png", {
      type: "image/png",
    });

    Object.defineProperty(URL, "createObjectURL", {
      writable: true,
      value: vi.fn(() => "blob:mock-url"),
    });

    fireEvent.change(input, { target: { files: [pngFile] } });
    expect(screen.getByText("menu-page-1.png")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Extract Menu with AI/i }),
    ).toBeEnabled();
  });
});
