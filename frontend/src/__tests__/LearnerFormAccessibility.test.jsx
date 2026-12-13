import "@testing-library/jest-dom/vitest";
import "../test/mockDialog";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import CompleteProfilePage from "../pages/CompleteProfilePage";
import ReportPage from "../pages/ReportPage";
import ReportModal from "../components/common/ReportModal";
import Settings from "../pages/Settings";
import { apiFetch } from "../lib/api";

vi.mock("../context/AuthContext", () => ({ useAuth: () => ({ user: null }) }));
vi.mock("../context/ThemeContext", () => ({
  useTheme: () => ({ accessibilitySettings: { textScale: "normal" } }),
}));
vi.mock("../lib/api", () => ({ default: "http://localhost:5000", apiFetch: vi.fn() }));
vi.mock("../components/auth/AuthLayout", () => ({ default: ({ children }) => children }));
vi.mock("../components/common/FloatingAssistant", () => ({ default: () => null }));
vi.mock("../components/Preferences", () => ({ default: () => null }));
vi.mock("../i18n/index.js", () => ({ default: {} }));
vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));

const renderWithRouter = (ui) => render(<MemoryRouter>{ui}</MemoryRouter>);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  localStorage.removeItem("accessibilityPreferences");
  delete document.documentElement.dataset.reducedMotion;
  delete document.documentElement.dataset.textScale;
  delete document.documentElement.dataset.highContrast;
});

it("keeps report validation messages linked to the affected fields until edited", async () => {
  const user = userEvent.setup();
  render(<ReportPage />);
  const email = screen.getByLabelText(/Email Address/);
  const phone = screen.getByLabelText(/Phone Number/);
  const description = screen.getByLabelText(/^Report/);
  await user.type(email, "broken");
  await user.click(screen.getByRole("button", { name: /Submit Report/i }));
  expect(apiFetch).not.toHaveBeenCalled();
  expect(email).toHaveAccessibleDescription("Please enter a valid email address.");
  expect(phone).toHaveAccessibleDescription("Phone number is required.");
  expect(description).toHaveAccessibleDescription("Please describe your complaint.");
  await user.clear(email);
  expect(email).not.toHaveAttribute("aria-describedby");
  expect(phone).toHaveAttribute("aria-invalid", "true");
});

it("supports keyboard selection in the report dialog and labels its description", async () => {
  const user = userEvent.setup();
  const setReportType = vi.fn();
  render(
    <ReportModal
      show
      reportText=""
      reportType="Select Issue Type"
      setReportType={setReportType}
      setSubType={vi.fn()}
      setSelectedCourse={vi.fn()}
    />,
  );
  const trigger = screen.getByLabelText("Issue Type");
  expect(trigger).toHaveAccessibleDescription("Select Issue Type");
  await user.click(screen.getByText("Issue Type"));
  expect(trigger).toHaveFocus();
  expect(trigger).toHaveAttribute("aria-expanded", "true");
  await user.tab();
  expect(screen.getByRole("option", { name: "Bug / Error" })).toHaveFocus();
  await user.keyboard("{Enter}");
  expect(setReportType).toHaveBeenCalledWith("Bug / Error");
  expect(trigger).toHaveFocus();
  expect(screen.getByLabelText(/Description/)).toBeInstanceOf(HTMLTextAreaElement);
});

it("links profile validation to the file, name and bio inputs", async () => {
  const user = userEvent.setup();
  renderWithRouter(<CompleteProfilePage />);
  await user.click(screen.getByRole("button", { name: "Complete Profile" }));
  expect(screen.getByLabelText("Upload profile photo")).toHaveAccessibleDescription(
    "Profile photo is required",
  );
  expect(screen.getByLabelText("First Name")).toHaveAccessibleDescription("First name is required");
  expect(screen.getByLabelText("Last Name")).toHaveAccessibleDescription("Last name is required");
  expect(screen.getByLabelText("Tell us about yourself")).toHaveAccessibleDescription(
    "Bio is required",
  );
  expect(apiFetch).not.toHaveBeenCalled();
});

it("focuses the correct settings fields even when the mobile profile is also mounted", async () => {
  const user = userEvent.setup();
  renderWithRouter(<Settings />);
  const main = within(await screen.findByRole("main"));
  for (const name of ["first_name", "last_name", "email", "bio"]) {
    const label = "settings.profile." + name;
    await user.click(main.getByText(label));
    expect(main.getByLabelText(label)).toHaveFocus();
  }
  await user.click(screen.getByRole("button", { name: /Open Settings/ }));
  const drawer = screen.getAllByRole("navigation").find((nav) => !nav.closest("aside"));
  await user.click(within(drawer).getByRole("button", { name: "settings.nav.profile" }));
  const emails = await screen.findAllByLabelText("settings.profile.email");
  expect(emails).toHaveLength(2);
  expect(emails[0].id).not.toEqual(emails[1].id);
  await user.click(emails[1].labels[0]);
  expect(emails[1]).toHaveFocus();
});

it("exposes security settings and announces password mismatches", async () => {
  const user = userEvent.setup();
  renderWithRouter(<Settings />);
  const sidebar = within(await screen.findByRole("complementary"));
  await user.click(sidebar.getByRole("button", { name: "settings.nav.password_security" }));
  expect(screen.getByRole("checkbox", { name: "settings.security.login_alerts" })).toBeChecked();
  const confirmation = screen.getByLabelText("settings.security.confirm_password");
  await user.type(confirmation, "x");
  expect(confirmation).toHaveAccessibleDescription("New passwords do not match!");
  await user.type(screen.getByLabelText("settings.security.new_password"), "x");
  expect(confirmation).not.toHaveAttribute("aria-describedby");
});

it("dismisses account deletion on Escape and clears the confirmation before reopening", async () => {
  const user = userEvent.setup();
  renderWithRouter(<Settings />);
  const sidebar = within(await screen.findByRole("complementary"));
  const trigger = sidebar.getByRole("button", { name: "settings.nav.delete_account" });
  await user.click(trigger);
  const dialog = within(screen.getByRole("dialog", { name: "Delete Account?" }));
  await user.type(dialog.getByRole("textbox"), "DELETE");
  expect(dialog.getByRole("button", { name: "Delete Account" })).toBeEnabled();
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(trigger).toHaveFocus();
  await user.click(trigger);
  const reopened = within(screen.getByRole("dialog"));
  expect(reopened.getByRole("textbox")).toHaveValue("");
  expect(reopened.getByRole("button", { name: "Delete Account" })).toBeDisabled();
});
