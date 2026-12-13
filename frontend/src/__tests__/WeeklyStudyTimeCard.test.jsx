import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

/* ─── Mock react-i18next ─────────────────────────────────────────────────────── */
import messages from "../i18n/locales/en.json";
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key, opts) => {
      const value = messages.analytics[key.split(".")[1]];
      return value.replace(/{{(\w+)}}/g, (_, field) => opts[field]);
    },
    i18n: { language: "en" },
  }),
}));

/* ─── Mock recharts (JSDOM has no SVG layout engine) ────────────────────────── */
vi.mock("recharts", () => {
  const React = require("react");
  const Passthrough = ({ children }) => React.createElement("div", null, children);
  const Noop = () => null;
  return {
    ResponsiveContainer: Passthrough,
    BarChart: ({ children }) =>
      React.createElement("div", { "data-testid": "bar-chart" }, children),
    Bar: Noop,
    Cell: Noop,
    XAxis: Noop,
    YAxis: Noop,
    Tooltip: Noop,
    LabelList: Noop,
  };
});

/* ─── Mock window.matchMedia (required by JSDOM) ────────────────────────────── */
Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: vi.fn().mockImplementation((query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});

import WeeklyStudyTimeCard from "../components/dashboard/WeeklyStudyTimeCard";

/* ─── Helper: build a session for today ─────────────────────────────────────── */
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 9, 12));
});

const todayISO = () => dayISO(0);

const dayISO = (offsetDays) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
};

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/* ══════════════════════════════════════════════════════════════════════════════
   TEST SUITE
   ══════════════════════════════════════════════════════════════════════════════ */

describe("WeeklyStudyTimeCard — #356", () => {
  /* ── Rendering ────────────────────────────────────────────────────────────── */

  describe("Rendering", () => {
    it("renders the card heading", () => {
      render(<WeeklyStudyTimeCard studySessions={[]} />);
      expect(screen.getByRole("heading", { name: /weekly study time/i })).toBeDefined();
    });

    it("renders the subtitle", () => {
      render(<WeeklyStudyTimeCard studySessions={[]} />);
      expect(screen.getByText(/hours studied each day this week/i)).toBeDefined();
    });
  });

  /* ── Empty state ──────────────────────────────────────────────────────────── */

  describe("Empty state", () => {
    it("shows empty state when studySessions is empty array", () => {
      render(<WeeklyStudyTimeCard studySessions={[]} />);
      expect(screen.getByTestId("weekly-study-time-empty")).toBeDefined();
    });

    it("shows empty state when prop is omitted", () => {
      render(<WeeklyStudyTimeCard />);
      expect(screen.getByTestId("weekly-study-time-empty")).toBeDefined();
    });

    it("shows empty title message", () => {
      render(<WeeklyStudyTimeCard studySessions={[]} />);
      expect(screen.getByText(/no study time recorded this week/i)).toBeDefined();
    });

    it("does NOT render the bar chart in empty state", () => {
      render(<WeeklyStudyTimeCard studySessions={[]} />);
      expect(screen.queryByTestId("weekly-study-time-chart")).toBeNull();
    });

    it("shows empty state when all sessions are from previous weeks", () => {
      // sessions from 14 days ago (guaranteed previous week)
      const sessions = [{ date: dayISO(-14), hours: 3 }];
      render(<WeeklyStudyTimeCard studySessions={sessions} />);
      expect(screen.getByTestId("weekly-study-time-empty")).toBeDefined();
    });
  });

  /* ── Chart state ──────────────────────────────────────────────────────────── */

  describe("Chart state (sessions present this week)", () => {
    beforeEach(() => {
      // sessions for today and yesterday (always in the current week)
      const sessions = [
        { date: todayISO(), hours: 3.5 },
        { date: dayISO(-1), hours: 2 },
      ];
      render(<WeeklyStudyTimeCard studySessions={sessions} />);
    });

    it("renders the bar chart container", () => {
      expect(screen.getByTestId("weekly-study-time-chart")).toBeDefined();
    });

    it("does NOT show the empty state", () => {
      expect(screen.queryByTestId("weekly-study-time-empty")).toBeNull();
    });

    it("shows the weekly total", () => {
      // 3.5 + 2 = 5.5
      expect(screen.getByTestId("weekly-study-total").textContent).toContain("5.5");
    });

    it("shows 'This week' label", () => {
      expect(screen.getAllByText(/this week/i).length).toBeGreaterThanOrEqual(1);
    });
  });

  /* ── Accessibility ────────────────────────────────────────────────────────── */

  describe("Accessibility", () => {
    it("chart wrapper has role=img when data is present", () => {
      const sessions = [{ date: todayISO(), hours: 4 }];
      render(<WeeklyStudyTimeCard studySessions={sessions} />);
      const chart = screen.getByTestId("weekly-study-time-chart");
      expect(chart.getAttribute("role")).toBe("img");
    });

    it("chart wrapper has a descriptive aria-label", () => {
      const sessions = [{ date: todayISO(), hours: 4 }];
      render(<WeeklyStudyTimeCard studySessions={sessions} />);
      const chart = screen.getByTestId("weekly-study-time-chart");
      expect(chart.getAttribute("aria-label")).toContain("4");
    });

    it("renders the visually-hidden screen-reader table", () => {
      const sessions = [{ date: todayISO(), hours: 2 }];
      render(<WeeklyStudyTimeCard studySessions={sessions} />);
      const table = screen.getByRole("table");
      expect(table).toBeDefined();
    });

    it("sr table caption matches i18n key", () => {
      const sessions = [{ date: todayISO(), hours: 1 }];
      render(<WeeklyStudyTimeCard studySessions={sessions} />);
      expect(screen.getByText("Weekly study time per day")).toBeDefined();
    });

    it("sr table has Day and Hours column headers", () => {
      const sessions = [{ date: todayISO(), hours: 1 }];
      render(<WeeklyStudyTimeCard studySessions={sessions} />);
      expect(screen.getByText("Day")).toBeDefined();
      expect(screen.getByText("Hours")).toBeDefined();
    });
  });

  /* ── Data aggregation ─────────────────────────────────────────────────────── */

  describe("Data aggregation", () => {
    it("on Monday excludes Sunday and ignores invalid or negative hours", () => {
      vi.setSystemTime(new Date(2026, 11, 7, 0, 10));
      render(
        <WeeklyStudyTimeCard
          studySessions={[
            { date: dayISO(-1), hours: 9 },
            { date: todayISO(), hours: 1.5 },
            { date: todayISO(), hours: -2 },
            { date: todayISO(), hours: "Infinity" },
            { date: todayISO(), hours: 0, duration: 10 },
          ]}
        />,
      );
      expect(screen.getByTestId("weekly-study-total").textContent).toBe("1.5 hours");
      expect(screen.getAllByRole("row")).toHaveLength(8);
    });

    it("sums multiple sessions on the same day", () => {
      const sessions = [
        { date: todayISO(), hours: 1.5 },
        { date: todayISO(), hours: 2.5 },
      ];
      render(<WeeklyStudyTimeCard studySessions={sessions} />);
      // total = 4.0
      expect(screen.getByTestId("weekly-study-total").textContent).toContain("4");
    });

    it("only counts sessions from the current calendar week", () => {
      const sessions = [
        { date: todayISO(), hours: 3 },
        { date: dayISO(-14), hours: 100 }, // old, out of scope
      ];
      render(<WeeklyStudyTimeCard studySessions={sessions} />);
      expect(screen.getByTestId("weekly-study-total").textContent).toContain("3");
      expect(screen.getByTestId("weekly-study-total").textContent).not.toContain("103");
    });

    it("falls back to session.duration when session.hours is absent", () => {
      const sessions = [{ date: todayISO(), duration: 2.5 }];
      render(<WeeklyStudyTimeCard studySessions={sessions} />);
      expect(screen.getByTestId("weekly-study-total").textContent).toContain("2.5");
    });

    it("ignores sessions with no date field", () => {
      const sessions = [{ hours: 10 }, { date: todayISO(), hours: 1 }];
      render(<WeeklyStudyTimeCard studySessions={sessions} />);
      // only the valid session counts
      expect(screen.getByTestId("weekly-study-total").textContent).toContain("1");
    });

    it("handles ISO datetime strings (not just date strings)", () => {
      const sessions = [{ date: `${todayISO()}T14:30:00.000Z`, hours: 2 }];
      render(<WeeklyStudyTimeCard studySessions={sessions} />);
      expect(screen.getByTestId("weekly-study-total").textContent).toContain("2");
    });
  });

  /* ── Edge cases ───────────────────────────────────────────────────────────── */

  describe("Edge / guard cases", () => {
    it("renders without crashing when studySessions is null", () => {
      // studySessions defaults to []
      render(<WeeklyStudyTimeCard studySessions={null} />);
      expect(screen.getByRole("heading", { name: /weekly study time/i })).toBeDefined();
    });

    it("renders without crashing when studySessions is undefined", () => {
      render(<WeeklyStudyTimeCard studySessions={undefined} />);
      expect(screen.getByRole("heading", { name: /weekly study time/i })).toBeDefined();
    });

    it("does not display hardcoded numbers in the empty state", () => {
      render(<WeeklyStudyTimeCard studySessions={[]} />);
      // no numeric totals should appear in the empty state
      expect(screen.queryByTestId("weekly-study-total")).toBeNull();
    });
  });
});
