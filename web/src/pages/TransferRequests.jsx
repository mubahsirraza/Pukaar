
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeftRight,
  CheckCircle,
  XCircle,
  Clock,
  RefreshCw,
  Search,
  AlertCircle,
  MapPin,
  User,
  CalendarDays,
  LoaderCircle,
  Eye,
  ExternalLink,
  Image as ImageIcon,
  FileText,
  BrainCircuit,
  ShieldCheck,
  History,
  MessageSquare,
  X,
  Building2,
  Flag,
} from "lucide-react";
import api from "../services/api";

const STATUS_OPTIONS = [
  { value: "PENDING", label: "Pending" },
  { value: "ACCEPTED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
  { value: "CANCELLED", label: "Cancelled" },
];

const STATUS_STYLES = {
  PENDING: "bg-amber-50 text-amber-700 ring-amber-200",
  ACCEPTED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  REJECTED: "bg-rose-50 text-rose-700 ring-rose-200",
  CANCELLED: "bg-slate-100 text-slate-600 ring-slate-200",
};

function formatDate(value) {
  if (!value) return "Not available";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not available";
  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function getErrorMessage(error, fallback) {
  return (
    error?.response?.data?.message ||
    error?.response?.data?.error ||
    fallback
  );
}

function formatLabel(value) {
  if (!value) return "Not available";
  return String(value)
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function getConfidence(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return "Not available";
  }

  const percentage = value <= 1 ? value * 100 : value;
  return `${Math.round(percentage)}%`;
}

function StatusBadge({ status }) {
  const label =
    STATUS_OPTIONS.find((option) => option.value === status)?.label ||
    status ||
    "Unknown";

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
        STATUS_STYLES[status] || STATUS_STYLES.CANCELLED
      }`}
    >
      {label}
    </span>
  );
}

function Detail({ icon: Icon, label, children }) {
  return (
    <div className="flex min-w-0 gap-2.5">
      <Icon size={16} className="mt-0.5 shrink-0 text-slate-400" />
      <div className="min-w-0">
        <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
          {label}
        </p>
        <div className="mt-0.5 break-words text-sm font-medium text-slate-700">
          {children || "Not available"}
        </div>
      </div>
    </div>
  );
}

function SectionHeading({ icon: Icon, children, count }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
      <div className="flex items-center gap-2 text-sm font-bold text-[#10243E]">
        <Icon size={17} className="text-blue-600" />
        {children}
      </div>
      {typeof count === "number" && (
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-500">
          {count}
        </span>
      )}
    </div>
  );
}

function InfoValue({ label, value }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
        {label}
      </p>
      <p className="mt-1 break-words text-sm font-medium text-slate-700">
        {value || "Not available"}
      </p>
    </div>
  );
}

function EmptySection({ children = "No information available." }) {
  return (
    <p className="rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-500">
      {children}
    </p>
  );
}

function FullReportModal({ request, onClose }) {
  const report = request?.report || {};
  const analyses = Array.isArray(report.aiAnalyses) ? report.aiAnalyses : [];
  const history = Array.isArray(report.statusHistory)
    ? report.statusHistory
    : [];
  const updates = Array.isArray(report.updates) ? report.updates : [];
  const evidence = Array.isArray(report.resolutionEvidenceUrls)
    ? report.resolutionEvidenceUrls
    : [];

  const hasCoordinates =
    typeof report.latitude === "number" &&
    typeof report.longitude === "number";

  const mapsUrl = hasCoordinates
    ? `https://www.google.com/maps?q=${report.latitude},${report.longitude}`
    : null;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4 sm:px-7">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-[#10243E]">
                Complete Report Details
              </h2>
              <StatusBadge status={report.status} />
            </div>
            <p className="mt-1 break-all text-xs text-slate-500">
              {report.trackingCode || report.id || "Report details"}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close report details"
          >
            <X size={21} />
          </button>
        </div>

        <div className="overflow-y-auto p-5 sm:p-7">
          <div className="grid gap-6 lg:grid-cols-[1.05fr_1fr]">
            <div className="space-y-5">
              <section>
                <SectionHeading icon={ImageIcon}>Submitted Evidence</SectionHeading>
                <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                  {report.imageUrl ? (
                    <a
                      href={report.imageUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="block"
                    >
                      <img
                        src={report.imageUrl}
                        alt="Citizen submitted report evidence"
                        className="max-h-[420px] w-full object-contain"
                      />
                    </a>
                  ) : (
                    <div className="flex min-h-48 flex-col items-center justify-center gap-2 text-slate-400">
                      <ImageIcon size={32} />
                      <span className="text-sm">No report image available</span>
                    </div>
                  )}
                </div>
                {report.imageUrl && (
                  <a
                    href={report.imageUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700"
                  >
                    Open original image <ExternalLink size={13} />
                  </a>
                )}
              </section>

              <section>
                <SectionHeading icon={FileText}>Issue Description</SectionHeading>
                <div className="mt-3 rounded-xl bg-slate-50 p-4">
                  <p className="whitespace-pre-wrap text-sm leading-7 text-slate-700">
                    {report.description || "No description provided."}
                  </p>
                </div>
              </section>

              <section>
                <SectionHeading icon={MapPin}>Reported Location</SectionHeading>
                <div className="mt-3 space-y-3 rounded-xl border border-slate-100 p-4">
                  <InfoValue
                    label="Location address"
                    value={report.locationAddress}
                  />

                  <div className="grid grid-cols-2 gap-4">
                    <InfoValue
                      label="Latitude"
                      value={
                        typeof report.latitude === "number"
                          ? report.latitude
                          : null
                      }
                    />
                    <InfoValue
                      label="Longitude"
                      value={
                        typeof report.longitude === "number"
                          ? report.longitude
                          : null
                      }
                    />
                  </div>

                  <div
                    className={`rounded-lg px-3 py-2 text-xs font-medium ${
                      report.isPublicLocationApproximate
                        ? "bg-amber-50 text-amber-800"
                        : "bg-emerald-50 text-emerald-800"
                    }`}
                  >
                    Public map location:{" "}
                    {report.isPublicLocationApproximate
                      ? "Approximate location"
                      : "Exact location"}
                  </div>

                  {mapsUrl && (
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-700"
                    >
                      Open coordinates in Google Maps
                      <ExternalLink size={14} />
                    </a>
                  )}
                </div>
              </section>

              {evidence.length > 0 && (
                <section>
                  <SectionHeading icon={ShieldCheck} count={evidence.length}>
                    Resolution Evidence
                  </SectionHeading>
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    {evidence.map((url, index) => (
                      <a
                        key={`${url}-${index}`}
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="overflow-hidden rounded-xl border border-slate-200"
                      >
                        <img
                          src={url}
                          alt={`Resolution evidence ${index + 1}`}
                          className="h-36 w-full object-cover"
                        />
                        <span className="block px-2 py-2 text-xs font-semibold text-blue-600">
                          Open evidence <ExternalLink size={11} className="inline" />
                        </span>
                      </a>
                    ))}
                  </div>
                </section>
              )}
            </div>

            <div className="space-y-5">
              <section>
                <SectionHeading icon={FileText}>Report Information</SectionHeading>
                <div className="mt-3 grid grid-cols-2 gap-4 rounded-xl border border-slate-100 p-4">
                  <InfoValue label="Tracking code" value={report.trackingCode} />
                  <InfoValue label="Report ID" value={report.id} />
                  <InfoValue
                    label="Category"
                    value={report.category?.name}
                  />
                  <InfoValue
                    label="Department"
                    value={report.department?.name}
                  />
                  <InfoValue
                    label="Priority"
                    value={formatLabel(report.priority)}
                  />
                  <InfoValue
                    label="Verified severity"
                    value={formatLabel(report.verifiedSeverity)}
                  />
                  <InfoValue label="Created" value={formatDate(report.createdAt)} />
                  <InfoValue label="Last updated" value={formatDate(report.updatedAt)} />
                  <InfoValue label="Verified at" value={formatDate(report.verifiedAt)} />
                  <InfoValue label="Resolved at" value={formatDate(report.resolvedAt)} />
                  <InfoValue label="Due date" value={formatDate(report.dueAt)} />
                  <InfoValue
                    label="Resolution submitted"
                    value={formatDate(report.resolutionSubmittedAt)}
                  />
                </div>
              </section>

              <section>
                <SectionHeading icon={User}>Citizen Information</SectionHeading>
                <div className="mt-3 grid grid-cols-2 gap-4 rounded-xl border border-slate-100 p-4">
                  <InfoValue label="Citizen name" value={report.citizen?.name} />
                  <InfoValue label="Email" value={report.citizen?.email} />
                  <InfoValue label="Phone" value={report.citizen?.phone} />
                  <InfoValue label="Citizen ID" value={report.citizen?.id} />
                </div>
              </section>

              <section>
                <SectionHeading icon={BrainCircuit} count={analyses.length}>
                  AI Analysis
                </SectionHeading>
                <div className="mt-3 space-y-3">
                  {analyses.length === 0 ? (
                    <EmptySection>No AI analysis records found.</EmptySection>
                  ) : (
                    analyses.map((analysis) => (
                      <div
                        key={analysis.id}
                        className="rounded-xl border border-slate-100 p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-bold text-[#10243E]">
                            {analysis.suggestedCategory || "Unclassified"}
                          </span>
                          <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700">
                            {getConfidence(analysis.confidence)} confidence
                          </span>
                        </div>
                        <div className="mt-3 grid grid-cols-2 gap-3">
                          <InfoValue
                            label="Suggested severity"
                            value={formatLabel(analysis.suggestedSeverity)}
                          />
                          <InfoValue
                            label="Analysis status"
                            value={formatLabel(analysis.status)}
                          />
                          <InfoValue
                            label="AI model"
                            value={analysis.modelName}
                          />
                          <InfoValue
                            label="Analyzed at"
                            value={formatDate(analysis.createdAt)}
                          />
                        </div>
                        {analysis.rationale && (
                          <div className="mt-3 rounded-lg bg-slate-50 p-3">
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                              AI rationale
                            </p>
                            <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-600">
                              {analysis.rationale}
                            </p>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </section>

              {report.verificationNotes && (
                <section>
                  <SectionHeading icon={ShieldCheck}>
                    Verification Notes
                  </SectionHeading>
                  <p className="mt-3 whitespace-pre-wrap rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-700">
                    {report.verificationNotes}
                  </p>
                </section>
              )}

              {report.resolutionNotes && (
                <section>
                  <SectionHeading icon={CheckCircle}>
                    Resolution Notes
                  </SectionHeading>
                  <p className="mt-3 whitespace-pre-wrap rounded-xl bg-emerald-50 p-4 text-sm leading-6 text-emerald-900">
                    {report.resolutionNotes}
                  </p>
                </section>
              )}
            </div>
          </div>

          <div className="mt-7 grid gap-6 lg:grid-cols-2">
            <section>
              <SectionHeading icon={History} count={history.length}>
                Status History
              </SectionHeading>
              <div className="mt-3 space-y-3">
                {history.length === 0 ? (
                  <EmptySection>No status history available.</EmptySection>
                ) : (
                  history.map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-xl border border-slate-100 p-4"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-700">
                          {formatLabel(entry.oldStatus || "Initial")}
                        </span>
                        <ArrowLeftRight size={13} className="text-slate-400" />
                        <span className="text-sm font-bold text-blue-700">
                          {formatLabel(entry.newStatus)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-400">
                        {formatDate(entry.createdAt)}
                      </p>
                      {entry.remarks && (
                        <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">
                          {entry.remarks}
                        </p>
                      )}
                      {entry.changedBy && (
                        <p className="mt-2 break-all text-xs text-slate-400">
                          Changed by user ID: {entry.changedBy}
                        </p>
                      )}
                    </div>
                  ))
                )}
              </div>
            </section>

            <section>
              <SectionHeading icon={MessageSquare} count={updates.length}>
                Report Updates
              </SectionHeading>
              <div className="mt-3 space-y-3">
                {updates.length === 0 ? (
                  <EmptySection>No report updates available.</EmptySection>
                ) : (
                  updates.map((update) => (
                    <div
                      key={update.id}
                      className="rounded-xl border border-slate-100 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-slate-600">
                          {formatLabel(update.visibility)}
                        </span>
                        <span className="text-xs text-slate-400">
                          {formatDate(update.createdAt)}
                        </span>
                      </div>
                      <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                        {update.message}
                      </p>
                      {update.author && (
                        <p className="mt-2 text-xs text-slate-400">
                          By {update.author.name || "User"}{" "}
                          {update.author.role
                            ? `(${formatLabel(update.author.role)})`
                            : ""}
                        </p>
                      )}
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>

          <div className="mt-7 rounded-xl border border-blue-100 bg-blue-50/60 p-4">
            <div className="flex items-start gap-2">
              <Flag size={17} className="mt-0.5 shrink-0 text-blue-600" />
              <div>
                <p className="text-sm font-bold text-blue-900">
                  Transfer request context
                </p>
                <p className="mt-1 text-sm leading-6 text-blue-800">
                  {request.reason || "No transfer reason supplied."}
                </p>
                <div className="mt-3 grid gap-3 text-xs text-blue-800 sm:grid-cols-2">
                  <p>
                    <strong>From:</strong>{" "}
                    {request.fromDepartment?.name || "Not available"}
                  </p>
                  <p>
                    <strong>To:</strong>{" "}
                    {request.toDepartment?.name || "Not available"}
                  </p>
                  <p>
                    <strong>Requested by:</strong>{" "}
                    {request.requestedBy?.name ||
                      request.requestedBy?.email ||
                      "Not available"}
                  </p>
                  <p>
                    <strong>Requested:</strong> {formatDate(request.createdAt)}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-100 bg-white px-5 py-3 sm:px-7">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Close report
          </button>
        </div>
      </div>
    </div>
  );
}

export default function TransferRequests() {
  const [status, setStatus] = useState("PENDING");
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [decisionRequest, setDecisionRequest] = useState(null);
  const [reportRequest, setReportRequest] = useState(null);
  const [decision, setDecision] = useState("REJECT");
  const [responseNote, setResponseNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fetchRequests = useCallback(
    async (isRefresh = false) => {
      try {
        if (isRefresh) setRefreshing(true);
        else setLoading(true);

        setError("");
        const response = await api.get(
          `/admin/report-transfers?status=${encodeURIComponent(status)}`
        );
        const data = response?.data || {};
        const list = data.transfers || data.requests || data.data || [];
        setRequests(Array.isArray(list) ? list : []);
      } catch (requestError) {
        setError(
          getErrorMessage(
            requestError,
            "Unable to load transfer requests. Check your access and server connection."
          )
        );
        setRequests([]);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [status]
  );

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  const filteredRequests = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return requests;

    return requests.filter((item) => {
      const searchable = [
        item.report?.trackingCode,
        item.report?.id,
        item.fromDepartment?.name,
        item.toDepartment?.name,
        item.reason,
        item.requestedBy?.name,
        item.requestedBy?.email,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return searchable.includes(term);
    });
  }, [requests, search]);

  const openDecision = (request, nextDecision) => {
    setDecisionRequest(request);
    setDecision(nextDecision);
    setResponseNote("");
    setNotice("");
    setError("");
  };

  const submitDecision = async (event) => {
    event.preventDefault();
    if (!decisionRequest) return;

    if (decision === "REJECT" && !responseNote.trim()) {
      setError("A response note is required when rejecting a transfer.");
      return;
    }

    if (responseNote.trim().length > 1000) {
      setError("The response note cannot exceed 1000 characters.");
      return;
    }

    try {
      setSubmitting(true);
      setError("");

      const payload =
        decision === "REJECT"
          ? { decision: "REJECT", responseNote: responseNote.trim() }
          : { decision: "APPROVE" };

      await api.patch(
        `/admin/report-transfers/${decisionRequest.id}/decision`,
        payload
      );

      setDecisionRequest(null);
      setResponseNote("");
      setNotice(
        decision === "APPROVE"
          ? "Transfer approved. The report is now assigned to the destination department."
          : "Transfer request rejected. The report remains with its current department."
      );

      await fetchRequests(true);
      window.dispatchEvent(new Event("pukaar:transfers-updated"));
    } catch (decisionError) {
      setError(
        getErrorMessage(decisionError, "Unable to process this transfer request.")
      );
    } finally {
      setSubmitting(false);
    }
  };

  const pendingCount = requests.filter(
    (item) => item.status === "PENDING"
  ).length;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-blue-600">
            <ArrowLeftRight size={17} />
            Department coordination
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#10243E]">
            Transfer Requests
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            Review department requests to move reports to another responsible
            department. A report changes ownership only after approval.
          </p>
        </div>

        <button
          type="button"
          onClick={() => fetchRequests(true)}
          disabled={refreshing || loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Requests in this view
          </p>
          <p className="mt-2 text-3xl font-bold text-[#10243E]">
            {requests.length}
          </p>
        </div>
        <div className="rounded-2xl border border-amber-100 bg-amber-50/70 p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">
            Pending in this view
          </p>
          <p className="mt-2 text-3xl font-bold text-amber-800">
            {status === "PENDING" ? pendingCount : "—"}
          </p>
        </div>
        <div className="rounded-2xl border border-blue-100 bg-blue-50/70 p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
            Review authority
          </p>
          <p className="mt-2 text-lg font-bold text-blue-900">
            Super Admin
          </p>
          <p className="mt-1 text-xs text-blue-700/80">
            Department ownership is changed after approval only.
          </p>
        </div>
      </div>

      {notice && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle size={18} className="mt-0.5 shrink-0" />
          {notice}
        </div>
      )}

      {error && !decisionRequest && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {STATUS_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setStatus(option.value)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                status === option.value
                  ? "bg-[#10243E] text-white shadow-sm"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:max-w-xs">
          <Search
            size={17}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search report, department..."
            className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
          />
        </div>
      </div>

      {loading ? (
        <div className="flex min-h-56 items-center justify-center rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center gap-3 text-sm font-medium text-slate-500">
            <LoaderCircle size={20} className="animate-spin" />
            Loading transfer requests...
          </div>
        </div>
      ) : filteredRequests.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
            <ArrowLeftRight size={25} />
          </div>
          <h3 className="mt-4 text-base font-bold text-[#10243E]">
            {search ? "No matching requests" : "No transfer requests found"}
          </h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            {search
              ? "Try a different report ID, department name, or requester."
              : status === "PENDING"
                ? "There are currently no pending department transfer requests."
                : `There are no ${status.toLowerCase()} transfer requests.`}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredRequests.map((item) => {
            const report = item.report || {};
            const isPending = item.status === "PENDING";

            return (
              <article
                key={item.id}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
              >
                <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-[#10243E]">
                        {report.trackingCode ||
                          `Report ${String(report.id || "").slice(0, 8)}`}
                      </h3>
                      <StatusBadge status={item.status} />
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Requested {formatDate(item.createdAt)}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setReportRequest(item)}
                      className="inline-flex items-center justify-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-bold text-blue-700 transition hover:bg-blue-100"
                    >
                      <Eye size={15} />
                      View Full Report
                    </button>

                    {isPending && (
                      <>
                        <button
                          type="button"
                          onClick={() => openDecision(item, "APPROVE")}
                          className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-emerald-700"
                        >
                          <CheckCircle size={15} />
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => openDecision(item, "REJECT")}
                          className="inline-flex items-center justify-center gap-2 rounded-lg border border-rose-200 bg-white px-3.5 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-50"
                        >
                          <XCircle size={15} />
                          Reject
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="grid gap-5 p-5 lg:grid-cols-[1.1fr_1fr]">
                  <div className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Detail icon={Building2} label="Current department">
                        {item.fromDepartment?.name}
                      </Detail>
                      <Detail icon={MapPin} label="Requested destination">
                        {item.toDepartment?.name}
                      </Detail>
                      <Detail icon={User} label="Requested by">
                        {item.requestedBy?.name ||
                          item.requestedBy?.email ||
                          "Department staff"}
                      </Detail>
                      <Detail icon={CalendarDays} label="Report status">
                        {report.status || "Not available"}
                      </Detail>
                    </div>

                    <div className="rounded-xl bg-slate-50 p-4">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                        Transfer reason
                      </p>
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                        {item.reason || "No reason supplied."}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="rounded-xl border border-slate-100 p-4">
                      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                        <Clock size={15} />
                        Review information
                      </div>
                      <div className="mt-3 space-y-2 text-sm text-slate-600">
                        <p>
                          <span className="font-medium text-slate-800">
                            Reviewed:
                          </span>{" "}
                          {formatDate(item.reviewedAt)}
                        </p>
                        <p>
                          <span className="font-medium text-slate-800">
                            Reviewer:
                          </span>{" "}
                          {item.reviewedBy?.name || "Not reviewed"}
                        </p>
                      </div>
                      {item.responseNote && (
                        <div className="mt-3 rounded-lg bg-blue-50 p-3">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-blue-600">
                            Super Admin response
                          </p>
                          <p className="mt-1 whitespace-pre-wrap text-sm text-blue-900">
                            {item.responseNote}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {reportRequest && (
        <FullReportModal
          request={reportRequest}
          onClose={() => setReportRequest(null)}
        />
      )}

      {decisionRequest && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-[#10243E]">
                  {decision === "APPROVE"
                    ? "Approve transfer request"
                    : "Reject transfer request"}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {decision === "APPROVE"
                    ? "The report will be reassigned to the destination department."
                    : "The report will remain assigned to its current department."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDecisionRequest(null)}
                disabled={submitting}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close decision dialog"
              >
                <XCircle size={20} />
              </button>
            </div>

            <form onSubmit={submitDecision} className="mt-5 space-y-4">
              <div className="rounded-xl bg-slate-50 p-3 text-sm">
                <p className="font-semibold text-slate-800">
                  {decisionRequest.report?.trackingCode ||
                    `Report ${String(decisionRequest.reportId || "").slice(0, 8)}`}
                </p>
                <p className="mt-1 text-slate-500">
                  {decisionRequest.fromDepartment?.name || "Current department"}
                  {" → "}
                  {decisionRequest.toDepartment?.name || "Destination"}
                </p>
                <button
                  type="button"
                  onClick={() => setReportRequest(decisionRequest)}
                  className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700"
                >
                  <Eye size={13} /> Inspect full report
                </button>
              </div>

              {decision === "REJECT" && (
                <div>
                  <label
                    htmlFor="transfer-response-note"
                    className="mb-1.5 block text-sm font-semibold text-slate-700"
                  >
                    Rejection reason <span className="text-rose-600">*</span>
                  </label>
                  <textarea
                    id="transfer-response-note"
                    value={responseNote}
                    onChange={(event) => setResponseNote(event.target.value)}
                    rows={4}
                    maxLength={1000}
                    required
                    placeholder="Explain why this transfer request is being rejected..."
                    className="w-full rounded-xl border border-slate-200 p-3 text-sm outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                  />
                  <p className="mt-1 text-right text-xs text-slate-400">
                    {responseNote.length}/1000
                  </p>
                </div>
              )}

              {error && (
                <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setDecisionRequest(null)}
                  disabled={submitting}
                  className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60 ${
                    decision === "APPROVE"
                      ? "bg-emerald-600 hover:bg-emerald-700"
                      : "bg-rose-600 hover:bg-rose-700"
                  }`}
                >
                  {submitting && (
                    <LoaderCircle size={16} className="animate-spin" />
                  )}
                  {submitting
                    ? "Processing..."
                    : decision === "APPROVE"
                      ? "Confirm approval"
                      : "Confirm rejection"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
