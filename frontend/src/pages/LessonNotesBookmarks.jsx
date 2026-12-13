import React, { useEffect, useMemo, useState } from "react";
import { Bookmark, BookmarkCheck, FileText, Save, Trash2 } from "lucide-react";
import { apiFetch } from "../../lib/api";

/*
 * LessonNotesBookmarks
 *
 * Reusable lesson notes + bookmark UI
 *
 * Required props:
 * - courseId: current course ID
 * - lessonId: current lesson ID
 * - lessonTitle: current lesson title
 *
 * Optional props:
 * - initialNotes: notes already loaded for the current lesson
 * - initialBookmarked: bookmark state already loaded for the current lesson
 * - savedItems: saved notes/bookmarks to show in the learner's saved-items section.
 *   Each item may contain courseId, lessonId, courseTitle, lessonTitle,
 *   notes, and bookmarked.
 * - onSaved: called after a successful persistence request
 * - onOpenLesson: called when a saved item is selected
 *
 * Persistence:
 * Uses the existing authenticated PUT /api/users/course-progress endpoint.
 * It sends only the field being changed so the backend's shallow lesson-data
 * merge preserves watchHistory and other lesson fields.
 */
export default function LessonNotesBookmarks({
  courseId,
  lessonId,
  lessonTitle = "Current lesson",
  initialNotes = "",
  initialBookmarked = false,
  savedItems = [],
  onSaved,
  onOpenLesson,
}) {x
  const [notes, setNotes] = useState(initialNotes || "");
  const [savedNotes, setSavedNotes] = useState(initialNotes || "");
  const [isBookmarked, setIsBookmarked] = useState(Boolean(initialBookmarked));
  const [savingNotes, setSavingNotes] = useState(false);
  const [savingBookmark, setSavingBookmark] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const isDirty = notes !== savedNotes;
  const hasValidIds = Number(courseId) > 0 && Number(lessonId) > 0;

  useEffect(() => {
    // The parent should load the selected lesson's saved data before passing
    // these values. Reset the editor when the selected lesson changes.
    setNotes(initialNotes || "");
    setSavedNotes(initialNotes || "");
    setIsBookmarked(Boolean(initialBookmarked));
    setError("");
    setSuccess("");
  }, [courseId, lessonId, initialNotes, initialBookmarked]);

  useEffect(() => {
    if (!isDirty) return undefined;

    const warnBeforeLeaving = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };

    window.addEventListener("beforeunload", warnBeforeLeaving);
    return () => window.removeEventListener("beforeunload", warnBeforeLeaving);
  }, [isDirty]);

  const persistLessonData = async (data) => {
    if (!hasValidIds) {
      throw new Error("A valid course and lesson are required before saving.");
    }

    const response = await apiFetch("/api/users/course-progress", {
      method: "PUT",
      body: JSON.stringify({
        courseId: Number(courseId),
        lessonData: {
          lessonId: Number(lessonId),
          data,
        },
      }),
    });

    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(
        result?.error?.message ||
          result?.message ||
          "Unable to save this lesson information. Please try again.",
      );
    }

    return result;
  };

  const handleSaveNotes = async () => {
    if (!isDirty || savingNotes) return;

    setSavingNotes(true);
    setError("");
    setSuccess("");

    try {
      const result = await persistLessonData({ notes });
      setSavedNotes(notes);
      setSuccess("Notes saved.");
      onSaved?.({
        courseId: Number(courseId),
        lessonId: Number(lessonId),
        notes,
        bookmarked: isBookmarked,
        purchasedCourses: result?.purchasedCourses,
      });
    } catch (saveError) {
      setError(saveError.message || "Failed to save notes.");
    } finally {
      setSavingNotes(false);
    }
  };

  const handleToggleBookmark = async () => {
    if (savingBookmark) return;

    const nextBookmarked = !isBookmarked;
    setSavingBookmark(true);
    setError("");
    setSuccess("");

    try {
      const result = await persistLessonData({ bookmarked: nextBookmarked });
      setIsBookmarked(nextBookmarked);
      setSuccess(nextBookmarked ? "Lesson bookmarked." : "Bookmark removed.");
      onSaved?.({
        courseId: Number(courseId),
        lessonId: Number(lessonId),
        notes: savedNotes,
        bookmarked: nextBookmarked,
        purchasedCourses: result?.purchasedCourses,
      });
    } catch (saveError) {
      setError(saveError.message || "Failed to update bookmark.");
    } finally {
      setSavingBookmark(false);
    }
  };

  const normalizedSavedItems = useMemo(
    () =>
      (Array.isArray(savedItems) ? savedItems : []).filter(
        (item) =>
          Boolean(item?.bookmarked) ||
          (typeof item?.notes === "string" && item.notes.trim().length > 0),
      ),
    [savedItems],
  );

  return (
    <section className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(280px,1fr)]">
      {/* Current lesson editor and bookmark control */}
      <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="mb-1 flex items-center gap-2 text-sm font-medium text-muted">
              <FileText className="h-4 w-4" aria-hidden="true" />
              Personal lesson notes
            </div>
            <h2 className="text-lg font-semibold text-main">{lessonTitle}</h2>
          </div>

          <button
            type="button"
            onClick={handleToggleBookmark}
            disabled={!hasValidIds || savingBookmark}
            aria-pressed={isBookmarked}
            className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
              isBookmarked
                ? "border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-500/50 dark:bg-amber-900/20 dark:text-amber-300"
                : "border-border bg-card text-main hover:bg-muted/10"
            }`}
          >
            {isBookmarked ? (
              <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Bookmark className="h-4 w-4" aria-hidden="true" />
            )}
            {savingBookmark
              ? "Updating..."
              : isBookmarked
                ? "Bookmarked"
                : "Bookmark lesson"}
          </button>
        </div>

        <label htmlFor="lesson-personal-notes" className="mb-2 block text-sm font-medium text-main">
          Your notes
        </label>
        <textarea
          id="lesson-personal-notes"
          value={notes}
          onChange={(event) => {
            setNotes(event.target.value);
            setError("");
            setSuccess("");
          }}
          rows={7}
          maxLength={10000}
          placeholder="Write important points, examples, or questions from this lesson..."
          className="w-full resize-y rounded-lg border border-border bg-input p-3 text-sm text-main outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
        />

        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-muted">{notes.length}/10,000 characters</span>
          <div className="flex items-center gap-2">
            {isDirty && (
              <span className="text-xs font-medium text-amber-600" role="status">
                Unsaved changes
              </span>
            )}
            <button
              type="button"
              onClick={() => setNotes(savedNotes)}
              disabled={!isDirty || savingNotes}
              className="rounded-lg border border-border px-3 py-2 text-sm text-main hover:bg-muted/10 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Discard
            </button>
            <button
              type="button"
              onClick={handleSaveNotes}
              disabled={!hasValidIds || !isDirty || savingNotes}
              className="inline-flex items-center gap-2 rounded-lg bg-orange-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              {savingNotes ? "Saving..." : "Save notes"}
            </button>
          </div>
        </div>

        {error && (
          <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-900/20 dark:text-red-300" role="alert">
            {error}
          </p>
        )}
        {success && (
          <p className="mt-3 rounded-lg bg-green-50 p-3 text-sm text-green-700 dark:bg-green-900/20 dark:text-green-300" role="status">
            {success}
          </p>
        )}
      </div>

      {/* Saved notes and bookmarks for the learner */}
      <aside className="rounded-xl border border-border bg-card p-5 shadow-sm">
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-main">Saved lessons</h2>
          <p className="mt-1 text-sm text-muted">
            Your bookmarked lessons and personal notes.
          </p>
        </div>

        {normalizedSavedItems.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border px-4 py-8 text-center">
            <Bookmark className="mx-auto mb-2 h-6 w-6 text-muted" aria-hidden="true" />
            <p className="text-sm font-medium text-main">Nothing saved yet</p>
            <p className="mt-1 text-xs text-muted">
              Bookmark a lesson or save your notes to find it here.
            </p>
          </div>
        ) : (
          <ul className="max-h-[440px] space-y-3 overflow-y-auto">
            {normalizedSavedItems.map((item) => {
              const key = `${item.courseId ?? "course"}-${item.lessonId ?? item.id}`;
              const itemNotes =
                typeof item.notes === "string" ? item.notes.trim() : "";

              return (
                <li key={key} className="rounded-lg border border-border p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-main">
                        {item.lessonTitle || item.title || `Lesson ${item.lessonId}`}
                      </p>
                      {item.courseTitle || item.course ? (
                        <p className="mt-0.5 truncate text-xs text-muted">
                          {item.courseTitle || item.course}
                        </p>
                      ) : null}
                    </div>
                    {item.bookmarked && (
                      <BookmarkCheck
                        className="h-4 w-4 shrink-0 text-amber-500"
                        aria-label="Bookmarked"
                      />
                    )}
                  </div>

                  {itemNotes && (
                    <p className="mt-2 line-clamp-3 whitespace-pre-wrap text-sm text-muted">
                      {itemNotes}
                    </p>
                  )}

                  {onOpenLesson && (
                    <button
                      type="button"
                      onClick={() => onOpenLesson(item)}
                      className="mt-3 text-sm font-medium text-orange-600 hover:text-orange-700 hover:underline"
                    >
                      Open lesson
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </aside>
    </section>
  );
}
