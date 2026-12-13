import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

const getTabStops = (dialog) =>
  Array.from(
    dialog.querySelectorAll("button, input, textarea, select, a[href], [tabindex]"),
  ).filter(
    (el) =>
      el.tabIndex >= 0 &&
      !el.matches(":disabled, [type=hidden]") &&
      !el.closest("[hidden], [inert]") &&
      (el.checkVisibility?.({ visibilityProperty: true }) ?? true),
  );

const Modal = ({ open, onClose, labelledBy, className = "", children }) => {
  const dialogRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    const trigger = document.activeElement;
    dialog.showModal();
    // A short viewport can make the scrollable overlay the browser's initial focus.
    const stops = getTabStops(dialog);
    if (!stops.includes(document.activeElement)) {
      (stops[0] || dialog).focus();
    }

    return () => {
      if (dialog.open) dialog.close();
      if (trigger?.isConnected && document.activeElement !== trigger) {
        trigger.focus({ preventScroll: true });
      }
    };
  }, [open]);

  const handleCancel = (event) => {
    event.preventDefault();
    onClose();
  };

  const handleKeyDown = (event) => {
    if (event.defaultPrevented || event.nativeEvent.isComposing) return;
    if (event.key === "Escape") {
      event.stopPropagation();
      handleCancel(event);
      return;
    }
    if (event.key !== "Tab") return;

    // Native modality makes the page inert. Wrap at the edges before Tab leaves the document.
    const dialog = event.currentTarget;
    const stops = getTabStops(dialog);
    const first = stops[0];
    const last = stops.at(-1);
    if (
      !first ||
      !stops.includes(document.activeElement) ||
      document.activeElement === (event.shiftKey ? first : last)
    ) {
      event.preventDefault();
      ((event.shiftKey ? last : first) || dialog).focus();
    }
  };

  return createPortal(
    <dialog
      ref={dialogRef}
      aria-modal="true"
      aria-labelledby={labelledBy}
      onCancel={handleCancel}
      onKeyDown={handleKeyDown}
      data-learner-modal
      className="fixed inset-0 m-0 h-dvh w-screen max-h-none max-w-none border-0 bg-transparent p-0 text-inherit"
    >
      <div className={className}>{children}</div>
    </dialog>,
    document.body,
  );
};

export default Modal;
