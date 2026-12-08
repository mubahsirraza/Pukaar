
import { useEffect, useMemo, useState } from "react";

import {
  FileText,
  ClockCountdown,
  CheckCircle,
  WarningCircle,
  ArrowUpRight,
  TrendUp,
  Pulse,
  ChartBar,
  FolderOpen,
} from "@phosphor-icons/react";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
} from "recharts";

import api from "../services/api";

const EMPTY_OVERVIEW = {
  totalReports: 0,
  pendingVerification: 0,
  inProgress: 0,
  resolved: 0,
  resolutionRate: 0,
};

const STATUS_LABELS = {
  SUBMITTED: "Submitted",
  AI_PROCESSING: "AI Processing",
  PENDING_VERIFICATION: "Pending Verification",
  VERIFIED_AND_ASSIGNED: "Verified & Assigned",
  ASSIGNED: "Assigned",
  ROUTING_FAILED: "Routing Failed",
  IN_PROGRESS: "In Progress",
  RESOLVED: "Resolved",
  REJECTED: "Rejected",
  DUPLICATE: "Duplicate",
};

function formatStatus(status) {
  return (
    STATUS_LABELS[status] ||
    status?.replaceAll("_", " ") ||
    "Unknown"
  );
}

function formatDate(date) {
  if (!date) return "—";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) return "—";

  return parsedDate.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function extractArray(response) {
  const payload = response?.data;

  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.reports)) return payload.reports;
  if (Array.isArray(payload?.results)) return payload.results;

  return [];
}

function getSeverity(report) {
  return (
    report?.verifiedSeverity ||
    report?.aiAnalyses?.[0]?.suggestedSeverity ||
    report?.severity ||
    report?.latestAIAnalysis?.suggestedSeverity ||
    "UNKNOWN"
  );
}

function getCategory(report) {
  return (
    report?.category?.name ||
    report?.categoryName ||
    report?.category ||
    "Uncategorized"
  );
}

function getReportId(report) {
  return (
    report?.trackingCode ||
    report?.reportId ||
    report?.id ||
    "—"
  );
}

function StatCard({ item }) {
  const Icon = item.icon;

  return (
    <button
      type="button"
      onClick={item.onClick}
      disabled={!item.onClick}
      aria-label={`View ${item.title}`}
      className="dashboard-card group w-full cursor-pointer p-5 text-left transition duration-200 hover:-translate-y-1 hover:border-blue-200 hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-blue-400 focus:ring-offset-2 disabled:cursor-default"
    >
      <div className="flex items-start justify-between">
        <div
          className={`flex h-11 w-11 items-center justify-center rounded-xl ${item.iconBg} ${item.iconColor}`}
        >
          <Icon size={23} weight="duotone" />
        </div>

        <ArrowUpRight
          size={18}
          className="text-slate-300 transition group-hover:text-blue-600"
        />
      </div>

      <p className="mt-5 text-[13px] font-medium text-slate-500">
        {item.title}
      </p>

      <div className="mt-1 flex flex-wrap items-end justify-between gap-2">
        <h3 className="text-[30px] font-bold tracking-tight text-[#172B45]">
          {Number(item.value || 0).toLocaleString()}
        </h3>
      </div>

      <p className="mt-2 text-xs text-slate-400">
        {item.description}
      </p>
    </button>
  );
}

function StatusBadge({ status }) {
  const normalized = status?.toUpperCase();

  let styles = "bg-slate-50 text-slate-600 ring-slate-200";

  if (normalized === "RESOLVED") {
    styles = "bg-emerald-50 text-emerald-700 ring-emerald-200";
  } else if (normalized === "IN_PROGRESS") {
    styles = "bg-blue-50 text-blue-700 ring-blue-200";
  } else if (
    normalized === "PENDING_VERIFICATION" ||
    normalized === "SUBMITTED" ||
    normalized === "AI_PROCESSING"
  ) {
    styles = "bg-amber-50 text-amber-700 ring-amber-200";
  } else if (
    normalized === "REJECTED" ||
    normalized === "ROUTING_FAILED"
  ) {
    styles = "bg-rose-50 text-rose-700 ring-rose-200";
  }

  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-semibold ring-1 ring-inset ${styles}`}
    >
      {formatStatus(status)}
    </span>
  );
}

function SeverityBadge({ severity }) {
  const normalized = severity?.toUpperCase();

  const styles = {
    HIGH: "text-rose-600",
    MEDIUM: "text-amber-600",
    LOW: "text-emerald-600",
  };

  return (
    <span
      className={`text-xs font-semibold ${
        styles[normalized] || "text-slate-500"
      }`}
    >
      {normalized === "UNKNOWN" ? "Not classified" : normalized}
    </span>
  );
}

function DashboardChartCard({ title, description, children }) {
  return (
    <div className="dashboard-card p-6">
      <div>
        <h3 className="text-base font-bold text-[#172B45]">
          {title}
        </h3>

        <p className="mt-1 text-xs text-slate-400">
          {description}
        </p>
      </div>

      <div className="mt-7 h-[260px] w-full">
        {children}
      </div>
    </div>
  );
}

export default function Dashboard({
  user,
  onNavigateToReports,
}) {
  const isDepartment = user?.role === "DEPARTMENT";

  const [overview, setOverview] = useState(EMPTY_OVERVIEW);
  const [monthlyData, setMonthlyData] = useState([]);
  const [categoryData, setCategoryData] = useState([]);
  const [statusData, setStatusData] = useState([]);
  const [severityData, setSeverityData] = useState([]);
  const [recentReports, setRecentReports] = useState([]);

  const [departmentName, setDepartmentName] = useState(
    user?.department?.name || "Your Department"
  );

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let isMounted = true;

    const loadDashboard = async () => {
      setLoading(true);
      setError("");

      try {
        let reportsResponse;

        if (isDepartment) {
          const [
            analyticsResponse,
            departmentReportsResponse,
          ] = await Promise.all([
            api.get("/department/reports/analytics"),
            api.get("/department/reports", {
              params: { page: 1, limit: 5 },
            }),
          ]);

          const analytics = analyticsResponse.data;
          reportsResponse = departmentReportsResponse;

          const reportOverview = analytics?.overview || {};

          if (isMounted) {
            setDepartmentName(
              analytics?.department?.name ||
                user?.department?.name ||
                "Your Department"
            );

            setOverview({
              totalReports: reportOverview.totalReports || 0,
              pendingVerification:
                reportOverview.pendingVerification || 0,
              inProgress: reportOverview.inProgress || 0,
              resolved: reportOverview.resolved || 0,
              resolutionRate: reportOverview.resolutionRate || 0,
            });

            setMonthlyData(
              (analytics?.monthly || []).map((item) => ({
                month: item.monthName || item.month,
                reports: item.total || 0,
              }))
            );

            setCategoryData(
              (analytics?.categories || []).map((item) => ({
                name: item.category || "Uncategorized",
                reports: item.total || 0,
              }))
            );

            setStatusData(
              (analytics?.statuses || []).map((item) => ({
                name: formatStatus(item.status),
                reports: item.total || 0,
              }))
            );

            setSeverityData(
              (analytics?.severities || []).map((item) => ({
                name: item.severity || "Unknown",
                reports: item.total || 0,
              }))
            );
          }
        } else {
          const [
            overviewResponse,
            statusResponse,
            categoryResponse,
            severityResponse,
            monthlyResponse,
            adminReportsResponse,
          ] = await Promise.all([
            api.get("/admin/analytics/overview"),
            api.get("/admin/analytics/by-status"),
            api.get("/admin/analytics/by-category"),
            api.get("/admin/analytics/by-severity"),
            api.get("/admin/analytics/monthly", {
              params: {
                year: new Date().getFullYear(),
              },
            }),
            api.get("/admin/reports", {
              params: { page: 1, limit: 5 },
            }),
          ]);

          const analytics =
            overviewResponse.data?.overview || {};

          reportsResponse = adminReportsResponse;

          if (isMounted) {
            setOverview({
              totalReports: analytics.totalReports || 0,
              pendingVerification:
                analytics.pendingVerification || 0,
              inProgress: analytics.inProgress || 0,
              resolved: analytics.resolved || 0,
              resolutionRate: analytics.resolutionRate || 0,
            });

            setStatusData(
              extractArray(statusResponse).map((item) => ({
                name: formatStatus(item.status),
                reports: item.total || 0,
              }))
            );

            setCategoryData(
              extractArray(categoryResponse).map((item) => ({
                name:
                  item.category ||
                  item.name ||
                  "Uncategorized",
                reports: item.total || 0,
              }))
            );

            setSeverityData(
              extractArray(severityResponse).map((item) => ({
                name: item.severity || "Unknown",
                reports: item.total || 0,
              }))
            );

            setMonthlyData(
              extractArray(monthlyResponse).map((item) => ({
                month: item.monthName || item.month,
                reports: item.total || item.reports || 0,
              }))
            );
          }
        }

        const reports = extractArray(reportsResponse);

        if (isMounted) {
          setRecentReports(reports.slice(0, 5));
        }
      } catch (err) {
        console.error("Dashboard loading error:", err);

        if (isMounted) {
          setError(
            err.response?.data?.message ||
              "Unable to load dashboard information. Please try again."
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadDashboard();

    return () => {
      isMounted = false;
    };
  }, [isDepartment, user?.department?.name]);

  const highSeverityCount = useMemo(
    () =>
      severityData
        .filter(
          (item) => item.name?.toUpperCase() === "HIGH"
        )
        .reduce(
          (sum, item) => sum + Number(item.reports || 0),
          0
        ),
    [severityData]
  );

  const navigateToStatus = (status = "") => {
    onNavigateToReports?.({ status });
  };

  const statistics = [
    {
      title: "Total Reports",
      value: overview.totalReports,
      description: isDepartment
        ? "Reports assigned to your department · View all"
        : "Community submissions · View all",
      icon: FileText,
      iconColor: "text-blue-600",
      iconBg: "bg-blue-50",
      onClick: () => navigateToStatus(""),
    },
    {
      title: "Pending Verification",
      value: overview.pendingVerification,
      description: "Awaiting review · View reports",
      icon: ClockCountdown,
      iconColor: "text-amber-600",
      iconBg: "bg-amber-50",
      onClick: () =>
        navigateToStatus("PENDING_VERIFICATION"),
    },
    {
      title: "Resolved Reports",
      value: overview.resolved,
      description: "Successfully completed · View reports",
      icon: CheckCircle,
      iconColor: "text-emerald-600",
      iconBg: "bg-emerald-50",
      onClick: () => navigateToStatus("RESOLVED"),
    },
    {
      title: "High Severity",
      value: highSeverityCount,
      description: "Priority cases · View all reports",
      icon: WarningCircle,
      iconColor: "text-rose-600",
      iconBg: "bg-rose-50",
      onClick: () => navigateToStatus(""),
    },
  ];

  const openReport = (reportId) => {
    if (!reportId) return;

    onNavigateToReports?.({ reportId });
  };

  return (
    <div className="mx-auto max-w-[1600px] space-y-7">
      {/* Welcome section */}
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-blue-500" />

            <span className="text-[11px] font-bold uppercase tracking-[0.15em] text-blue-600">
              {isDepartment
                ? "Department Overview"
                : "Administration Overview"}
            </span>
          </div>

          <h2 className="text-2xl font-bold tracking-tight text-[#172B45]">
            Welcome back,{" "}
            {user?.name ||
              (isDepartment
                ? "Department Staff"
                : "Administrator")}
          </h2>

          <p className="mt-1.5 text-sm text-slate-500">
            {isDepartment
              ? `Monitor reports and performance for ${departmentName}.`
              : "Here's what's happening across your community today."}
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm font-semibold text-blue-700">
          <Pulse size={19} weight="bold" />
          Live Dashboard
        </div>
      </section>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Statistics */}
      <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {statistics.map((item) => (
          <StatCard key={item.title} item={item} />
        ))}
      </section>

      {/* Resolution overview */}
      <section className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div className="dashboard-card flex items-center gap-4 p-5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <TrendUp size={25} weight="duotone" />
          </div>

          <div>
            <p className="text-xs font-medium text-slate-500">
              Resolution Rate
            </p>

            <h3 className="mt-1 text-2xl font-bold text-[#172B45]">
              {Number(overview.resolutionRate || 0).toFixed(1)}%
            </h3>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigateToStatus("IN_PROGRESS")}
          className="dashboard-card flex w-full items-center gap-4 p-5 text-left transition hover:-translate-y-1 hover:border-blue-200 hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-blue-400"
        >
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <ChartBar size={25} weight="duotone" />
          </div>

          <div>
            <p className="text-xs font-medium text-slate-500">
              Currently In Progress
            </p>

            <h3 className="mt-1 text-2xl font-bold text-[#172B45]">
              {Number(overview.inProgress || 0).toLocaleString()}
            </h3>

            <p className="mt-1 text-xs text-slate-400">
              View in-progress reports
            </p>
          </div>
        </button>
      </section>

      {/* Analytics */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Monthly report activity */}
        <div className="dashboard-card p-6">
          <div className="mb-7">
            <h3 className="text-base font-bold text-[#172B45]">
              Monthly Report Activity
            </h3>

            <p className="mt-1 text-xs text-slate-400">
              {isDepartment
                ? "Reports assigned to your department"
                : "Community report submissions"}
            </p>
          </div>

          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={monthlyData}
                margin={{
                  top: 10,
                  right: 10,
                  left: -20,
                  bottom: 0,
                }}
              >
                <defs>
                  <linearGradient
                    id="dashboardReportsFill"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="0%"
                      stopColor="#2563EB"
                      stopOpacity={0.22}
                    />
                    <stop
                      offset="95%"
                      stopColor="#2563EB"
                      stopOpacity={0}
                    />
                  </linearGradient>
                </defs>

                <CartesianGrid
                  stroke="#EDF1F7"
                  strokeDasharray="4 4"
                  vertical={false}
                />

                <XAxis
                  dataKey="month"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#94A3B8", fontSize: 11 }}
                  dy={10}
                />

                <YAxis
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#94A3B8", fontSize: 11 }}
                />

                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid #E8EDF5",
                    boxShadow:
                      "0 8px 25px rgba(15,35,65,0.08)",
                    fontSize: 12,
                  }}
                />

                <Area
                  type="monotone"
                  dataKey="reports"
                  name="Reports"
                  stroke="#2563EB"
                  strokeWidth={2.5}
                  fill="url(#dashboardReportsFill)"
                  activeDot={{ r: 5 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category chart */}
        <DashboardChartCard
          title="Reports by Category"
          description="Distribution of reported issues"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={categoryData}
              layout="vertical"
              margin={{
                top: 0,
                right: 15,
                left: 0,
                bottom: 0,
              }}
            >
              <CartesianGrid
                stroke="#EDF1F7"
                strokeDasharray="4 4"
                horizontal={false}
              />

              <XAxis
                type="number"
                allowDecimals={false}
                hide
              />

              <YAxis
                dataKey="name"
                type="category"
                width={100}
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#64748B", fontSize: 11 }}
              />

              <Tooltip
                contentStyle={{
                  borderRadius: 12,
                  border: "1px solid #E8EDF5",
                  fontSize: 12,
                }}
              />

              <Bar
                dataKey="reports"
                name="Reports"
                fill="#2563EB"
                radius={[0, 6, 6, 0]}
                barSize={17}
              />
            </BarChart>
          </ResponsiveContainer>
        </DashboardChartCard>

        {/* Status chart */}
        <DashboardChartCard
          title="Reports by Status"
          description="Current distribution of report statuses"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={statusData}
              layout="vertical"
              margin={{
                top: 0,
                right: 15,
                left: 5,
                bottom: 0,
              }}
            >
              <CartesianGrid
                stroke="#EDF1F7"
                strokeDasharray="4 4"
                horizontal={false}
              />

              <XAxis
                type="number"
                allowDecimals={false}
                hide
              />

              <YAxis
                dataKey="name"
                type="category"
                width={125}
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#64748B", fontSize: 10 }}
              />

              <Tooltip
                contentStyle={{
                  borderRadius: 12,
                  border: "1px solid #E8EDF5",
                  fontSize: 12,
                }}
              />

              <Bar
                dataKey="reports"
                name="Reports"
                fill="#0F766E"
                radius={[0, 6, 6, 0]}
                barSize={17}
              />
            </BarChart>
          </ResponsiveContainer>
        </DashboardChartCard>

        {/* Severity chart */}
        <DashboardChartCard
          title="Reports by Severity"
          description="Priority distribution of reported issues"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={severityData}
              margin={{
                top: 10,
                right: 10,
                left: -20,
                bottom: 0,
              }}
            >
              <CartesianGrid
                stroke="#EDF1F7"
                strokeDasharray="4 4"
                vertical={false}
              />

              <XAxis
                dataKey="name"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#64748B", fontSize: 11 }}
              />

              <YAxis
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#94A3B8", fontSize: 11 }}
              />

              <Tooltip
                contentStyle={{
                  borderRadius: 12,
                  border: "1px solid #E8EDF5",
                  fontSize: 12,
                }}
              />

              <Bar
                dataKey="reports"
                name="Reports"
                fill="#D97706"
                radius={[6, 6, 0, 0]}
                barSize={35}
              />
            </BarChart>
          </ResponsiveContainer>
        </DashboardChartCard>
      </section>

      {/* Recent reports */}
      <section className="dashboard-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-5">
          <div>
            <h3 className="text-base font-bold text-[#172B45]">
              Recent Reports
            </h3>

            <p className="mt-1 text-xs text-slate-400">
              Latest reports{" "}
              {isDepartment
                ? "assigned to your department"
                : "submitted by the community"}
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigateToStatus("")}
            className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-blue-600 transition hover:bg-blue-50"
          >
            View all reports
            <ArrowUpRight size={16} />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left">
            <thead className="bg-[#F8FAFD]">
              <tr className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
                <th className="px-6 py-4">Report ID</th>
                <th className="px-6 py-4">Issue Description</th>
                <th className="px-6 py-4">Category</th>
                <th className="px-6 py-4">Severity</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Date</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td
                    colSpan="6"
                    className="px-6 py-12 text-center text-sm text-slate-400"
                  >
                    Loading recent reports...
                  </td>
                </tr>
              ) : recentReports.length === 0 ? (
                <tr>
                  <td
                    colSpan="6"
                    className="px-6 py-12 text-center text-sm text-slate-400"
                  >
                    <div className="flex flex-col items-center gap-2">
                      <FolderOpen size={28} />
                      No reports available.
                    </div>
                  </td>
                </tr>
              ) : (
                recentReports.map((report) => (
                  <tr
                    key={report.id || report.trackingCode}
                    onClick={() => openReport(report.id)}
                    onKeyDown={(event) => {
                      if (
                        event.key === "Enter" &&
                        report.id
                      ) {
                        openReport(report.id);
                      }
                    }}
                    tabIndex={report.id ? 0 : undefined}
                    role={report.id ? "button" : undefined}
                    className={`transition hover:bg-blue-50/60 ${
                      report.id
                        ? "cursor-pointer focus:bg-blue-50 focus:outline-none"
                        : ""
                    }`}
                  >
                    <td className="whitespace-nowrap px-6 py-4 text-xs font-bold text-blue-600">
                      {getReportId(report)}
                    </td>

                    <td className="max-w-[280px] px-6 py-4 text-[13px] font-medium text-slate-700">
                      <span className="line-clamp-2">
                        {report.description ||
                          report.title ||
                          "No description"}
                      </span>
                    </td>

                    <td className="whitespace-nowrap px-6 py-4 text-xs text-slate-500">
                      {getCategory(report)}
                    </td>

                    <td className="whitespace-nowrap px-6 py-4">
                      <SeverityBadge
                        severity={getSeverity(report)}
                      />
                    </td>

                    <td className="whitespace-nowrap px-6 py-4">
                      <StatusBadge status={report.status} />
                    </td>

                    <td className="whitespace-nowrap px-6 py-4 text-xs text-slate-400">
                      {formatDate(report.createdAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="border-t border-slate-100 px-6 py-4 text-center text-xs text-slate-400">
          {loading
            ? "Retrieving dashboard information"
            : `Showing ${recentReports.length} recent reports`}
        </div>
      </section>

      <div className="flex items-center justify-center gap-2 pb-3 text-[11px] text-slate-400">
        <TrendUp size={15} />
        Pukaar Civic Management System
        <span>•</span>
        {isDepartment ? departmentName : "Administration"}
      </div>
    </div>
  );
}
