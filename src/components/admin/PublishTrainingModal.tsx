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
            data.users.filter(
              (u: EmployeeOption) => u.isActive && u.role === "EMPLOYEE"
            )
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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#111827]/50 p-0 sm:p-4 backdrop-blur-[2px]">
      <div className="flex max-h-[90dvh] w-full sm:max-w-lg flex-col rounded-t-2xl sm:rounded-2xl border border-slate-900/10 bg-white shadow-lg overflow-hidden">
        {/* Sticky modal header */}
        <div className="flex items-center justify-between border-b border-slate-900/8 px-5 sm:px-6 py-4 shrink-0">
          <div className="min-w-0 pr-3">
            <h3 className="text-base font-medium text-[#111827]">
              Publish and assign module
            </h3>
            <p className="text-xs text-[#6b7487] truncate">{trainingTitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#6b7487] hover:bg-[#eceff4] hover:text-[#111827] cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {result ? (
            <div className="text-center py-4">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-700" strokeWidth={1.5} />
              <h4 className="mt-3 text-base font-medium text-[#111827]">
                Module published
              </h4>
              <p className="mt-2 text-sm text-[#4b5565] tabular-nums">
                Assigned to <strong className="font-medium text-[#111827]">{result.newlyAssigned}</strong> new
                employee(s) ({result.targetCount} targeted).{" "}
                <strong className="font-medium text-[#111827]">{result.emailsSent}</strong> notification
                email(s) sent.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-6 inline-flex h-10 items-center justify-center rounded-lg bg-[#111827] px-5 text-sm font-medium text-white hover:bg-slate-800 cursor-pointer"
              >
                Done
              </button>
            </div>
          ) : (
            <form id="publish-training-form" onSubmit={handlePublish} className="space-y-4">
              {error && (
                <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={1.5} />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-[#111827] mb-2">
                  Target audience
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    { id: "ALL_EMPLOYEES", label: "All employees" },
                    { id: "DEPARTMENTS", label: "Departments" },
                    { id: "SPECIFIC_USERS", label: "Select users" },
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
                      className={`h-10 rounded-lg border px-3 text-xs font-medium cursor-pointer ${
                        audience === opt.id
                          ? "border-[#0369a1] bg-[#0369a1]/[0.06] text-[#0369a1]"
                          : "border-slate-900/12 bg-white text-[#4b5565] hover:bg-[#f5f7fa]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {audience === "DEPARTMENTS" && (
                <div className="rounded-lg border border-slate-900/10 bg-[#f5f7fa] p-3 max-h-40 overflow-y-auto space-y-2">
                  {departments.length === 0 ? (
                    <p className="text-xs text-[#6b7487]">
                      No departments found yet.
                    </p>
                  ) : (
                    departments.map((dept) => (
                      <label
                        key={dept}
                        className="flex items-center gap-2.5 text-sm text-[#111827] cursor-pointer"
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
                          className="h-4 w-4 accent-[#0369a1]"
                        />
                        <span>{dept}</span>
                      </label>
                    ))
                  )}
                </div>
              )}

              {audience === "SPECIFIC_USERS" && (
                <div className="rounded-lg border border-slate-900/10 bg-[#f5f7fa] p-3 max-h-44 overflow-y-auto space-y-2">
                  {employees.length === 0 ? (
                    <p className="text-xs text-[#6b7487]">
                      No active employees found. Invite employees first.
                    </p>
                  ) : (
                    employees.map((emp) => (
                      <label
                        key={emp.id}
                        className="flex items-center gap-2.5 text-xs text-[#4b5565] cursor-pointer"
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
                          className="h-4 w-4 accent-[#0369a1]"
                        />
                        <span className="font-medium text-[#111827]">
                          {emp.name}
                        </span>
                        <span className="truncate text-[#6b7487]">
                          ({emp.email})
                        </span>
                      </label>
                    ))
                  )}
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-[#111827]">
                  Due date (optional)
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-900/15 bg-white px-3 text-sm text-[#111827] focus:border-[#0369a1]"
                />
              </div>

              <label className="flex items-start gap-2.5 rounded-lg border border-slate-900/10 bg-[#f5f7fa] p-3.5 text-sm text-[#111827] cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendEmail}
                  onChange={(e) => setSendEmail(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#0369a1]"
                />
                <div>
                  <div className="flex items-center gap-1.5 font-medium text-[#111827]">
                    <Mail className="h-4 w-4 text-[#0369a1]" strokeWidth={1.5} />
                    <span>Email assigned employees</span>
                  </div>
                  <p className="text-xs text-[#6b7487] mt-0.5">
                    Sends a notification with a direct link to start this training
                  </p>
                </div>
              </label>
            </form>
          )}
        </div>

        {/* Sticky modal footer so submit button never clips on mobile */}
        {!result && (
          <div className="flex items-center justify-end gap-2 border-t border-slate-900/8 bg-[#f5f7fa]/70 px-5 sm:px-6 py-3.5 shrink-0 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-lg border border-slate-900/12 bg-white px-4 text-sm font-medium text-[#4b5565] hover:bg-[#eceff4] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="publish-training-form"
              disabled={submitting}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0369a1] px-5 text-sm font-medium text-white hover:bg-[#075985] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                  <span>Publishing</span>
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" strokeWidth={1.5} />
                  <span>Publish now</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
