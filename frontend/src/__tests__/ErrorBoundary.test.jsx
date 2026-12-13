import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import DashboardLayout from "../components/DashboardLayout";
import ErrorBoundary from "../components/common/ErrorBoundary";

vi.mock("../components/Header", () => ({ default: () => <header>Header</header> }));
vi.mock("../components/Sidebar", () => ({
  default: () => <Link to="/dashboard">Dashboard</Link>,
}));
vi.mock("../context/SidebarContext", () => ({ useSidebar: () => ({}) }));

// A dummy component that we can tell to crash on command
const CrashingComponent = ({ shouldThrow = true }) => {
  if (shouldThrow) {
    throw new Error("Simulated render crash");
  }
  return <div>Healthy Component Content</div>;
};

describe("ErrorBoundary", () => {
  let consoleErrorSpy;

  beforeEach(() => {
    // Suppress console.error in the terminal during intentional error tests
    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("renders children normally when no error occurs", () => {
    render(
      <ErrorBoundary>
        <CrashingComponent shouldThrow={false} />
      </ErrorBoundary>,
    );

    expect(screen.getByText("Healthy Component Content")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("catches render errors and displays the fallback screen with role alert", () => {
    render(
      <ErrorBoundary>
        <CrashingComponent shouldThrow={true} />
      </ErrorBoundary>,
    );

    // 1. Checks accessibility alert role
    const alertElement = screen.getByRole("alert");
    expect(alertElement).toBeTruthy();

    // 2. Checks heading and helpful message
    expect(screen.getByText("Something went wrong")).toBeTruthy();
    expect(
      screen.getByText(/An unexpected error occurred while rendering this page/i),
    ).toBeTruthy();

    // 3. Checks recovery actions (Reload button and Dashboard link)
    expect(screen.getByRole("button", { name: /reload page/i })).toBeTruthy();
    expect(screen.getByRole("link", { name: /go to dashboard/i })).toBeTruthy();
  });

  it("links to the dashboard without retrying the crashed page", () => {
    render(
      <ErrorBoundary>
        <CrashingComponent />
      </ErrorBoundary>,
    );
    const link = screen.getByRole("link", { name: /go to dashboard/i });
    expect(link.getAttribute("href")).toBe("/dashboard");
    link.addEventListener("click", (event) => event.preventDefault());
    consoleErrorSpy.mockClear();
    fireEvent.click(link);
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it("logs unhandled error details with console.error", () => {
    render(
      <ErrorBoundary>
        <CrashingComponent shouldThrow={true} />
      </ErrorBoundary>,
    );

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      "Unhandled render error:",
      expect.objectContaining({ message: "Simulated render crash" }),
      expect.stringContaining("CrashingComponent"),
    );
    expect(screen.queryByText(/Simulated render crash/)).toBeNull();
  });

  it("reveals the fallback at startup and recovers on sidebar navigation", async () => {
    const onError = vi.fn();
    window.addEventListener("app:render-error", onError, { once: true });
    Object.defineProperty(HTMLElement.prototype, "scrollTo", {
      configurable: true,
      value: vi.fn(),
    });
    try {
      render(
        <MemoryRouter initialEntries={["/analytics"]}>
          <Routes>
            <Route element={<DashboardLayout />}>
              <Route path="/analytics" element={<CrashingComponent />} />
              <Route path="/dashboard" element={<CrashingComponent shouldThrow={false} />} />
            </Route>
          </Routes>
        </MemoryRouter>,
      );
      expect(onError).toHaveBeenCalledOnce();
      expect(screen.getByRole("alert")).toBeTruthy();
      const header = screen.getByRole("banner");
      fireEvent.click(screen.getByRole("link", { name: "Dashboard" }));
      expect(await screen.findByText("Healthy Component Content")).toBeTruthy();
      expect(screen.queryByRole("alert")).toBeNull();
      expect(screen.getByRole("banner")).toBe(header);
    } finally {
      delete HTMLElement.prototype.scrollTo;
      window.removeEventListener("app:render-error", onError);
    }
  });

  it("renders custom fallback prop when provided", () => {
    render(
      <ErrorBoundary fallback={<div>Custom Error Fallback</div>}>
        <CrashingComponent shouldThrow={true} />
      </ErrorBoundary>,
    );

    expect(screen.getByText("Custom Error Fallback")).toBeTruthy();
    expect(screen.queryByText("Something went wrong")).toBeNull();
  });
});
