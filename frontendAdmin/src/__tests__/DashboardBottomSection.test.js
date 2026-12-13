import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import RecentActivityFeed from "../components/dashboard/RecentActivityFeed.jsx";
import GrowPlatformCard from "../components/dashboard/GrowPlatformCard.jsx";
import DashboardPage from "../pages/DashboardPage.jsx";

const originalFetch = globalThis.fetch;

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  globalThis.fetch = originalFetch;
});

function mockJsonResponse(payload, ok = true, status = 200) {
  return Promise.resolve({
    ok,
    status,
    json: vi.fn().mockResolvedValue(payload),
  });
}

describe("RecentActivityFeed", () => {
  it("renders fallback timeline items when API calls fail or return empty", async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error("Network down"));

    render(React.createElement(MemoryRouter, null, React.createElement(RecentActivityFeed)));

    await waitFor(() => {
      expect(screen.getByText("New User Registered")).toBeTruthy();
    });

    expect(screen.getByText(/Sample activity only/)).toBeTruthy();
    expect(screen.getByText("Rahul Sharma joined the platform")).toBeTruthy();
    expect(screen.getByText("Course Enrolled")).toBeTruthy();
    expect(screen.getByText("Payment Received")).toBeTruthy();
    expect(screen.getByText("Certificate Issued")).toBeTruthy();

    const viewAllLink = screen.getByRole("link", { name: /View All/i });
    expect(viewAllLink.getAttribute("href")).toBe("/enrollments");
  });

  it("excludes unpaid transactions and marks a partial feed", async () => {
    globalThis.fetch = vi.fn((url) => {
      if (String(url).includes("/admin/enrollments"))
        return Promise.reject(new Error("Unavailable"));
      return mockJsonResponse({
        success: true,
        data: [
          { paymentId: "failed", userName: "Failed", amount: 999, status: "failed" },
          { paymentId: "pending", userName: "Pending", amount: 999, status: "pending" },
          { paymentId: "paid", userName: "Paid", amount: 500, status: "completed" },
        ],
      });
    });
    render(React.createElement(MemoryRouter, null, React.createElement(RecentActivityFeed)));
    expect(await screen.findByText("₹500 paid by Paid")).toBeTruthy();
    expect(screen.queryByText(/paid by (Failed|Pending)/)).toBeNull();
    expect(screen.getByText(/Some recent activity/)).toBeTruthy();
    expect(screen.queryByText(/Sample activity only/)).toBeNull();
  });

  it("populates timeline items from enrollments and payments endpoints", async () => {
    const recentDate = new Date(Date.now() - 5 * 60 * 1000).toISOString();
    globalThis.fetch = vi.fn((url) => {
      if (String(url).includes("/admin/enrollments")) {
        return mockJsonResponse({
          success: true,
          data: [
            {
              userName: "Aarav Mehta",
              courseTitle: "Node.js Backend",
              purchaseDate: recentDate,
              amount: 999,
            },
          ],
        });
      }
      if (String(url).includes("/admin/payments")) {
        return mockJsonResponse({
          success: true,
          data: [
            {
              paymentId: "pay-1",
              userName: "Aarav Mehta",
              courseTitle: "Node.js Backend",
              amount: 999,
              currency: "INR",
              purchaseDate: recentDate,
            },
          ],
        });
      }
      return mockJsonResponse({ success: true, data: [] });
    });

    render(React.createElement(MemoryRouter, null, React.createElement(RecentActivityFeed)));

    await waitFor(() => {
      expect(screen.getByText("Aarav Mehta enrolled in Node.js Backend")).toBeTruthy();
    });
    expect(screen.getByText("₹999 paid by Aarav Mehta")).toBeTruthy();
  });
});

describe("GrowPlatformCard", () => {
  it("renders title, subtitle, and navigates to reports on button click", () => {
    render(
      React.createElement(
        MemoryRouter,
        { initialEntries: ["/dashboard"] },
        React.createElement(
          Routes,
          null,
          React.createElement(Route, {
            path: "/dashboard",
            element: React.createElement(GrowPlatformCard),
          }),
          React.createElement(Route, {
            path: "/reports",
            element: React.createElement("div", null, "Reports Destination"),
          }),
        ),
      ),
    );

    expect(screen.getByText("Platform")).toBeTruthy();
    expect(
      screen.getByText("Monitor performance, manage users, and unlock more growth opportunities."),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /View Detailed Reports/i }));
    expect(screen.getByText("Reports Destination")).toBeTruthy();
  });
});

describe("DashboardPage bottom section", () => {
  it("renders Recent Activity and Grow Your Platform cards", async () => {
    globalThis.fetch = vi.fn((url) => {
      if (String(url).includes("type=stats")) {
        return mockJsonResponse({
          success: true,
          data: {
            totalUsers: 120,
            totalCourses: 8,
            totalEnrollments: 45,
            totalRevenue: 50000,
          },
        });
      }
      return mockJsonResponse({ success: true, data: [] });
    });

    render(React.createElement(MemoryRouter, null, React.createElement(DashboardPage)));

    await waitFor(() => {
      expect(screen.getByText("Recent Activity")).toBeTruthy();
    });
    expect(screen.getByRole("button", { name: /View Detailed Reports/i })).toBeTruthy();
  });
});
