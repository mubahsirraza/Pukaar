import { useState } from "react";

import Sidebar from "./components/layout/Sidebar";
import Header from "./components/layout/Header";
import Dashboard from "./pages/Dashboard";
import Login from "./pages/Login";
import AllReports from "./pages/AllReports";
import IssueMap from "./pages/IssueMap";
import Departments from "./pages/Departments";
import DepartmentAccounts from "./pages/DepartmentAccounts";
import IssueCategories from "./pages/IssueCategories";
import RoutingRules from "./pages/RoutingRules";
import Analytics from "./pages/Analytics";
import Citizens from "./pages/Citizens";
import Settings from "./pages/Settings";
import TransferRequests from "./pages/TransferRequests";

const SHARED_PAGES = [
  "Overview",
  "All Reports",
  "Issue Map",
  "Analytics",
];

const INITIAL_REPORT_FILTER = {
  status: "",
  severity: "",
  reportId: "",
  requestId: 0,
};

export default function App() {
  const [activePage, setActivePage] = useState("Overview");
  const [navigationHistory, setNavigationHistory] = useState([]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [reportFilter, setReportFilter] = useState(INITIAL_REPORT_FILTER);

  const [user, setUser] = useState(() => {
    const token = localStorage.getItem("pukaarToken");
    const savedUser = localStorage.getItem("pukaarUser");

    if (!token || !savedUser) return null;

    try {
      const parsedUser = JSON.parse(savedUser);

      if (!["ADMIN", "DEPARTMENT"].includes(parsedUser.role)) {
        return null;
      }

      return parsedUser;
    } catch {
      return null;
    }
  });

  const isAdmin = user?.role === "ADMIN";
  const isSuperAdmin = isAdmin && user?.isSuperAdmin === true;

  const canAccessPage = (page) => {
    if (page === "Department Accounts" || page === "Transfer Requests") {
      return isSuperAdmin;
    }
    if (isAdmin) return true;
    return SHARED_PAGES.includes(page);
  };

  const navigateToPage = (page) => {
    if (!canAccessPage(page)) return;

    if (page !== activePage) {
      setNavigationHistory((current) => [...current, activePage]);
      setActivePage(page);
    }

    setSidebarOpen(false);
  };

  const handlePageChange = (page) => {
    if (!canAccessPage(page)) return;

    if (page === "All Reports") {
      setReportFilter((current) => ({
        ...INITIAL_REPORT_FILTER,
        requestId: current.requestId + 1,
      }));
    }

    navigateToPage(page);
  };

  const handleDashboardNavigateToReports = (filters = {}) => {
    if (!canAccessPage("All Reports")) return;

    setReportFilter((current) => ({
      status: filters.status ?? "",
      severity: filters.severity ?? "",
      reportId: filters.reportId ?? "",
      requestId: current.requestId + 1,
    }));

    navigateToPage("All Reports");
  };

  const handleAnalyticsNavigateToReports = (status = "") => {
    handleDashboardNavigateToReports({ status });
  };

  const handleBack = () => {
    if (navigationHistory.length > 0) {
      const previousPage = navigationHistory[navigationHistory.length - 1];

      setNavigationHistory((current) => current.slice(0, -1));

      if (canAccessPage(previousPage)) {
        setActivePage(previousPage);
      } else {
        setActivePage("Overview");
        setNavigationHistory([]);
      }
    } else if (activePage !== "Overview") {
      setActivePage("Overview");
    }

    setSidebarOpen(false);
  };

  const handleNavigateHome = () => {
    navigateToPage("Overview");
  };

  const handleLogin = (loggedInUser) => {
    setUser(loggedInUser);
    setActivePage("Overview");
    setNavigationHistory([]);
    setSidebarOpen(false);
    setReportFilter(INITIAL_REPORT_FILTER);
  };

  const handleLogout = () => {
    localStorage.removeItem("pukaarToken");
    localStorage.removeItem("pukaarUser");

    setUser(null);
    setActivePage("Overview");
    setNavigationHistory([]);
    setSidebarOpen(false);
    setReportFilter(INITIAL_REPORT_FILTER);
  };

  const handleUserUpdate = (updatedUser) => {
    setUser(updatedUser);
    localStorage.setItem("pukaarUser", JSON.stringify(updatedUser));
  };

  if (!user) {
    return <Login onLogin={handleLogin} />;
  }

  const safeActivePage = canAccessPage(activePage) ? activePage : "Overview";
  const canGoBack =
    navigationHistory.length > 0 || safeActivePage !== "Overview";

  return (
    <div className="min-h-screen bg-[#F3F6FB]">
      <Sidebar
        activePage={safeActivePage}
        setActivePage={handlePageChange}
        onLogout={handleLogout}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        user={user}
      />

      <main className="min-h-screen min-w-0 lg:ml-64">
        <Header
          activePage={safeActivePage}
          user={user}
          onMenuClick={() => setSidebarOpen(true)}
          onBack={handleBack}
          canGoBack={canGoBack}
          onNavigateHome={handleNavigateHome}
        />

        <div className="p-4 sm:p-6 lg:p-8">
          {safeActivePage === "Overview" ? (
            <Dashboard
              user={user}
              onNavigateToReports={handleDashboardNavigateToReports}
            />
          ) : safeActivePage === "All Reports" ? (
            <AllReports user={user} filterRequest={reportFilter} />
          ) : safeActivePage === "Issue Map" ? (
            <IssueMap user={user} />
          ) : safeActivePage === "Departments" && isAdmin ? (
            <Departments user={user} />
          ) : safeActivePage === "Department Accounts" && isSuperAdmin ? (
            <DepartmentAccounts user={user} />
          ) : safeActivePage === "Transfer Requests" && isSuperAdmin ? (
            <TransferRequests user={user} />
          ) : safeActivePage === "Issue Categories" && isAdmin ? (
            <IssueCategories user={user} />
          ) : safeActivePage === "Routing Rules" && isAdmin ? (
            <RoutingRules user={user} />
          ) : safeActivePage === "Analytics" ? (
            <Analytics
              user={user}
              onNavigateToReports={handleAnalyticsNavigateToReports}
            />
          ) : safeActivePage === "Citizens" && isAdmin ? (
            <Citizens user={user} />
          ) : safeActivePage === "Settings" && isAdmin ? (
            <Settings user={user} onUserUpdate={handleUserUpdate} />
          ) : (
            <div className="dashboard-card rounded-xl border border-gray-100 bg-white p-8 shadow-sm">
              <h3 className="text-lg font-semibold text-[#10243E]">
                {safeActivePage}
              </h3>
              <p className="mt-2 text-sm text-gray-500">
                This module is not available for your account.
              </p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
