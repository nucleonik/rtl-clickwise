"use client";

import { useEffect, useState } from "react";
import { X, Send, CheckCircle2, AlertCircle, Loader2, Mail } from "lucide-react";

interface EmployeeOption {
  id: string;
  name: string;
  email: string;
  department: string;
  role: string;
  isActive: boolean;
}

interface PublishTrainingModalProps {
  trainingId: string;
  trainingTitle: string;
  defaultDueDate?: string | null;
  onClose: () => void;
  onPublished: () => void;
}

export function PublishTrainingModal({
  trainingId,
  trainingTitle,
  defaultDueDate,
  onClose,
  onPublished,
}: PublishTrainingModalProps) {
  const [audience, setAudience] = useState<
    "ALL_EMPLOYEES" | "DEPARTMENTS" | "SPECIFIC_USERS"
  >("ALL_EMPLOYEES");
  const [departments, setDepartments] = useState<string[]>([]);
  const [selectedDepartments, setSelectedDepartments] = useState<string[]>([]);
  const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [dueDate, setDueDate] = useState(
    defaultDueDate ? defaultDueDate.slice(0, 10) : ""
  );
  const [sendEmail, setSendEmail] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    targetCount: number;
    newlyAssigned: number;
    emailsSent: number;
  } | null>(null);

  useEffect(() => {
    fetch("/api/admin/employees")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.departments)) setDepartments(data.departments);
        if (Array.isArray(data.users)) {
          setEmployees(
            data.users.filter((u: EmployeeOption) => u.isActive && u.role === "EMPLOYEE")
          );
        }
      })
      .catch(() => {});
  }, []);

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/trainings/${trainingId}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audience,
          departments:
            audience === "DEPARTMENTS" ? selectedDepartments : undefined,
          userIds: audience === "SPECIFIC_USERS" ? selectedUserIds : undefined,
          dueDate: dueDate || null,
          sendEmail,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to publish training.");
        return;
      }
      setResult(data);
      onPublished();
    } catch {
      setError("Network error while publishing.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Publish &amp; Notify Employees
            </h3>
            <p className="text-xs text-slate-500 line-clamp-1">
              {trainingTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6">
          {result ? (
            <div className="text-center py-4">
              <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
              <h4 className="mt-3 text-lg font-bold text-slate-900">
                Training Published Successfully
              </h4>
              <p className="mt-2 text-sm text-slate-600">
                Assigned to <strong>{result.newlyAssigned}</strong> new
                employee(s) ({result.targetCount} targeted).{" "}
                <strong>{result.emailsSent}</strong> notification email(s)
                dispatched.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-6 rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 cursor-pointer"
              >
                Done
              </button>
            </div>
          ) : (
            <form onSubmit={handlePublish} className="space-y-4">
              {error && (
                <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  Target Audience
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: "ALL_EMPLOYEES", label: "All Employees" },
                    { id: "DEPARTMENTS", label: "Departments" },
                    { id: "SPECIFIC_USERS", label: "Select Users" },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setAudience(
                          opt.id as
                            | "ALL_EMPLOYEES"
                            | "DEPARTMENTS"
                            | "SPECIFIC_USERS"
                        )
                      }
                      className={`rounded-lg border px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                        audience === opt.id
                          ? "border-blue-600 bg-blue-50 text-blue-700"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {audience === "DEPARTMENTS" && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 max-h-40 overflow-y-auto space-y-1.5">
                  {departments.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No departments found yet.
                    </p>
                  ) : (
                    departments.map((dept) => (
                      <label
                        key={dept}
                        className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={selectedDepartments.includes(dept)}
                          onChange={(e) =>
                            setSelectedDepartments((prev) =>
                              e.target.checked
                                ? [...prev, dept]
                                : prev.filter((d) => d !== dept)
                            )
                          }
                          className="accent-blue-600"
                        />
                        {dept}
                      </label>
                    ))
                  )}
                </div>
              )}

              {audience === "SPECIFIC_USERS" && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 max-h-44 overflow-y-auto space-y-1.5">
                  {employees.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No active employees found. Invite employees first.
                    </p>
                  ) : (
                    employees.map((emp) => (
                      <label
                        key={emp.id}
                        className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={selectedUserIds.includes(emp.id)}
                          onChange={(e) =>
                            setSelectedUserIds((prev) =>
                              e.target.checked
                                ? [...prev, emp.id]
                                : prev.filter((id) => id !== emp.id)
                            )
                          }
                          className="accent-blue-600"
                        />
                        <span className="font-medium text-slate-900">
                          {emp.name}
                        </span>
                        <span className="text-slate-500">({emp.email})</span>
                      </label>
                    ))
                  )}
                </div>
              )}

              <div>
                <label className="block text-sm font-semibold text-slate-700">
                  Due Date (Optional)
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <label className="flex items-start gap-2.5 rounded-xl border border-blue-100 bg-blue-50/70 p-3.5 text-sm text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendEmail}
                  onChange={(e) => setSendEmail(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-blue-600"
                />
                <div>
                  <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                    <Mail className="h-4 w-4 text-blue-600" />
                    Send Email Notification to Assigned Employees
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Notifies targeted employees via email with a direct link to
                    start this training.
                  </p>
                </div>
              </label>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Publishing...
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" />
                      Publish Now
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
