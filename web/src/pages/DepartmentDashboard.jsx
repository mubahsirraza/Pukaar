
import { useCallback, useEffect, useState } from "react";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

async function apiRequest(path, options = {}) {
  const token = localStorage.getItem("pukaarToken");

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok || result.success === false) {
    throw new Error(
      result.message || `Request failed (${response.status})`
    );
  }

  return result;
}

function getReportsFromResponse(result) {
  if (Array.isArray(result.reports)) return result.reports;
  if (Array.isArray(result.data?.reports)) return result.data.reports;
  if (Array.isArray(result.data)) return result.data;
  if (Array.isArray(result)) return result;
  return [];
}

function formatDate(value) {
  if (!value) return "—";

  return new Date(value).toLocaleString("en-PK", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function StatusBadge({ status }) {
  const styles = {
    ASSIGNED: "bg-amber-100 text-amber-800",
    IN_PROGRESS: "bg-blue-100 text-blue-800",
    RESOLVED: "bg-emerald-100 text-emerald-800",
    ROUTING_FAILED: "bg-rose-100 text-rose-800",
  };

  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
        styles[status] || "bg-slate-100 text-slate-700"
      }`}
    >
      {(status || "UNKNOWN").replaceAll("_", " ")}
    </span>
  );
}

function StatCard({ label, value, description }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p className="mt-3 text-3xl font-bold text-slate-900">
        {value ?? 0}
      </p>
      <p className="mt-1 text-xs text-slate-400">{description}</p>
    </div>
  );
}

export default function DepartmentDashboard({ user, onLogout }) {
  const [stats, setStats] = useState(null);
  const [reports, setReports] = useState([]);
  const [selectedReport, setSelectedReport] = useState(null);
  const [filter, setFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const departmentName =
    user?.department?.name ||
    user?.departmentName ||
    "Your Department";

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [statsResult, reportsResult] = await Promise.all([
        apiRequest("/department/reports/stats"),
        apiRequest("/department/reports"),
      ]);

      setStats(statsResult.stats || statsResult.data?.stats || {});
      setReports(getReportsFromResponse(reportsResult));
    } catch (err) {
      setError(err.message || "Unable to load department reports.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const openReport = async (reportId) => {
    setDetailLoading(true);
    setSelectedReport(null);
    setError("");

    try {
      const result = await apiRequest(
        `/department/reports/${reportId}`
      );

      setSelectedReport(
        result.report || result.data?.report || result.data || result
      );
    } catch (err) {
      setError(err.message || "Unable to load report details.");
    } finally {
      setDetailLoading(false);
    }
  };

  const updateStatus = async (report) => {
    const nextStatus =
      report.status === "ASSIGNED"
        ? "IN_PROGRESS"
        : report.status === "IN_PROGRESS"
          ? "RESOLVED"
          : null;

    if (!nextStatus) return;

    const remarks = window.prompt(
      `Enter remarks for changing this report to ${nextStatus.replaceAll("_", " ")}:`
    );

    if (remarks === null) return;

    if (!remarks.trim()) {
      setError("Remarks are required to update a report.");
      return;
    }

    setUpdatingId(report.id);
    setError("");
    setNotice("");

    try {
      await apiRequest(`/department/reports/${report.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({
          status: nextStatus,
          remarks: remarks.trim(),
        }),
      });

      setNotice(`Report successfully updated to ${nextStatus.replaceAll("_", " ")}.`);
      await loadDashboard();

      if (selectedReport?.id === report.id) {
        await openReport(report.id);
      }
    } catch (err) {
      setError(err.message || "Unable to update report status.");
    } finally {
      setUpdatingId(null);
    }
  };

  const visibleReports =
    filter === "ALL"
      ? reports
      : reports.filter((report) => report.status === filter);

  const selectedCitizen =
    selectedReport?.citizen || selectedReport?.user || {};

  const selectedCategory =
    selectedReport?.category?.name ||
    selectedReport?.categoryName ||
    "Uncategorized";

  return (
    <div className="min-h-screen bg-[#F8F7F4]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-5 sm:px-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">
              Pukaar · Department Workspace
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">
              {departmentName}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Welcome, {user?.name || "Department Staff"}
            </p>
          </div>

          <button
            onClick={onLogout}
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Log out
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-7 px-5 py-7 sm:px-8">
        <section>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Department Overview
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Reports assigned to your department.
              </p>
            </div>

            <button
              onClick={loadDashboard}
              disabled={loading}
              className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-50"
            >
              {loading ? "Refreshing..." : "Refresh"}
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Total Reports"
              value={stats?.totalReports}
              description="Reports assigned to your department"
            />
            <StatCard
              label="Assigned"
              value={stats?.assigned}
              description="Waiting for department action"
            />
            <StatCard
              label="In Progress"
              value={stats?.inProgress}
              description="Currently being handled"
            />
            <StatCard
              label="Resolved"
              value={stats?.resolved}
              description="Successfully resolved reports"
            />
          </div>
        </section>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        {notice && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {notice}
          </div>
        )}

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-5 sm:px-6">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Department Reports
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Review reports and update their progress.
              </p>
            </div>

            <select
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-emerald-600"
            >
              <option value="ALL">All reports</option>
              <option value="ASSIGNED">Assigned</option>
              <option value="IN_PROGRESS">In progress</option>
              <option value="RESOLVED">Resolved</option>
            </select>
          </div>

          {loading ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Loading department reports...
            </div>
          ) : visibleReports.length === 0 ? (
            <div className="p-10 text-center">
              <p className="font-semibold text-slate-700">
                No reports found
              </p>
              <p className="mt-1 text-sm text-slate-500">
                There are no reports matching this filter.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-4">Tracking ID</th>
                    <th className="px-5 py-4">Report</th>
                    <th className="px-5 py-4">Category</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4">Submitted</th>
                    <th className="px-5 py-4">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {visibleReports.map((report) => (
                    <tr key={report.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-4 text-sm font-semibold text-emerald-800">
                        {report.trackingCode || report.id}
                      </td>
                      <td className="max-w-xs px-5 py-4">
                        <p className="truncate text-sm font-semibold text-slate-800">
                          {report.title || report.description || "Citizen report"}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {report.severity || report.aiAnalysis?.[0]?.severity || "—"}
                        </p>
                      </td>
                      <td className="px-5 py-4 text-sm text-slate-600">
                        {report.category?.name || report.categoryName || "—"}
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge status={report.status} />
                      </td>
                      <td className="px-5 py-4 text-sm text-slate-500">
                        {formatDate(report.createdAt)}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => openReport(report.id)}
                            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            Details
                          </button>

                          {report.status === "ASSIGNED" && (
                            <button
                              onClick={() => updateStatus(report)}
                              disabled={updatingId === report.id}
                              className="rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                            >
                              Start
                            </button>
                          )}

                          {report.status === "IN_PROGRESS" && (
                            <button
                              onClick={() => updateStatus(report)}
                              disabled={updatingId === report.id}
                              className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                            >
                              Resolve
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {(detailLoading || selectedReport) && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-slate-900">
                Report Details
              </h2>
              <button
                onClick={() => setSelectedReport(null)}
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
              >
                Close
              </button>
            </div>

            {detailLoading ? (
              <p className="text-sm text-slate-500">Loading report details...</p>
            ) : (
              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-400">
                    Tracking ID
                  </p>
                  <p className="mt-1 font-semibold text-slate-800">
                    {selectedReport.trackingCode || selectedReport.id}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase text-slate-400">
                    Status
                  </p>
                  <div className="mt-2">
                    <StatusBadge status={selectedReport.status} />
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase text-slate-400">
                    Category
                  </p>
                  <p className="mt-1 text-sm text-slate-800">
                    {selectedCategory}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase text-slate-400">
                    Submitted
                  </p>
                  <p className="mt-1 text-sm text-slate-800">
                    {formatDate(selectedReport.createdAt)}
                  </p>
                </div>

                <div className="md:col-span-2">
                  <p className="text-xs font-semibold uppercase text-slate-400">
                    Description
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                    {selectedReport.description || "No description provided."}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase text-slate-400">
                    Citizen
                  </p>
                  <p className="mt-1 text-sm text-slate-800">
                    {selectedCitizen.name || "Not available"}
                  </p>
                  <p className="text-sm text-slate-500">
                    {selectedCitizen.email || ""}
                  </p>
                  <p className="text-sm text-slate-500">
                    {selectedCitizen.phone || ""}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase text-slate-400">
                    Location
                  </p>
                  <p className="mt-1 text-sm text-slate-700">
                    {selectedReport.address ||
                      selectedReport.location?.address ||
                      "Not available"}
                  </p>
                </div>

                {selectedReport.imageUrl && (
                  <div className="md:col-span-2">
                    <p className="mb-2 text-xs font-semibold uppercase text-slate-400">
                      Attached Image
                    </p>
                    <img
                      src={selectedReport.imageUrl}
                      alt="Citizen submitted report"
                      className="max-h-80 rounded-xl border border-slate-200 object-contain"
                    />
                  </div>
                )}

                {selectedReport.statusHistory?.length > 0 && (
                  <div className="md:col-span-2">
                    <p className="mb-3 text-xs font-semibold uppercase text-slate-400">
                      Status History
                    </p>
                    <div className="space-y-3">
                      {selectedReport.statusHistory.map((item, index) => (
                        <div
                          key={item.id || index}
                          className="rounded-xl bg-slate-50 p-3"
                        >
                          <p className="text-sm font-semibold text-slate-800">
                            {(item.status || item.toStatus || "Update").replaceAll("_", " ")}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {item.remarks || item.note || ""}
                          </p>
                          <p className="mt-1 text-xs text-slate-400">
                            {formatDate(item.createdAt)}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-2 md:col-span-2">
                  {selectedReport.status === "ASSIGNED" && (
                    <button
                      onClick={() => updateStatus(selectedReport)}
                      disabled={updatingId === selectedReport.id}
                      className="rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                    >
                      Start Work
                    </button>
                  )}

                  {selectedReport.status === "IN_PROGRESS" && (
                    <button
                      onClick={() => updateStatus(selectedReport)}
                      disabled={updatingId === selectedReport.id}
                      className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                    >
                      Mark Resolved
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
