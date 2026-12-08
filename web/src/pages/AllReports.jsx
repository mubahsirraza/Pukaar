
import { useCallback, useEffect, useState } from "react";
import {
  Search,
  RefreshCw,
  Eye,
  ChevronLeft,
  ChevronRight,
  FileText,
  X,
  MapPin,
  User,
  CalendarDays,
  AlertCircle,
  LoaderCircle,
  Play,
  CheckCircle,
  ArrowLeftRight,
  Send,
  History,
} from "lucide-react";

import api from "../services/api";

const ADMIN_STATUSES = [
  "SUBMITTED",
  "AI_PROCESSING",
  "PENDING_VERIFICATION",
  "VERIFIED_AND_ASSIGNED",
  "ASSIGNED",
  "ROUTING_FAILED",
  "IN_PROGRESS",
  "RESOLVED",
  "REJECTED",
  "DUPLICATE",
];

const DEPARTMENT_STATUSES = [
  "ASSIGNED",
  "IN_PROGRESS",
  "RESOLVED",
];

const TRANSFERABLE_STATUSES = [
  "ASSIGNED",
  "VERIFIED_AND_ASSIGNED",
  "IN_PROGRESS",
];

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

const STATUS_STYLES = {
  SUBMITTED: "bg-slate-100 text-slate-700",
  AI_PROCESSING: "bg-purple-100 text-purple-700",
  PENDING_VERIFICATION: "bg-amber-100 text-amber-700",
  VERIFIED_AND_ASSIGNED: "bg-blue-100 text-blue-700",
  ASSIGNED: "bg-blue-100 text-blue-700",
  ROUTING_FAILED: "bg-red-100 text-red-700",
  IN_PROGRESS: "bg-indigo-100 text-indigo-700",
  RESOLVED: "bg-emerald-100 text-emerald-700",
  REJECTED: "bg-red-100 text-red-700",
  DUPLICATE: "bg-orange-100 text-orange-700",
};

const TRANSFER_STATUS_STYLES = {
  PENDING: "bg-amber-100 text-amber-700",
  ACCEPTED: "bg-emerald-100 text-emerald-700",
  REJECTED: "bg-red-100 text-red-700",
  CANCELLED: "bg-slate-100 text-slate-600",
};

const TRANSFER_STATUS_LABELS = {
  PENDING: "Awaiting Super Admin",
  ACCEPTED: "Approved",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
};

function formatDate(value) {
  if (!value) return "—";

  return new Date(value).toLocaleString("en-PK", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getReportCoordinates(report) {
  const latitude = Number(report?.latitude);
  const longitude = Number(report?.longitude);

  if (
    report?.latitude === null ||
    report?.latitude === undefined ||
    report?.longitude === null ||
    report?.longitude === undefined ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return null;
  }

  return { latitude, longitude };
}

function ReportLocation({ report, compact = false }) {
  const coordinates = getReportCoordinates(report);

  if (!coordinates) {
    return (
      <span className="text-xs text-slate-400">
        Location unavailable
      </span>
    );
  }

  const { latitude, longitude } = coordinates;
  const mapUrl = `https://www.google.com/maps?q=${latitude},${longitude}`;

  return (
    <div className="min-w-[150px]">
      <div className="flex items-start gap-2">
        <MapPin size={16} className="mt-0.5 shrink-0 text-blue-600" />

        <div>
          <p className="max-w-[220px] text-sm font-medium text-slate-700">
            {report.locationAddress || "Address not available"}
          </p>

          <p className="mt-1 text-xs text-slate-400">
            {latitude.toFixed(6)}, {longitude.toFixed(6)}
          </p>

          {!compact && report.isPublicLocationApproximate && (
            <p className="mt-1 text-xs text-amber-600">
              Approximate public location
            </p>
          )}

          <a
            href={mapUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800"
          >
            View on Google Maps
          </a>
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${
        STATUS_STYLES[status] || "bg-slate-100 text-slate-700"
      }`}
    >
      {STATUS_LABELS[status] || status || "Unknown"}
    </span>
  );
}

function TransferStatusBadge({ status }) {
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${
        TRANSFER_STATUS_STYLES[status] ||
        "bg-slate-100 text-slate-700"
      }`}
    >
      {TRANSFER_STATUS_LABELS[status] || status || "Unknown"}
    </span>
  );
}

function DetailRow({ label, children }) {
  return (
    <div className="border-b border-slate-100 py-3 last:border-0">
      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">
        {label}
      </p>
      <div className="text-sm font-medium text-slate-700">
        {children || "Not available"}
      </div>
    </div>
  );
}

function TransferHistory({ transfers, loading, error }) {
  if (loading) {
    return (
      <div className="flex items-center gap-2 py-4 text-sm text-slate-500">
        <LoaderCircle size={17} className="animate-spin" />
        Loading transfer history...
      </div>
    );
  }

  if (error) {
    return (
      <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
        {error}
      </p>
    );
  }

  if (!transfers.length) {
    return (
      <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
        No transfer requests have been submitted for this report.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {transfers.map((transfer) => (
        <div
          key={transfer.id}
          className="rounded-xl border border-slate-200 bg-white p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <TransferStatusBadge status={transfer.status} />
            <span className="text-xs text-slate-400">
              {formatDate(transfer.createdAt)}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <p className="text-xs text-slate-400">From department</p>
              <p className="mt-1 text-sm font-semibold text-slate-700">
                {transfer.fromDepartment?.name || "Unknown"}
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-400">Requested destination</p>
              <p className="mt-1 text-sm font-semibold text-slate-700">
                {transfer.toDepartment?.name || "Unknown"}
              </p>
            </div>
          </div>

          <div className="mt-3 rounded-lg bg-slate-50 p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Transfer reason
            </p>
            <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-600">
              {transfer.reason}
            </p>
          </div>

          {transfer.responseNote && (
            <div
              className={`mt-3 rounded-lg p-3 ${
                transfer.status === "REJECTED"
                  ? "bg-red-50"
                  : "bg-emerald-50"
              }`}
            >
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Super Admin response
              </p>
              <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                {transfer.responseNote}
              </p>
            </div>
          )}

          {transfer.reviewedAt && (
            <p className="mt-3 text-xs text-slate-400">
              Reviewed on {formatDate(transfer.reviewedAt)}
              {transfer.reviewedBy?.name
                ? ` by ${transfer.reviewedBy.name}`
                : ""}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}

function ReportDetails({
  report,
  onClose,
  isDepartment,
  onStatusUpdate,
  updatingStatus,
}) {
  const [remarks, setRemarks] = useState("");

  const [destinations, setDestinations] = useState([]);
  const [selectedDestination, setSelectedDestination] = useState("");
  const [transferReason, setTransferReason] = useState("");

  const [transfers, setTransfers] = useState([]);
  const [transferHistoryLoading, setTransferHistoryLoading] =
    useState(false);
  const [transferHistoryError, setTransferHistoryError] = useState("");

  const [destinationsLoading, setDestinationsLoading] = useState(false);
  const [transferSubmitting, setTransferSubmitting] = useState(false);
  const [transferError, setTransferError] = useState("");
  const [transferSuccess, setTransferSuccess] = useState("");

  const latestAnalysis = report?.aiAnalyses?.[0];

  const canStartWork =
    isDepartment && report.status === "ASSIGNED";

  const canResolve =
    isDepartment && report.status === "IN_PROGRESS";

  const canRequestTransfer =
    isDepartment && TRANSFERABLE_STATUSES.includes(report.status);

  const pendingTransfer = transfers.some(
    (transfer) => transfer.status === "PENDING"
  );

  const fetchTransferHistory = useCallback(async () => {
    if (!isDepartment || !report?.id) return;

    setTransferHistoryLoading(true);
    setTransferHistoryError("");

    try {
      const response = await api.get("/department/transfers", {
        params: { reportId: report.id },
      });

      setTransfers(response.data.transfers || []);
    } catch (err) {
      setTransferHistoryError(
        err.response?.data?.message ||
          "Unable to load transfer history."
      );
    } finally {
      setTransferHistoryLoading(false);
    }
  }, [isDepartment, report?.id]);

  useEffect(() => {
    if (!isDepartment || !report?.id) return;

    let active = true;

    const loadDestinations = async () => {
      setDestinationsLoading(true);

      try {
        const response = await api.get(
          "/department/transfers/destinations"
        );

        if (active) {
          setDestinations(response.data.departments || []);
        }
      } catch (err) {
        if (active) {
          setTransferError(
            err.response?.data?.message ||
              "Unable to load destination departments."
          );
        }
      } finally {
        if (active) setDestinationsLoading(false);
      }
    };

    loadDestinations();
    fetchTransferHistory();

    return () => {
      active = false;
    };
  }, [isDepartment, report?.id, fetchTransferHistory]);

  if (!report) return null;

  const handleStatusUpdate = (status) => {
    onStatusUpdate(report.id, status, remarks);
  };

  const handleTransferRequest = async (event) => {
    event.preventDefault();

    setTransferError("");
    setTransferSuccess("");

    if (!selectedDestination) {
      setTransferError("Please select a destination department.");
      return;
    }

    if (!transferReason.trim()) {
      setTransferError("Please provide a reason for this transfer.");
      return;
    }

    if (transferReason.trim().length > 1000) {
      setTransferError("The transfer reason cannot exceed 1000 characters.");
      return;
    }

    if (pendingTransfer) {
      setTransferError(
        "A transfer request is already pending for this report."
      );
      return;
    }

    setTransferSubmitting(true);

    try {
      const response = await api.post(
        `/department/transfers/reports/${report.id}`,
        {
          toDepartmentId: selectedDestination,
          reason: transferReason.trim(),
        }
      );

      setTransferSuccess(
        response.data.message ||
          "Transfer request submitted successfully."
      );

      setSelectedDestination("");
      setTransferReason("");

      await fetchTransferHistory();
    } catch (err) {
      setTransferError(
        err.response?.data?.message ||
          "Unable to submit the transfer request."
      );

      await fetchTransferHistory();
    } finally {
      setTransferSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/40">
      <div className="h-full w-full max-w-2xl overflow-y-auto bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white px-6 py-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
              Report details
            </p>
            <h2 className="mt-1 text-lg font-bold text-[#172B45]">
              {report.trackingCode}
            </h2>
          </div>

          <button
            onClick={onClose}
            className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"
            aria-label="Close report details"
          >
            <X size={20} />
          </button>
        </div>

        <div className="space-y-7 p-6">
          <section>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h3 className="font-bold text-[#172B45]">
                Report information
              </h3>
              <StatusBadge status={report.status} />
            </div>

            {report.imageUrl && (
              <img
                src={report.imageUrl}
                alt="Reported issue"
                className="mb-4 max-h-72 w-full rounded-xl bg-slate-100 object-cover"
              />
            )}

            <p className="whitespace-pre-wrap text-sm leading-7 text-slate-600">
              {report.description || "No description provided."}
            </p>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs text-slate-400">Submitted</p>
                <p className="mt-1 text-sm font-semibold text-slate-700">
                  {formatDate(report.createdAt)}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs text-slate-400">Verified severity</p>
                <p className="mt-1 text-sm font-semibold text-slate-700">
                  {report.verifiedSeverity || "Not verified"}
                </p>
              </div>
            </div>
          </section>

          <section>
            <h3 className="mb-3 font-bold text-[#172B45]">
              Citizen information
            </h3>

            <div className="rounded-xl border border-slate-100 px-4">
              <DetailRow label="Name">
                <span className="flex items-center gap-2">
                  <User size={15} />
                  {report.citizen?.name}
                </span>
              </DetailRow>

              <DetailRow label="Email">
                {report.citizen?.email}
              </DetailRow>

              <DetailRow label="Phone">
                {report.citizen?.phone}
              </DetailRow>
            </div>
          </section>

          <section>
            <h3 className="mb-3 font-bold text-[#172B45]">
              Classification and assignment
            </h3>

            <div className="rounded-xl border border-slate-100 px-4">
              <DetailRow label="Verified category">
                {report.category?.name}
              </DetailRow>

              <DetailRow label="Assigned department">
                {report.department?.name}
              </DetailRow>

              <DetailRow label="Verification notes">
                {report.verificationNotes}
              </DetailRow>
            </div>
          </section>

          <section>
            <h3 className="mb-3 font-bold text-[#172B45]">
              AI analysis
            </h3>

            {latestAnalysis ? (
              <div className="rounded-xl border border-slate-100 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-700">
                    Latest AI result
                  </span>
                  <span className="text-xs font-semibold text-slate-500">
                    {latestAnalysis.status || "Unknown"}
                  </span>
                </div>

                <DetailRow label="Suggested category">
                  {latestAnalysis.suggestedCategory}
                </DetailRow>

                <DetailRow label="Suggested severity">
                  {latestAnalysis.suggestedSeverity}
                </DetailRow>

                <DetailRow label="Confidence">
                  {typeof latestAnalysis.confidence === "number"
                    ? `${(latestAnalysis.confidence * 100).toFixed(1)}%`
                    : "—"}
                </DetailRow>

                <DetailRow label="Model">
                  {latestAnalysis.modelName}
                </DetailRow>

                <DetailRow label="AI rationale">
                  {latestAnalysis.rationale}
                </DetailRow>

                <DetailRow label="Analysis date">
                  {formatDate(latestAnalysis.createdAt)}
                </DetailRow>
              </div>
            ) : (
              <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
                No AI analysis is available for this report.
              </p>
            )}
          </section>

          <section>
            <h3 className="mb-3 font-bold text-[#172B45]">
              <MapPin className="mr-2 inline" size={17} />
              Report location
            </h3>

            <div className="rounded-xl border border-slate-100 p-4">
              <ReportLocation report={report} />

              {report.isPublicLocationApproximate && (
                <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-700">
                  This location is approximate when displayed publicly.
                  Use the coordinates as a reference when reviewing the report.
                </p>
              )}
            </div>
          </section>

          <section>
            <h3 className="mb-3 font-bold text-[#172B45]">
              Status history
            </h3>

            {report.statusHistory?.length ? (
              <div className="space-y-4">
                {report.statusHistory.map((entry) => (
                  <div
                    key={entry.id}
                    className="relative border-l-2 border-blue-100 pl-5"
                  >
                    <span className="absolute -left-[5px] top-1 h-2 w-2 rounded-full bg-blue-500" />

                    <p className="text-sm font-semibold text-slate-700">
                      {STATUS_LABELS[entry.newStatus] || entry.newStatus}
                    </p>

                    <p className="mt-1 text-xs text-slate-400">
                      {formatDate(entry.createdAt)}
                    </p>

                    {entry.remarks && (
                      <p className="mt-2 text-sm text-slate-500">
                        {entry.remarks}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">
                No status history available.
              </p>
            )}
          </section>

          {report.duplicateOf && (
            <section>
              <h3 className="mb-3 font-bold text-[#172B45]">
                Original report
              </h3>

              <div className="rounded-xl bg-orange-50 p-4 text-sm">
                <p className="font-semibold text-orange-800">
                  {report.duplicateOf.trackingCode}
                </p>
                <p className="mt-1 text-orange-700">
                  {STATUS_LABELS[report.duplicateOf.status] ||
                    report.duplicateOf.status}
                </p>
              </div>
            </section>
          )}

          {report.duplicates?.length > 0 && (
            <section>
              <h3 className="mb-3 font-bold text-[#172B45]">
                Reports marked as duplicates
              </h3>

              <div className="space-y-2">
                {report.duplicates.map((duplicate) => (
                  <div
                    key={duplicate.id}
                    className="rounded-xl bg-slate-50 p-3 text-sm"
                  >
                    <p className="font-semibold text-slate-700">
                      {duplicate.trackingCode}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {STATUS_LABELS[duplicate.status] ||
                        duplicate.status}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {isDepartment && (
            <>
              <section className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-5">
                <div className="flex items-center gap-2">
                  <History size={19} className="text-indigo-600" />
                  <h3 className="font-bold text-[#172B45]">
                    Transfer history
                  </h3>
                </div>

                <p className="mb-4 mt-2 text-sm leading-6 text-slate-600">
                  Review previous transfer requests and the decisions made by
                  the Super Admin.
                </p>

                <TransferHistory
                  transfers={transfers}
                  loading={transferHistoryLoading}
                  error={transferHistoryError}
                />

                <button
                  type="button"
                  onClick={fetchTransferHistory}
                  disabled={transferHistoryLoading}
                  className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-indigo-600 hover:text-indigo-800 disabled:opacity-50"
                >
                  <RefreshCw
                    size={13}
                    className={
                      transferHistoryLoading ? "animate-spin" : ""
                    }
                  />
                  Refresh transfer history
                </button>
              </section>

              {canRequestTransfer && (
                <section className="rounded-2xl border border-amber-200 bg-amber-50/50 p-5">
                  <div className="flex items-center gap-2">
                    <ArrowLeftRight size={19} className="text-amber-700" />
                    <h3 className="font-bold text-[#172B45]">
                      Request report transfer
                    </h3>
                  </div>

                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    If this report belongs to another department, submit a
                    transfer request to the Super Admin. The report will
                    remain assigned to your department until the request is
                    approved.
                  </p>

                  {pendingTransfer ? (
                    <div className="mt-4 rounded-xl border border-amber-200 bg-white p-4">
                      <div className="flex items-center gap-2">
                        <LoaderCircle
                          size={17}
                          className="text-amber-600"
                        />
                        <p className="text-sm font-semibold text-amber-800">
                          Transfer request awaiting Super Admin review
                        </p>
                      </div>

                      <p className="mt-2 text-xs leading-5 text-slate-500">
                        You cannot submit another transfer request for this
                        report while the current request is pending.
                      </p>
                    </div>
                  ) : (
                    <form
                      onSubmit={handleTransferRequest}
                      className="mt-4 space-y-4"
                    >
                      <div>
                        <label className="mb-2 block text-sm font-semibold text-slate-700">
                          Destination department
                        </label>

                        <select
                          value={selectedDestination}
                          onChange={(event) =>
                            setSelectedDestination(event.target.value)
                          }
                          disabled={
                            destinationsLoading || transferSubmitting
                          }
                          className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100 disabled:cursor-not-allowed disabled:bg-slate-100"
                        >
                          <option value="">
                            {destinationsLoading
                              ? "Loading departments..."
                              : "Select destination department"}
                          </option>

                          {destinations.map((department) => (
                            <option
                              key={department.id}
                              value={department.id}
                            >
                              {department.name}
                            </option>
                          ))}
                        </select>

                        {!destinationsLoading &&
                          destinations.length === 0 && (
                            <p className="mt-2 text-xs text-slate-500">
                              No other active departments are available.
                            </p>
                          )}
                      </div>

                      <div>
                        <label className="mb-2 block text-sm font-semibold text-slate-700">
                          Reason for transfer
                        </label>

                        <textarea
                          value={transferReason}
                          onChange={(event) =>
                            setTransferReason(event.target.value)
                          }
                          maxLength={1000}
                          rows={4}
                          disabled={transferSubmitting}
                          placeholder="Explain why this report should be handled by the selected department..."
                          className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100 disabled:bg-slate-100"
                        />

                        <p className="mt-1 text-right text-xs text-slate-400">
                          {transferReason.length}/1000
                        </p>
                      </div>

                      {transferError && (
                        <div className="rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-700">
                          {transferError}
                        </div>
                      )}

                      {transferSuccess && (
                        <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-3 text-sm text-emerald-700">
                          {transferSuccess}
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={
                          transferSubmitting ||
                          destinationsLoading ||
                          destinations.length === 0
                        }
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {transferSubmitting ? (
                          <LoaderCircle
                            size={17}
                            className="animate-spin"
                          />
                        ) : (
                          <Send size={16} />
                        )}

                        {transferSubmitting
                          ? "Submitting request..."
                          : "Submit Transfer Request"}
                      </button>
                    </form>
                  )}

                  {pendingTransfer && transferError && (
                    <p className="mt-3 text-sm text-red-700">
                      {transferError}
                    </p>
                  )}

                  {transferSuccess && (
                    <p className="mt-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
                      {transferSuccess}
                    </p>
                  )}
                </section>
              )}

              <section className="rounded-2xl border border-blue-100 bg-blue-50/50 p-5">
                <h3 className="font-bold text-[#172B45]">
                  Department action
                </h3>

                {canStartWork || canResolve ? (
                  <>
                    <p className="mt-2 text-sm leading-6 text-slate-600">
                      {canStartWork
                        ? "Confirm that your department has started working on this report."
                        : "Confirm that the reported issue has been resolved."}
                    </p>

                    <label className="mt-4 block text-sm font-semibold text-slate-700">
                      Remarks (optional)
                    </label>

                    <textarea
                      value={remarks}
                      onChange={(event) => setRemarks(event.target.value)}
                      maxLength={1000}
                      rows={3}
                      placeholder="Add an update about the work performed..."
                      className="mt-2 w-full rounded-xl border border-slate-200 bg-white p-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    />

                    <p className="mt-1 text-right text-xs text-slate-400">
                      {remarks.length}/1000
                    </p>

                    <button
                      type="button"
                      disabled={updatingStatus}
                      onClick={() =>
                        handleStatusUpdate(
                          canStartWork ? "IN_PROGRESS" : "RESOLVED"
                        )
                      }
                      className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {updatingStatus ? (
                        <LoaderCircle
                          size={17}
                          className="animate-spin"
                        />
                      ) : canStartWork ? (
                        <Play size={17} />
                      ) : (
                        <CheckCircle size={17} />
                      )}

                      {updatingStatus
                        ? "Updating report..."
                        : canStartWork
                          ? "Start Work"
                          : "Mark as Resolved"}
                    </button>
                  </>
                ) : (
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    {report.status === "RESOLVED"
                      ? "This report has already been resolved."
                      : "No department status action is available for this report at its current stage."}
                  </p>
                )}
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AllReports({
  user,
  filterRequest,
}) {
  const isDepartment = user?.role === "DEPARTMENT";

  const [reports, setReports] = useState([]);
  const [categories, setCategories] = useState([]);

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [categoryId, setCategoryId] = useState("");

  const [page, setPage] = useState(1);
  const limit = 10;

  const [pagination, setPagination] = useState({
    total: 0,
    totalPages: 0,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedReport, setSelectedReport] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const fetchCategories = useCallback(async () => {
    if (isDepartment) {
      setCategories([]);
      return;
    }

    try {
      const response = await api.get("/admin/categories");

      setCategories(
        (response.data.categories || []).filter(
          (category) => category.isActive
        )
      );
    } catch (err) {
      console.error("Category loading error:", err);
    }
  }, [isDepartment]);

  const fetchReports = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = { page, limit };

      if (search.trim()) params.q = search.trim();
      if (status) params.status = status;

      if (!isDepartment && categoryId) {
        params.categoryId = categoryId;
      }

      const endpoint = isDepartment
        ? "/department/reports"
        : "/admin/reports";

      const response = await api.get(endpoint, { params });

      setReports(response.data.reports || []);

      setPagination(
        response.data.pagination || {
          total: response.data.count || 0,
          totalPages: Math.ceil(
            (response.data.count || 0) / limit
          ),
        }
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to load reports. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, [page, search, status, categoryId, isDepartment]);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  useEffect(() => {
    setStatus(filterRequest?.status || "");
    setPage(1);
    setSearch("");
    setCategoryId("");
  }, [filterRequest?.requestId]);

  useEffect(() => {
    const timeout = setTimeout(fetchReports, 350);
    return () => clearTimeout(timeout);
  }, [fetchReports]);

  const openReportDetails = async (reportId) => {
    setDetailsLoading(true);
    setSelectedReport(null);

    try {
      const endpoint = isDepartment
        ? `/department/reports/${reportId}`
        : `/admin/reports/${reportId}`;

      const response = await api.get(endpoint);
      setSelectedReport(response.data.report);
    } catch (err) {
      window.alert(
        err.response?.data?.message ||
          "Unable to load report details."
      );
    } finally {
      setDetailsLoading(false);
    }
  };

  // Open a specific report when navigation comes from the dashboard.
  useEffect(() => {
    if (filterRequest?.reportId) {
      openReportDetails(filterRequest.reportId);
    }
  }, [filterRequest?.requestId, filterRequest?.reportId]);

  const handleStatusUpdate = async (reportId, nextStatus, remarks) => {
    setUpdatingStatus(true);

    try {
      const response = await api.patch(
        `/department/reports/${reportId}/status`,
        {
          status: nextStatus,
          remarks: remarks.trim(),
        }
      );

      setSelectedReport(response.data.report);

      await fetchReports();

      window.alert(response.data.message || "Report updated successfully.");
    } catch (err) {
      window.alert(
        err.response?.data?.message ||
          "Unable to update report status."
      );
    } finally {
      setUpdatingStatus(false);
    }
  };

  const clearFilters = () => {
    setSearch("");
    setStatus("");
    setCategoryId("");
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm text-slate-500">
            {isDepartment
              ? "Review and manage reports assigned to your department."
              : "Manage, review and monitor citizen-submitted reports."}
          </p>

          <h2 className="mt-1 text-2xl font-bold text-[#172B45]">
            All Reports
          </h2>
        </div>

        <button
          onClick={fetchReports}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={loading ? "animate-spin" : ""}
          />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="dashboard-card rounded-2xl border border-slate-100 bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500">Matching reports</p>
            <FileText className="text-blue-600" size={20} />
          </div>

          <p className="mt-3 text-2xl font-bold text-[#172B45]">
            {pagination.total}
          </p>
        </div>

        <div className="dashboard-card rounded-2xl border border-slate-100 bg-white p-5">
          <p className="text-sm text-slate-500">Current page</p>

          <p className="mt-3 text-2xl font-bold text-[#172B45]">
            {pagination.totalPages ? page : 0}
            <span className="text-base font-medium text-slate-400">
              {" "} / {pagination.totalPages || 0}
            </span>
          </p>
        </div>

        <div className="dashboard-card rounded-2xl border border-slate-100 bg-white p-5">
          <p className="text-sm text-slate-500">Reports displayed</p>

          <p className="mt-3 text-2xl font-bold text-[#172B45]">
            {reports.length}
          </p>
        </div>
      </div>

      <div className="dashboard-card rounded-2xl border border-slate-100 bg-white p-5">
        <div
          className={`grid grid-cols-1 gap-3 ${
            isDepartment ? "md:grid-cols-2" : "md:grid-cols-3"
          }`}
        >
          <div className="relative">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />

            <input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search tracking code or description..."
              className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-4 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 outline-none focus:border-blue-500"
          >
            <option value="">All statuses</option>

            {(isDepartment ? DEPARTMENT_STATUSES : ADMIN_STATUSES).map(
              (item) => (
                <option key={item} value={item}>
                  {STATUS_LABELS[item]}
                </option>
              )
            )}
          </select>

          {!isDepartment && (
            <select
              value={categoryId}
              onChange={(event) => {
                setCategoryId(event.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 outline-none focus:border-blue-500"
            >
              <option value="">All categories</option>

              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          )}
        </div>

        {(search || status || categoryId) && (
          <button
            onClick={clearFilters}
            className="mt-3 text-sm font-semibold text-blue-600 hover:text-blue-700"
          >
            Clear all filters
          </button>
        )}
      </div>

      <div className="dashboard-card overflow-hidden rounded-2xl border border-slate-100 bg-white">
        <div className="border-b border-slate-100 px-5 py-4">
          <h3 className="font-bold text-[#172B45]">
            Report records
          </h3>

          <p className="mt-1 text-xs text-slate-400">
            {isDepartment
              ? "Only reports assigned to your department are displayed."
              : "Latest submitted reports appear first."}
          </p>
        </div>

        {loading ? (
          <div className="flex min-h-72 flex-col items-center justify-center gap-3">
            <LoaderCircle
              size={30}
              className="animate-spin text-blue-600"
            />
            <p className="text-sm text-slate-500">
              Loading reports...
            </p>
          </div>
        ) : error ? (
          <div className="flex min-h-72 flex-col items-center justify-center px-6 text-center">
            <AlertCircle size={32} className="text-red-500" />

            <p className="mt-3 font-semibold text-slate-700">
              Unable to load reports
            </p>

            <p className="mt-1 text-sm text-slate-500">
              {error}
            </p>

            <button
              onClick={fetchReports}
              className="mt-4 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Try again
            </button>
          </div>
        ) : reports.length === 0 ? (
          <div className="flex min-h-72 flex-col items-center justify-center px-6 text-center">
            <FileText size={34} className="text-slate-300" />

            <p className="mt-3 font-semibold text-slate-700">
              No reports found
            </p>

            <p className="mt-1 text-sm text-slate-500">
              Try changing your search or filters.
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[950px] text-left">
                <thead className="bg-slate-50">
                  <tr className="text-xs uppercase tracking-wide text-slate-400">
                    <th className="px-5 py-4 font-semibold">Report</th>
                    <th className="px-5 py-4 font-semibold">Citizen</th>
                    <th className="px-5 py-4 font-semibold">Category</th>
                    {!isDepartment && (
                      <th className="px-5 py-4 font-semibold">Department</th>
                    )}
                    <th className="px-5 py-4 font-semibold">Location</th>
                    <th className="px-5 py-4 font-semibold">Status</th>
                    <th className="px-5 py-4 font-semibold">Submitted</th>
                    <th className="px-5 py-4 text-right font-semibold">
                      Action
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {reports.map((report) => (
                    <tr
                      key={report.id}
                      onClick={() => openReportDetails(report.id)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          openReportDetails(report.id);
                        }
                      }}
                      tabIndex={0}
                      role="button"
                      className="cursor-pointer transition hover:bg-blue-50/60 focus:bg-blue-50/60 focus:outline-none"
                    >
                      <td className="px-5 py-4">
                        <p className="text-sm font-bold text-[#172B45]">
                          {report.trackingCode}
                        </p>

                        <p className="mt-1 max-w-[230px] truncate text-xs text-slate-500">
                          {report.description}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <p className="text-sm font-medium text-slate-700">
                          {report.citizen?.name || "Unknown"}
                        </p>

                        <p className="mt-1 text-xs text-slate-400">
                          {report.citizen?.email ||
                            report.citizen?.phone ||
                            "—"}
                        </p>
                      </td>

                      <td className="px-5 py-4 text-sm text-slate-600">
                        {report.category?.name || "Unclassified"}
                      </td>

                      {!isDepartment && (
                        <td className="px-5 py-4 text-sm text-slate-600">
                          {report.department?.name || "Unassigned"}
                        </td>
                      )}

                      <td className="px-5 py-4">
                        <ReportLocation report={report} compact />
                      </td>

                      <td className="px-5 py-4">
                        <StatusBadge status={report.status} />
                      </td>

                      <td className="px-5 py-4 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1.5">
                          <CalendarDays size={14} />
                          {formatDate(report.createdAt)}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-right">
                        <button
                          onClick={(event) => {
                            event.stopPropagation();
                            openReportDetails(report.id);
                          }}
                          className="inline-flex items-center gap-2 rounded-lg border border-blue-100 px-3 py-2 text-xs font-semibold text-blue-600 transition hover:bg-blue-50"
                        >
                          <Eye size={15} />
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row">
              <p className="text-xs text-slate-500">
                Showing {((page - 1) * limit) + 1}–
                {Math.min(page * limit, pagination.total)} of{" "}
                {pagination.total} reports
              </p>

              <div className="flex items-center gap-2">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((current) => current - 1)}
                  className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="Previous page"
                >
                  <ChevronLeft size={17} />
                </button>

                <span className="px-2 text-sm font-semibold text-slate-600">
                  {page} / {pagination.totalPages || 1}
                </span>

                <button
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((current) => current + 1)}
                  className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="Next page"
                >
                  <ChevronRight size={17} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {detailsLoading && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/30">
          <div className="flex items-center gap-3 rounded-xl bg-white px-5 py-4 shadow-xl">
            <LoaderCircle
              size={22}
              className="animate-spin text-blue-600"
            />
            <span className="text-sm font-medium text-slate-700">
              Loading report details...
            </span>
          </div>
        </div>
      )}

      {selectedReport && (
        <ReportDetails
          report={selectedReport}
          onClose={() => setSelectedReport(null)}
          isDepartment={isDepartment}
          onStatusUpdate={handleStatusUpdate}
          updatingStatus={updatingStatus}
        />
      )}
    </div>
  );
}
