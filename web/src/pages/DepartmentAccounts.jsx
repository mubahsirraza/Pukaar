
import { useEffect, useMemo, useState } from "react";
import {
  Users, UserPlus, Search, RefreshCw, ShieldCheck, Building2,
  Mail, Phone, Copy, Check, Power, X, Eye, EyeOff, KeyRound,
  AlertCircle, CheckCircle2, Loader2, Sparkles, Pencil, LockKeyhole,
} from "lucide-react";
import api from "../services/api";

const generateTemporaryPassword = () => {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";
  const values = new Uint32Array(16);
  window.crypto.getRandomValues(values);
  return Array.from(values, (value) => alphabet[value % alphabet.length]).join("");
};

const formatDate = (date) => {
  if (!date) return "—";
  const parsed = new Date(date);
  return Number.isNaN(parsed.getTime())
    ? "—"
    : parsed.toLocaleDateString("en-PK", {
        day: "2-digit", month: "short", year: "numeric",
      });
};

const initialForm = (departmentId = "") => ({
  name: "",
  email: "",
  phone: "",
  departmentId,
  password: generateTemporaryPassword(),
});

export default function DepartmentAccounts() {
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [formData, setFormData] = useState(initialForm());
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [editingUser, setEditingUser] = useState(null);
  const [editData, setEditData] = useState({
    name: "", email: "", phone: "", departmentId: "",
  });
  const [editError, setEditError] = useState("");
  const [editSaving, setEditSaving] = useState(false);

  const [resetUser, setResetUser] = useState(null);
  const [newPassword, setNewPassword] = useState("");
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resetError, setResetError] = useState("");
  const [resetSaving, setResetSaving] = useState(false);

  const [credentials, setCredentials] = useState(null);
  const [copied, setCopied] = useState(false);
  const [statusUpdatingId, setStatusUpdatingId] = useState(null);
  const [notice, setNotice] = useState(null);
  const [error, setError] = useState("");

  const showNotice = (type, message) => {
    setNotice({ type, message });
    window.setTimeout(() => setNotice(null), 4500);
  };

  const fetchData = async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError("");

      const [usersResponse, departmentsResponse] = await Promise.all([
        api.get("/admin/department-users"),
        api.get("/admin/departments"),
      ]);

      setUsers(
        Array.isArray(usersResponse.data?.users)
          ? usersResponse.data.users
          : []
      );

      setDepartments(
        Array.isArray(departmentsResponse.data?.departments)
          ? departmentsResponse.data.departments
          : []
      );
    } catch (err) {
      console.error("Failed to load department accounts:", err);
      setError(
        err.response?.data?.message ||
          "Unable to load department accounts. Please refresh and try again."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const activeDepartments = departments.filter((department) => department.isActive);

  const statistics = useMemo(() => ({
    total: users.length,
    active: users.filter((user) => user.isActive).length,
    inactive: users.filter((user) => !user.isActive).length,
    departments: new Set(
      users.map((user) => user.departmentId).filter(Boolean)
    ).size,
  }), [users]);

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();

    return users.filter((user) => {
      const matchesSearch =
        !query ||
        user.name?.toLowerCase().includes(query) ||
        user.email?.toLowerCase().includes(query) ||
        user.phone?.toLowerCase().includes(query) ||
        user.department?.name?.toLowerCase().includes(query);

      const matchesDepartment =
        departmentFilter === "ALL" ||
        user.departmentId === departmentFilter;

      const matchesStatus =
        statusFilter === "ALL" ||
        (statusFilter === "ACTIVE" && user.isActive) ||
        (statusFilter === "INACTIVE" && !user.isActive);

      return matchesSearch && matchesDepartment && matchesStatus;
    });
  }, [users, search, departmentFilter, statusFilter]);

  // CREATE ACCOUNT
  const openCreateForm = () => {
    const firstDepartment = activeDepartments[0];
    setFormData(initialForm(firstDepartment?.id || ""));
    setFormError("");
    setShowPassword(false);
    setShowCreateForm(true);
  };

  const closeCreateForm = () => {
    if (saving) return;
    setShowCreateForm(false);
    setFormError("");
  };

  const handleCreateAccount = async (event) => {
    event.preventDefault();
    setFormError("");

    const payload = {
      name: formData.name.trim(),
      email: formData.email.trim().toLowerCase(),
      phone: formData.phone.trim() || undefined,
      departmentId: formData.departmentId,
      password: formData.password,
    };

    if (!payload.name || !payload.email || !payload.departmentId) {
      setFormError("Please complete all required fields.");
      return;
    }

    if (payload.password.length < 8 || payload.password.length > 128) {
      setFormError("Password must contain between 8 and 128 characters.");
      return;
    }

    try {
      setSaving(true);
      const response = await api.post("/admin/department-users", payload);
      const createdUser = response.data?.user;

      if (!createdUser) {
        throw new Error("The server did not return the created account.");
      }

      setCredentials({
        name: createdUser.name,
        email: createdUser.email,
        password: payload.password,
        department: createdUser.department?.name || "Department",
      });

      setCopied(false);
      setShowCreateForm(false);
      showNotice("success", "Department staff account created successfully.");
      await fetchData(true);
    } catch (err) {
      console.error("Department account creation failed:", err);
      setFormError(
        err.response?.data?.message ||
          err.message ||
          "Unable to create the account."
      );
    } finally {
      setSaving(false);
    }
  };

  // EDIT ACCOUNT
  const openEditForm = (user) => {
    setEditingUser(user);
    setEditData({
      name: user.name || "",
      email: user.email || "",
      phone: user.phone || "",
      departmentId: user.departmentId || "",
    });
    setEditError("");
  };

  const closeEditForm = () => {
    if (editSaving) return;
    setEditingUser(null);
    setEditError("");
  };

  const handleEditAccount = async (event) => {
    event.preventDefault();
    setEditError("");

    const payload = {
      name: editData.name.trim(),
      email: editData.email.trim().toLowerCase(),
      phone: editData.phone.trim(),
      departmentId: editData.departmentId,
    };

    if (!payload.name || !payload.email || !payload.departmentId) {
      setEditError("Name, email and department are required.");
      return;
    }

    try {
      setEditSaving(true);

      await api.patch(
        `/admin/department-users/${editingUser.id}`,
        payload
      );

      setEditingUser(null);
      showNotice("success", "Department staff account updated successfully.");
      await fetchData(true);
    } catch (err) {
      console.error("Department account update failed:", err);
      setEditError(
        err.response?.data?.message ||
          "Unable to update this account. Please try again."
      );
    } finally {
      setEditSaving(false);
    }
  };

  // RESET PASSWORD
  const openResetForm = (user) => {
    setResetUser(user);
    setNewPassword(generateTemporaryPassword());
    setResetError("");
    setShowResetPassword(false);
  };

  const closeResetForm = () => {
    if (resetSaving) return;
    setResetUser(null);
    setResetError("");
  };

  const handleResetPassword = async (event) => {
    event.preventDefault();
    setResetError("");

    if (newPassword.length < 8 || newPassword.length > 128) {
      setResetError("Password must contain between 8 and 128 characters.");
      return;
    }

    try {
      setResetSaving(true);

      await api.patch(
        `/admin/department-users/${resetUser.id}/reset-password`,
        { newPassword }
      );

      setCredentials({
        name: resetUser.name,
        email: resetUser.email,
        department: resetUser.department?.name || "Department",
        password: newPassword,
      });

      setCopied(false);
      setResetUser(null);
      showNotice("success", "Staff password reset successfully.");
      await fetchData(true);
    } catch (err) {
      console.error("Password reset failed:", err);
      setResetError(
        err.response?.data?.message ||
          "Unable to reset the password. Please try again."
      );
    } finally {
      setResetSaving(false);
    }
  };

  // COPY LOGIN CREDENTIALS
  const handleCopyCredentials = async () => {
    if (!credentials) return;

    const text = [
      "PUKAAR DEPARTMENT LOGIN",
      `Department: ${credentials.department}`,
      `Name: ${credentials.name}`,
      `Email: ${credentials.email}`,
      `Temporary password: ${credentials.password}`,
      "Please sign in and change your password after your first login.",
    ].join("\n");

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      showNotice("success", "Credentials copied. Share them securely.");
    } catch {
      showNotice("error", "Clipboard unavailable. Please copy the details manually.");
    }
  };

  // ACTIVATE / DEACTIVATE
  const handleStatusChange = async (user) => {
    const nextStatus = !user.isActive;

    const confirmed = window.confirm(
      nextStatus
        ? `Activate the account for ${user.name}?`
        : `Deactivate the account for ${user.name}? They will no longer be able to sign in.`
    );

    if (!confirmed) return;

    try {
      setStatusUpdatingId(user.id);

      await api.patch(`/admin/department-users/${user.id}/status`, {
        isActive: nextStatus,
      });

      showNotice(
        "success",
        nextStatus
          ? "Department account activated."
          : "Department account deactivated."
      );

      await fetchData(true);
    } catch (err) {
      console.error("Department account status update failed:", err);
      showNotice(
        "error",
        err.response?.data?.message ||
          "Unable to update this account."
      );
    } finally {
      setStatusUpdatingId(null);
    }
  };

  const inputClass =
    "h-11 w-full rounded-lg border border-slate-200 bg-white px-3.5 text-sm text-slate-700 outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-500/10";

  const modalInput = (label, value, onChange, props = {}) => (
    <div>
      <label className="mb-1.5 block text-xs font-semibold text-slate-700">
        {label}
      </label>
      <input
        className={inputClass}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        {...props}
      />
    </div>
  );

  const renderAccountActions = (user) => (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => openEditForm(user)}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-blue-200 px-3 text-xs font-semibold text-blue-700 transition hover:bg-blue-50"
      >
        <Pencil size={14} /> Edit
      </button>

      <button
        type="button"
        onClick={() => openResetForm(user)}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-amber-200 px-3 text-xs font-semibold text-amber-700 transition hover:bg-amber-50"
      >
        <KeyRound size={14} /> Reset Password
      </button>

      <button
        type="button"
        onClick={() => handleStatusChange(user)}
        disabled={statusUpdatingId === user.id}
        className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition disabled:opacity-60 ${
          user.isActive
            ? "border-rose-200 text-rose-600 hover:bg-rose-50"
            : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
        }`}
      >
        {statusUpdatingId === user.id
          ? <Loader2 size={14} className="animate-spin" />
          : <Power size={14} />}
        {user.isActive ? "Deactivate" : "Activate"}
      </button>
    </div>
  );

  return (
    <div className="space-y-7">
      {notice && (
        <div className={`fixed right-4 top-4 z-[90] flex max-w-md items-start gap-3 rounded-xl border px-4 py-3 shadow-xl ${
          notice.type === "success"
            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
            : "border-rose-200 bg-rose-50 text-rose-800"
        }`}>
          {notice.type === "success"
            ? <CheckCircle2 size={19} />
            : <AlertCircle size={19} />}
          <p className="text-sm font-medium">{notice.message}</p>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="ml-2 rounded p-0.5 opacity-70 hover:opacity-100"
            aria-label="Dismiss notification"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* PAGE HEADER */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-blue-600">
            <ShieldCheck size={15} /> Super Admin Control
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#10243E] sm:text-[28px]">
            Department Accounts
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
            Create and manage staff access for every department from one place.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => fetchData(true)}
            disabled={refreshing}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-600 shadow-sm transition hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
            Refresh
          </button>

          <button
            type="button"
            onClick={openCreateForm}
            disabled={activeDepartments.length === 0}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 text-sm font-semibold text-white shadow-lg transition hover:bg-blue-700 disabled:opacity-50"
          >
            <UserPlus size={17} /> Create Account
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <AlertCircle size={19} className="mt-0.5 shrink-0" />
          <div className="flex-1">{error}</div>
          <button
            type="button"
            onClick={() => fetchData(true)}
            className="font-semibold underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* STATISTICS */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Total Accounts", value: statistics.total, icon: Users, tone: "blue" },
          { label: "Active Accounts", value: statistics.active, icon: CheckCircle2, tone: "emerald" },
          { label: "Inactive Accounts", value: statistics.inactive, icon: Power, tone: "amber" },
          { label: "Departments With Staff", value: statistics.departments, icon: Building2, tone: "violet" },
        ].map((item) => {
          const Icon = item.icon;
          const tones = {
            blue: "bg-blue-50 text-blue-600",
            emerald: "bg-emerald-50 text-emerald-600",
            amber: "bg-amber-50 text-amber-600",
            violet: "bg-violet-50 text-violet-600",
          };

          return (
            <div
              key={item.label}
              className="dashboard-card rounded-2xl border border-slate-100 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">{item.label}</p>
                <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${tones[item.tone]}`}>
                  <Icon size={19} />
                </span>
              </div>
              <p className="mt-4 text-3xl font-bold tracking-tight text-[#10243E]">
                {item.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* CREATED / RESET CREDENTIALS */}
      {credentials && (
        <section className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                <KeyRound size={21} />
              </span>
              <div>
                <h2 className="font-bold text-emerald-950">
                  Login credentials ready
                </h2>
                <p className="mt-1 text-sm text-emerald-800">
                  Share these details securely with the staff member. This password is shown only now.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setCredentials(null)}
              className="self-end rounded-lg p-2 text-emerald-800 hover:bg-emerald-100 sm:self-start"
              aria-label="Close credentials"
            >
              <X size={18} />
            </button>
          </div>

          <div className="mt-5 grid gap-3 rounded-xl border border-emerald-200/80 bg-white p-4 sm:grid-cols-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Department</p>
              <p className="mt-1 text-sm font-semibold text-slate-800">{credentials.department}</p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Staff member</p>
              <p className="mt-1 text-sm font-semibold text-slate-800">{credentials.name}</p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Login email</p>
              <p className="mt-1 break-all text-sm font-semibold text-slate-800">{credentials.email}</p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Temporary password</p>
              <p className="mt-1 break-all font-mono text-sm font-semibold text-slate-800">{credentials.password}</p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleCopyCredentials}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              {copied ? <Check size={16} /> : <Copy size={16} />}
              {copied ? "Copied" : "Copy Login Credentials"}
            </button>
            <p className="text-xs text-emerald-800">
              Ask the staff member to change the temporary password after signing in.
            </p>
          </div>
        </section>
      )}

      {/* STAFF DIRECTORY */}
      <section className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
        <div className="border-b border-slate-100 p-5 sm:p-6">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div>
              <h2 className="text-base font-bold text-[#10243E]">Department Staff Directory</h2>
              <p className="mt-1 text-xs text-slate-500">
                {filteredUsers.length} of {users.length} accounts shown
              </p>
            </div>

            <div className="grid gap-2 sm:grid-cols-2 xl:flex">
              <div className="relative sm:col-span-2 xl:w-72">
                <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search name, email, department..."
                  className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm outline-none transition focus:border-blue-400 focus:bg-white"
                />
              </div>

              <select
                value={departmentFilter}
                onChange={(event) => setDepartmentFilter(event.target.value)}
                className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-600 outline-none"
              >
                <option value="ALL">All departments</option>
                {departments.map((department) => (
                  <option key={department.id} value={department.id}>{department.name}</option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-600 outline-none"
              >
                <option value="ALL">All statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex min-h-64 items-center justify-center gap-3 text-sm text-slate-500">
            <Loader2 size={20} className="animate-spin text-blue-600" />
            Loading department accounts...
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-6 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <Users size={25} />
            </span>
            <h3 className="mt-4 font-semibold text-[#10243E]">No department accounts found</h3>
            <p className="mt-1 max-w-md text-sm text-slate-500">
              {users.length === 0
                ? "Create the first department staff account to give a department access to Pukaar."
                : "Try changing your search or filters."}
            </p>
            {users.length === 0 && (
              <button
                type="button"
                onClick={openCreateForm}
                disabled={activeDepartments.length === 0}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                <UserPlus size={16} /> Create First Account
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[1050px] text-left">
                <thead className="bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-6 py-4">Staff Member</th>
                    <th className="px-6 py-4">Department</th>
                    <th className="px-6 py-4">Contact</th>
                    <th className="px-6 py-4">Created</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.map((user) => (
                    <tr key={user.id} className="transition hover:bg-slate-50/70">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-sm font-bold text-blue-700">
                            {user.name?.split(" ").map((part) => part[0]).slice(0, 2).join("").toUpperCase() || "DS"}
                          </span>
                          <div>
                            <p className="text-sm font-semibold text-[#10243E]">{user.name}</p>
                            <p className="mt-0.5 text-xs text-slate-400">Department Staff</p>
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        <span className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
                          <Building2 size={15} className="text-slate-400" />
                          {user.department?.name || "Unassigned"}
                        </span>
                      </td>

                      <td className="px-6 py-4">
                        <div className="space-y-1">
                          <p className="flex items-center gap-2 text-xs text-slate-600">
                            <Mail size={13} className="text-slate-400" />{user.email}
                          </p>
                          {user.phone && (
                            <p className="flex items-center gap-2 text-xs text-slate-400">
                              <Phone size={13} />{user.phone}
                            </p>
                          )}
                        </div>
                      </td>

                      <td className="px-6 py-4 text-xs text-slate-500">{formatDate(user.createdAt)}</td>

                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                          user.isActive
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-500"
                        }`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${
                            user.isActive ? "bg-emerald-500" : "bg-slate-400"
                          }`} />
                          {user.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>

                      <td className="px-6 py-4">{renderAccountActions(user)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-slate-100 md:hidden">
              {filteredUsers.map((user) => (
                <article key={user.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-sm font-bold text-blue-700">
                        {user.name?.split(" ").map((part) => part[0]).slice(0, 2).join("").toUpperCase() || "DS"}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#10243E]">{user.name}</p>
                        <p className="mt-0.5 truncate text-xs text-slate-500">{user.email}</p>
                      </div>
                    </div>

                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                      user.isActive
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-slate-500"
                    }`}>
                      {user.isActive ? "Active" : "Inactive"}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <Building2 size={13} />{user.department?.name || "Unassigned"}
                    </span>
                    {user.phone && (
                      <span className="inline-flex items-center gap-1.5">
                        <Phone size={13} />{user.phone}
                      </span>
                    )}
                    <span>Created {formatDate(user.createdAt)}</span>
                  </div>

                  {renderAccountActions(user)}
                </article>
              ))}
            </div>
          </>
        )}
      </section>

      {/* CREATE ACCOUNT MODAL */}
      {showCreateForm && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-[#081629]/60 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeCreateForm();
          }}
        >
          <section role="dialog" aria-modal="true" className="my-auto w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 px-6 py-5">
              <div>
                <div className="mb-2 inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-blue-600">
                  <Sparkles size={14} /> New staff access
                </div>
                <h2 className="text-xl font-bold text-[#10243E]">Create Department Account</h2>
                <p className="mt-1 text-sm text-slate-500">Set up login access for a department staff member.</p>
              </div>
              <button type="button" onClick={closeCreateForm} disabled={saving} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100" aria-label="Close form">
                <X size={19} />
              </button>
            </div>

            <form onSubmit={handleCreateAccount} className="space-y-4 px-6 py-5">
              {formError && (
                <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
                  <AlertCircle size={17} className="mt-0.5 shrink-0" />{formError}
                </div>
              )}

              {modalInput("Full name *", formData.name, (value) => setFormData((current) => ({ ...current, name: value })), {
                required: true, maxLength: 100, placeholder: "Enter staff member's name",
              })}

              <div className="grid gap-4 sm:grid-cols-2">
                {modalInput("Email address *", formData.email, (value) => setFormData((current) => ({ ...current, email: value })), {
                  required: true, type: "email", placeholder: "staff@department.pk",
                })}
                {modalInput("Phone number (optional)", formData.phone, (value) => setFormData((current) => ({ ...current, phone: value })), {
                  type: "tel", placeholder: "03XX XXXXXXX",
                })}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">Department *</label>
                <select
                  required
                  value={formData.departmentId}
                  onChange={(event) => setFormData((current) => ({ ...current, departmentId: event.target.value }))}
                  className={inputClass}
                >
                  <option value="" disabled>Select a department</option>
                  {activeDepartments.map((department) => (
                    <option key={department.id} value={department.id}>{department.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-700">Temporary password *</label>
                  <button
                    type="button"
                    onClick={() => setFormData((current) => ({ ...current, password: generateTemporaryPassword() }))}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600"
                  >
                    <Sparkles size={13} /> Generate new
                  </button>
                </div>
                <div className="relative">
                  <input
                    required minLength={8} maxLength={128}
                    type={showPassword ? "text" : "password"}
                    value={formData.password}
                    onChange={(event) => setFormData((current) => ({ ...current, password: event.target.value }))}
                    className={`${inputClass} pr-11 font-mono`}
                  />
                  <button type="button" onClick={() => setShowPassword((current) => !current)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" aria-label="Toggle password visibility">
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                <button type="button" onClick={closeCreateForm} disabled={saving} className="h-10 rounded-lg border border-slate-200 px-4 text-sm font-semibold text-slate-600">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
                  {saving ? <><Loader2 size={16} className="animate-spin" />Creating...</> : <><UserPlus size={16} />Create Account</>}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* EDIT ACCOUNT MODAL */}
      {editingUser && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center overflow-y-auto bg-[#081629]/60 p-4 backdrop-blur-sm">
          <section role="dialog" aria-modal="true" aria-labelledby="edit-account-title" className="my-auto w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 px-6 py-5">
              <div>
                <div className="mb-2 inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-blue-600">
                  <Pencil size={14} /> Account management
                </div>
                <h2 id="edit-account-title" className="text-xl font-bold text-[#10243E]">Edit Staff Account</h2>
                <p className="mt-1 text-sm text-slate-500">Update the staff member's information and department.</p>
              </div>
              <button type="button" onClick={closeEditForm} disabled={editSaving} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100">
                <X size={19} />
              </button>
            </div>

            <form onSubmit={handleEditAccount} className="space-y-4 px-6 py-5">
              {editError && (
                <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
                  <AlertCircle size={17} className="mt-0.5 shrink-0" />{editError}
                </div>
              )}

              {modalInput("Full name *", editData.name, (value) => setEditData((current) => ({ ...current, name: value })), {
                required: true, maxLength: 100,
              })}

              {modalInput("Email address *", editData.email, (value) => setEditData((current) => ({ ...current, email: value })), {
                required: true, type: "email",
              })}

              {modalInput("Phone number", editData.phone, (value) => setEditData((current) => ({ ...current, phone: value })), {
                type: "tel", placeholder: "03XX XXXXXXX",
              })}

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">Department *</label>
                <select
                  required
                  value={editData.departmentId}
                  onChange={(event) => setEditData((current) => ({ ...current, departmentId: event.target.value }))}
                  className={inputClass}
                >
                  <option value="" disabled>Select a department</option>
                  {activeDepartments.map((department) => (
                    <option key={department.id} value={department.id}>{department.name}</option>
                  ))}
                </select>
                <p className="mt-1.5 text-[11px] text-slate-400">
                  Changing the department changes which department's reports this staff member can access.
                </p>
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                <button type="button" onClick={closeEditForm} disabled={editSaving} className="h-10 rounded-lg border border-slate-200 px-4 text-sm font-semibold text-slate-600">
                  Cancel
                </button>
                <button type="submit" disabled={editSaving} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
                  {editSaving ? <><Loader2 size={16} className="animate-spin" />Saving...</> : <><Check size={16} />Save Changes</>}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* RESET PASSWORD MODAL */}
      {resetUser && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center overflow-y-auto bg-[#081629]/60 p-4 backdrop-blur-sm">
          <section role="dialog" aria-modal="true" aria-labelledby="reset-password-title" className="my-auto w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 px-6 py-5">
              <div>
                <div className="mb-2 inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-amber-600">
                  <LockKeyhole size={14} /> Security management
                </div>
                <h2 id="reset-password-title" className="text-xl font-bold text-[#10243E]">Reset Staff Password</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Set a new temporary password for {resetUser.name}.
                </p>
              </div>
              <button type="button" onClick={closeResetForm} disabled={resetSaving} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100">
                <X size={19} />
              </button>
            </div>

            <form onSubmit={handleResetPassword} className="space-y-4 px-6 py-5">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Account</p>
                <p className="mt-1 text-sm font-semibold text-slate-800">{resetUser.email}</p>
                <p className="mt-1 text-xs text-slate-500">{resetUser.department?.name || "Department"}</p>
              </div>

              {resetError && (
                <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
                  <AlertCircle size={17} className="mt-0.5 shrink-0" />{resetError}
                </div>
              )}

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-700">New temporary password *</label>
                  <button
                    type="button"
                    onClick={() => setNewPassword(generateTemporaryPassword())}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600"
                  >
                    <Sparkles size={13} /> Generate new
                  </button>
                </div>
                <div className="relative">
                  <input
                    required minLength={8} maxLength={128}
                    type={showResetPassword ? "text" : "password"}
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                    className={`${inputClass} pr-11 font-mono`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPassword((current) => !current)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                    aria-label="Toggle password visibility"
                  >
                    {showResetPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
                <p className="mt-1.5 text-[11px] text-slate-400">
                  The staff member's old password will stop working immediately after this reset.
                </p>
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                <button type="button" onClick={closeResetForm} disabled={resetSaving} className="h-10 rounded-lg border border-slate-200 px-4 text-sm font-semibold text-slate-600">
                  Cancel
                </button>
                <button type="submit" disabled={resetSaving} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-amber-600 px-5 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-60">
                  {resetSaving ? <><Loader2 size={16} className="animate-spin" />Resetting...</> : <><KeyRound size={16} />Reset Password</>}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
