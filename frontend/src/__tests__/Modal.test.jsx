import "@testing-library/jest-dom/vitest";
import userEvent from "@testing-library/user-event";
import React, { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import Modal from "../components/common/Modal";
import ReportModal from "../components/common/ReportModal";

import "../test/mockDialog";
afterEach(cleanup);

function ModalHarness() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button onClick={() => setOpen(true)}>Open dialog</button>
      <Modal open={open} onClose={() => setOpen(false)} labelledBy="test-modal-title">
        <h2 id="test-modal-title">Test dialog</h2>
        <button>First action</button>
        <button>Last action</button>
        <button disabled>Disabled action</button>
        <button hidden>Hidden action</button>
      </Modal>
      <button>Background action</button>
    </>
  );
}

describe("Modal", () => {
  it("opens as a named dialog and closes on a cancel request", () => {
    render(<ModalHarness />);

    fireEvent.click(screen.getByRole("button", { name: "Open dialog" }));

    const dialog = screen.getByRole("dialog", { name: "Test dialog" });
    expect(dialog.open).toBe(true);

    const cancelEvent = new Event("cancel", { cancelable: true });

    fireEvent(dialog, cancelEvent);

    expect(cancelEvent.defaultPrevented).toBe(true);
    expect(dialog.open).toBe(false);
  });

  it("moves focus inside, cycles in both directions and restores the opener on Escape", async () => {
    const user = userEvent.setup();
    render(<ModalHarness />);
    const trigger = screen.getByRole("button", { name: "Open dialog" });
    await user.click(trigger);
    expect(screen.getByRole("dialog")).toHaveAttribute("aria-modal", "true");
    const first = screen.getByRole("button", { name: "First action" });
    const last = screen.getByRole("button", { name: "Last action" });
    expect(first).toHaveFocus();
    await user.tab({ shift: true });
    expect(last).toHaveFocus();
    await user.tab();
    expect(first).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(trigger).toHaveFocus();
  });

  it("reports the report dropdown expanded state to assistive technology", () => {
    const setReportType = () => {};
    const setSelectedCourse = () => {};
    const setSubType = () => {};

    render(
      <ReportModal
        show
        onClose={() => {}}
        onSubmit={() => {}}
        reportText=""
        setReportText={() => {}}
        reportType="Select Issue Type"
        setReportType={setReportType}
        enrolledCourses={[]}
        subType=""
        setSubType={setSubType}
        selectedCourse=""
        setSelectedCourse={setSelectedCourse}
        loading={false}
      />,
    );

    const issueTypeButton = screen.getByRole("button", {
      name: /issue type/i,
    });
    expect(issueTypeButton.getAttribute("aria-haspopup")).toBe("listbox");
    expect(issueTypeButton.getAttribute("aria-expanded")).toBe("false");

    fireEvent.click(issueTypeButton);
    expect(issueTypeButton.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("listbox")).toHaveAttribute(
      "id",
      issueTypeButton.getAttribute("aria-controls"),
    );
    const first = screen.getByRole("option", { name: "Bug / Error" });
    first.focus();
    fireEvent.keyDown(first, { key: "ArrowDown" });
    const course = screen.getByRole("option", { name: "Course" });
    expect(course).toHaveFocus();
    fireEvent.keyDown(course, { key: "Escape" });
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(issueTypeButton).toHaveFocus();
    expect(screen.getByRole("dialog", { name: "Report an Issue" })).toBeInTheDocument();
  });
});
