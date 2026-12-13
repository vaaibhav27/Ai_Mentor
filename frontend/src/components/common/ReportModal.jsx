import React, { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, X } from "lucide-react";
import LoadingSpinner from "./LoadingSpinner";
import Modal from "./Modal";

const ReportModal = ({
  show,
  onClose,
  onSubmit,
  reportText,
  setReportText,
  reportType,
  setReportType,
  enrolledCourses,
  subType,
  setSubType,
  selectedCourse,
  setSelectedCourse,
  loading,
}) => {
  const issueTrigger = useRef(null);
  const courseTrigger = useRef(null);
  const reasonTrigger = useRef(null);
  const [openDropdown, setOpenDropdown] = useState(false);
  const [openCourseDropdown, setOpenCourseDropdown] = useState(false);
  const [openSubDropdown, setOpenSubDropdown] = useState(false);
  const [shouldRender, setShouldRender] = useState(show);
  const [visible, setVisible] = useState(false);
  const dropdownId = useId();
  const titleId = `${dropdownId}-title`;
  const issueTypeListId = `${dropdownId}-issue-types`;
  const courseListId = `${dropdownId}-courses`;
  const reasonListId = `${dropdownId}-reasons`;
  useEffect(() => {
    let frame;
    let timer;
    if (show) {
      setShouldRender(true);
      frame = requestAnimationFrame(() => setVisible(true));
    } else {
      setVisible(false);
      setOpenDropdown(false);
      setOpenCourseDropdown(false);
      setOpenSubDropdown(false);
      timer = window.setTimeout(() => setShouldRender(false), 180);
    }
    return () => {
      if (frame) cancelAnimationFrame(frame);
      if (timer) window.clearTimeout(timer);
    };
  }, [show]);
  useEffect(() => {
    if (!openDropdown && !openCourseDropdown && !openSubDropdown) return;
    const handleOutsideDropdownClick = (event) => {
      if (event.target.closest("[data-report-dropdown]")) return;

      setOpenDropdown(false);
      setOpenCourseDropdown(false);
      setOpenSubDropdown(false);
    };

    document.addEventListener("pointerdown", handleOutsideDropdownClick);

    return () => {
      document.removeEventListener("pointerdown", handleOutsideDropdownClick);
    };
  }, [openDropdown, openCourseDropdown, openSubDropdown]);
  const requestClose = () => {
    // The show effect owns the exit animation and cancels it if reopened.
    if (show) onClose();
  };

  const handleListKey = (event) => {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    const options = Array.from(event.currentTarget.querySelectorAll('[role="option"]'));
    if (!options.length) return;
    event.preventDefault();
    const index = options.indexOf(event.target);
    if (event.key === "Home") options[0].focus();
    else if (event.key === "End") options.at(-1).focus();
    else {
      const step = event.key === "ArrowDown" ? 1 : -1;
      options[(index + step + options.length) % options.length].focus();
    }
  };

  const handleEscape = () => {
    if (openDropdown) {
      setOpenDropdown(false);
      issueTrigger.current?.focus();
    } else if (openCourseDropdown) {
      setOpenCourseDropdown(false);
      courseTrigger.current?.focus();
    } else if (openSubDropdown) {
      setOpenSubDropdown(false);
      reasonTrigger.current?.focus();
    } else requestClose();
  };

  const reportOptions = ["Bug / Error", "Course", "Payment Issue", "Other"];

  const subOptionsMap = {
    "Bug / Error": [
      "App Crash",
      "Button Not Working",
      "Page Not Loading",
      "UI Issue",
      "Slow Performance",
    ],
    "Payment Issue": [
      "Payment Failed",
      "Amount Deducted",
      "Refund Not Received",
      "Wrong Charge",
      "Other",
    ],
    Course: [
      "Course Not Loading",
      "Video Not Working",
      "Offensive Content",
      "Audio Issue",
      "Subtitles Missing",
      "Lesson Missing",
      "Access Issue",
      "Other",
    ],
  };

  if (!shouldRender) return null;

  return (
    <Modal
      open={shouldRender}
      onClose={handleEscape}
      labelledBy={titleId}
      className={`fixed inset-0 z-[200] flex items-center justify-center px-4 ui-overlay ${visible ? "is-open" : "is-closing"}`}
    >
      <div
        className="absolute inset-0 bg-black/45 backdrop-blur-[4px] dark:bg-black/55"
        onClick={requestClose}
      />

      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md rounded-2xl border border-border bg-card p-6 text-main shadow-2xl ui-modal-surface"
      >
        {loading ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <h2 id={titleId} className="sr-only">
              Report an Issue
            </h2>
            <LoadingSpinner variant="compact" label="Submitting report" />
            <p className="text-sm text-gray-600 dark:text-gray-300">Submitting report...</p>
          </div>
        ) : (
          <>
            <div className="flex items-start justify-between mb-6">
              <div>
                <h2 id={titleId} className="text-xl font-semibold text-gray-900 dark:text-white">
                  Report an Issue
                </h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Help us improve your experience
                </p>
              </div>

              <button
                onClick={requestClose}
                aria-label="Close report dialog"
                className="p-2 rounded-full hover:bg-gray-200 dark:hover:bg-white/10 transition"
              >
                <X className="w-4 h-4 text-gray-700 dark:text-white" />
              </button>
            </div>

            <div className="relative mb-5">
              <label
                htmlFor="report-issue-type"
                className="text-xs font-medium text-gray-500 uppercase mb-2 block"
              >
                Issue Type
              </label>

              <button
                type="button"
                id="report-issue-type"
                ref={issueTrigger}
                aria-describedby="report-issue-type-value"
                onClick={() => {
                  setOpenDropdown(!openDropdown);
                  setOpenCourseDropdown(false);
                  setOpenSubDropdown(false);
                }}
                data-report-dropdown
                aria-haspopup="listbox"
                aria-expanded={openDropdown}
                aria-controls={openDropdown ? issueTypeListId : undefined}
                className="w-full flex items-center justify-between px-4 py-3 bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg text-sm hover:border-[#3867D6] focus:border-[#3867D6] transition"
              >
                <span id="report-issue-type-value">{reportType}</span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 opacity-70 transition-transform duration-200 ${openDropdown ? "rotate-180" : ""}`}
                />
              </button>

              {openDropdown && (
                <div
                  id={issueTypeListId}
                  role="listbox"
                  onKeyDown={handleListKey}
                  aria-label="Issue type"
                  className="absolute z-50 mt-2 w-full overflow-hidden rounded-xl border border-border bg-card text-main shadow-xl ui-popover-surface"
                  data-report-dropdown
                >
                  {reportOptions.map((option) => (
                    <button
                      type="button"
                      key={option}
                      role="option"
                      aria-selected={reportType === option}
                      onClick={() => {
                        setReportType(option);
                        issueTrigger.current?.focus();
                        setSelectedCourse("");
                        setSubType("");
                        setOpenDropdown(false);
                      }}
                      className="block w-full text-left cursor-pointer px-4 py-2.5 text-sm text-main transition-colors hover:bg-canvas-alt"
                    >
                      {option}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {reportType === "Course" && (
              <div className="relative mb-5">
                <label
                  htmlFor="report-course"
                  className="text-xs font-medium text-gray-500 uppercase mb-2 block"
                >
                  Select Course
                </label>

                <button
                  type="button"
                  id="report-course"
                  ref={courseTrigger}
                  aria-describedby="report-course-value"
                  onClick={() => {
                    setOpenCourseDropdown(!openCourseDropdown);
                    setOpenDropdown(false);
                    setOpenSubDropdown(false);
                  }}
                  data-report-dropdown
                  aria-haspopup="listbox"
                  aria-expanded={openCourseDropdown}
                  aria-controls={openCourseDropdown ? courseListId : undefined}
                  className="w-full flex items-center justify-between px-4 py-3 bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg text-sm hover:border-[#3867D6] focus:border-[#3867D6] transition"
                >
                  <span id="report-course-value">{selectedCourse || "Select your course"}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 opacity-70 transition-transform duration-200 ${openCourseDropdown ? "rotate-180" : ""}`}
                  />
                </button>

                {openCourseDropdown && (
                  <div
                    id={courseListId}
                    role="listbox"
                    onKeyDown={handleListKey}
                    aria-label="Select course"
                    className="absolute z-50 mt-2 max-h-48 w-full overflow-y-auto rounded-xl border border-border bg-card text-main shadow-xl ui-popover-surface"
                    data-report-dropdown
                  >
                    {enrolledCourses.length === 0 ? (
                      <div className="px-4 py-3 text-sm text-gray-400">No enrolled courses</div>
                    ) : (
                      enrolledCourses.map((course) => (
                        <button
                          type="button"
                          key={course.id}
                          role="option"
                          aria-selected={selectedCourse === course.title}
                          onClick={() => {
                            setSelectedCourse(course.title);
                            courseTrigger.current?.focus();
                            setSubType("");
                            setOpenCourseDropdown(false);
                          }}
                          className="block w-full text-left cursor-pointer px-4 py-2.5 text-sm text-main transition-colors hover:bg-canvas-alt"
                        >
                          {course.title}
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            )}

            {reportType !== "Select Issue Type" &&
              reportType !== "Other" &&
              (reportType !== "Course" || selectedCourse) && (
                <div className="relative mb-5">
                  <label
                    htmlFor="report-reason"
                    className="text-xs font-medium text-gray-500 uppercase mb-2 block"
                  >
                    Select Reason
                  </label>

                  <button
                    type="button"
                    id="report-reason"
                    ref={reasonTrigger}
                    aria-describedby="report-reason-value"
                    onClick={() => {
                      setOpenSubDropdown(!openSubDropdown);
                      setOpenDropdown(false);
                      setOpenCourseDropdown(false);
                    }}
                    data-report-dropdown
                    aria-haspopup="listbox"
                    aria-expanded={openSubDropdown}
                    aria-controls={openSubDropdown ? reasonListId : undefined}
                    className="w-full flex items-center justify-between px-4 py-3 bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg text-sm hover:border-[#3867D6] focus:border-[#3867D6] transition"
                  >
                    <span id="report-reason-value">{subType || "Select reason"}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 opacity-70 transition-transform duration-200 ${openSubDropdown ? "rotate-180" : ""}`}
                    />
                  </button>

                  {openSubDropdown && (
                    <div
                      id={reasonListId}
                      role="listbox"
                      onKeyDown={handleListKey}
                      aria-label="Select reason"
                      className="absolute z-50 mt-2 w-full overflow-hidden rounded-xl border border-border bg-card text-main shadow-xl ui-popover-surface"
                      data-report-dropdown
                    >
                      {(subOptionsMap[reportType] || []).map((item) => (
                        <button
                          type="button"
                          key={item}
                          role="option"
                          aria-selected={subType === item}
                          onClick={() => {
                            setSubType(item);
                            reasonTrigger.current?.focus();
                            setOpenSubDropdown(false);
                          }}
                          className="block w-full text-left cursor-pointer px-4 py-2.5 text-sm text-main transition-colors hover:bg-canvas-alt"
                        >
                          {item}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

            <div className="mb-6">
              <label
                htmlFor="report-modal-description"
                className="text-xs font-medium text-gray-500 uppercase mb-2 block"
              >
                Description
              </label>

              <textarea
                id="report-modal-description"
                value={reportText}
                onChange={(e) => setReportText(e.target.value)}
                rows={4}
                placeholder="Describe the issue..."
                className="w-full rounded-lg border border-gray-200 bg-gray-100 px-4 py-3 pb-12 pr-20 text-sm transition-colors dark:border-white/10 dark:bg-white/5 focus:border-[#3867D6] focus:outline-none focus:ring-1 focus:ring-[#3867D6]/60"
              />
            </div>

            <div className="flex gap-3">
              <button
                onClick={requestClose}
                className="flex-1 py-3 rounded-lg bg-gray-200 dark:bg-white/10 text-gray-800 dark:text-white hover:opacity-80 transition"
              >
                Cancel
              </button>

              <button
                disabled={
                  loading ||
                  reportType === "Select Issue Type" ||
                  !reportText.trim() ||
                  (reportType === "Course" && (!selectedCourse || !subType))
                }
                onClick={() =>
                  onSubmit({
                    reportType,
                    reportText,
                    course: selectedCourse,
                    subType,
                  })
                }
                className="flex-1 py-3 rounded-lg bg-[#3867D6] text-white font-medium hover:bg-[#315BC0] transition disabled:opacity-40 flex items-center justify-center"
              >
                {loading ? (
                  <LoadingSpinner variant="compact" light label="Submitting report" />
                ) : (
                  "Submit"
                )}
              </button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
};

export default ReportModal;
