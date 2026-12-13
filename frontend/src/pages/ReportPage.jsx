import { apiFetch as fetch } from "../lib/api";
import React, { useState } from "react";
import { Flag, Mail, Phone, FileText, Award, CheckCircle2, AlertCircle } from "lucide-react";
import API_BASE_URL from "../lib/api";
import FloatingAssistant from "../components/common/FloatingAssistant";
import LoadingSpinner from "../components/common/LoadingSpinner";
import { getErrorMessage } from "../lib/errorHandling.js";

const ReportPage = () => {
  const [form, setForm] = useState({
    email: "",
    phone: "",
    description: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
    setError("");
  };

  const validate = () => {
    const errors = {};
    if (!form.email.trim()) errors.email = "Email is required.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email))
      errors.email = "Please enter a valid email address.";
    if (!form.phone.trim()) errors.phone = "Phone number is required.";
    else if (
      !/^\+?[0-9\s\-()]{7,15}$/.test(form.phone.trim()) ||
      (form.phone.trim().match(/\d/g) || []).length < 10
    )
      errors.phone = "Please enter a valid phone number (min. 10 digits).";
    if (!form.description.trim()) errors.description = "Please describe your complaint.";
    else if (form.description.trim().length < 20)
      errors.description = "Description must be at least 20 characters.";
    return errors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length) {
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      const token = localStorage.getItem("token");
      const response = await fetch(`${API_BASE_URL}/api/course-reports`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          reportType: "certificate",
          subType: "certificate_complaint",
          description: form.description,
          email: form.email,
          phone: form.phone,
          courseName: "Certificate Issue",
        }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw {
          response: { status: response.status, data },
          message: getErrorMessage(
            { response: { status: response.status, data } },
            "Failed to submit report. Please try again.",
          ),
        };
      }

      setSuccess(true);
      setForm({ email: "", phone: "", description: "" });
    } catch (err) {
      setError(getErrorMessage(err, "Failed to submit report. Please try again."));
    } finally {
      setSubmitting(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-[calc(100vh-5rem)] flex items-center justify-center p-6">
        <div className="bg-card border border-border rounded-3xl p-12 max-w-md w-full text-center shadow-xl">
          <div className="w-20 h-20 rounded-full bg-teal-500/10 flex items-center justify-center mx-auto mb-6">
            <CheckCircle2 className="w-10 h-10 text-teal-500" />
          </div>
          <h2 className="text-2xl font-black uppercase tracking-tight text-main mb-3">
            Report Submitted
          </h2>
          <p className="text-muted text-sm mb-8 leading-relaxed">
            Your certificate complaint has been submitted successfully. Our admin team will review
            it shortly.
          </p>
          <button
            onClick={() => setSuccess(false)}
            className="px-8 py-3 bg-teal-500 text-white rounded-2xl text-xs font-black uppercase tracking-widest hover:bg-teal-600 transition-all shadow-lg shadow-teal-500/20"
          >
            Submit Another Report
          </button>
        </div>
      </div>
    );
  }

  return (
    <main>
      <div className="p-6 md:p-10 max-w-2xl mx-auto">
        {/* Header */}
        <div className="mb-10">
          <div className="flex items-center gap-4 mb-3">
            <div className="w-12 h-12 rounded-2xl bg-teal-500/10 flex items-center justify-center">
              <Flag className="w-6 h-6 text-teal-500" />
            </div>
            <div>
              <h1 className="text-2xl font-black uppercase tracking-tight text-main">Report</h1>
              <p className="text-muted text-xs uppercase tracking-widest mt-0.5">
                Certificate Issues
              </p>
            </div>
          </div>

          {/* Certificate badge */}
          <div className="mt-5 flex items-center gap-2 px-4 py-3 bg-amber-500/10 border border-amber-500/20 rounded-2xl w-fit">
            <Award className="w-4 h-4 text-amber-500" />
            <span className="text-xs font-black uppercase tracking-widest text-amber-500">
              Certificate Report
            </span>
          </div>

          <p className="text-muted text-sm mt-5 leading-relaxed">
            Use this form to report any issues or complaints related to your certificates — such as
            incorrect details, missing certificates, or delivery problems. Our admin team will
            review your submission and respond promptly.
          </p>
        </div>

        {/* Form Card */}
        <div className="bg-card border border-border rounded-3xl p-8 shadow-sm">
          <form noValidate onSubmit={handleSubmit} className="space-y-6">
            {/* Email */}
            <div>
              <label
                htmlFor="report-email"
                className="block text-[11px] font-black uppercase tracking-widest text-muted mb-2"
              >
                Email Address <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted pointer-events-none" />
                <input
                  type="email"
                  id="report-email"
                  required
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? "report-email-error" : undefined}
                  autoComplete="email"
                  name="email"
                  value={form.email}
                  onChange={handleChange}
                  placeholder="your@email.com"
                  className="w-full bg-canvas-alt border border-border rounded-2xl pl-11 pr-4 py-4 text-sm text-main placeholder:text-muted/50 focus:outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500/30 transition-all"
                />
              </div>
              {fieldErrors.email && (
                <p id="report-email-error" role="alert" className="mt-1 text-xs text-red-500">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            {/* Phone */}
            <div>
              <label
                htmlFor="report-phone"
                className="block text-[11px] font-black uppercase tracking-widest text-muted mb-2"
              >
                Phone Number <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted pointer-events-none" />
                <input
                  type="tel"
                  id="report-phone"
                  required
                  aria-invalid={Boolean(fieldErrors.phone)}
                  aria-describedby={fieldErrors.phone ? "report-phone-error" : undefined}
                  autoComplete="tel"
                  name="phone"
                  value={form.phone}
                  onChange={handleChange}
                  placeholder="+91 98765 43210"
                  className="w-full bg-canvas-alt border border-border rounded-2xl pl-11 pr-4 py-4 text-sm text-main placeholder:text-muted/50 focus:outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500/30 transition-all"
                />
              </div>
              {fieldErrors.phone && (
                <p id="report-phone-error" role="alert" className="mt-1 text-xs text-red-500">
                  {fieldErrors.phone}
                </p>
              )}
            </div>

            {/* Description */}
            <div>
              <label
                htmlFor="report-description"
                className="block text-[11px] font-black uppercase tracking-widest text-muted mb-2"
              >
                Report <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <FileText className="absolute left-4 top-4 w-4 h-4 text-muted pointer-events-none" />
                <textarea
                  name="description"
                  id="report-description"
                  required
                  aria-invalid={Boolean(fieldErrors.description)}
                  aria-describedby={
                    fieldErrors.description ? "report-description-error" : undefined
                  }
                  value={form.description}
                  onChange={handleChange}
                  rows={6}
                  placeholder="Please describe your certificate issue in detail..."
                  className="w-full bg-canvas-alt border border-border rounded-2xl pl-11 pr-4 py-4 text-sm text-main placeholder:text-muted/50 focus:outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500/30 transition-all resize-none"
                />
              </div>
              {fieldErrors.description && (
                <p id="report-description-error" role="alert" className="mt-1 text-xs text-red-500">
                  {fieldErrors.description}
                </p>
              )}
              <p className="text-[10px] text-muted mt-1.5 ml-1">
                Minimum 20 characters. Be as specific as possible.
              </p>
            </div>

            {/* Error */}
            {error && (
              <div
                role="alert"
                className="flex items-center gap-3 px-4 py-3 bg-red-500/10 border border-red-500/20 rounded-2xl"
              >
                <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
                <p className="text-xs text-red-400 font-semibold">{error}</p>
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-4 bg-teal-500 text-white rounded-2xl text-xs font-black uppercase tracking-widest hover:bg-teal-600 disabled:opacity-60 disabled:cursor-not-allowed transition-all shadow-lg shadow-teal-500/20 flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <LoadingSpinner variant="compact" light label="Submitting report" />
                  Submitting...
                </>
              ) : (
                <>
                  <Flag className="w-4 h-4" />
                  Submit Report
                </>
              )}
            </button>
          </form>
        </div>

        {/* Note */}
        <p className="text-center text-[11px] text-muted mt-6 leading-relaxed">
          Reports are reviewed within 24–48 hours. For urgent issues, contact support directly.
        </p>
      </div>
      <FloatingAssistant />
    </main>
  );
};

export default ReportPage;
