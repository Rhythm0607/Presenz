import React, { useState, useEffect } from "react";
import axios from "axios";
import { Download, Search, Calendar, Filter, UserPlus, X, RefreshCw, AlertCircle } from "lucide-react";

export default function AttendanceTable({ logsUpdatedTrigger, onRefreshRequest }) {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  
  // Filtering states
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [department, setDepartment] = useState("");
  const [search, setSearch] = useState("");
  
  // Manual check-in modal states
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualId, setManualId] = useState("");
  const [manualStatus, setManualStatus] = useState("Present");
  const [modalError, setModalError] = useState("");
  const [modalSuccess, setModalSuccess] = useState("");
  const [modalSubmitting, setModalSubmitting] = useState(false);

  // Departments list (for dropdown filter)
  const departments = [
    "Computer Science",
    "Information Technology",
    "Electrical Engineering",
    "Mechanical Engineering",
    "Civil Engineering",
    "Business Administration"
  ];

  // Fetch logs from backend
  const fetchLogs = async () => {
    setLoading(true);
    setError("");
    try {
      const params = {};
      if (startDate) params.start_date = startDate;
      if (endDate) params.end_date = endDate;
      if (department) params.department = department;
      if (search) params.search = search;

      const response = await axios.get("http://localhost:8000/attendance/logs", { params });
      setLogs(response.data);
    } catch (err) {
      console.error("Error fetching logs:", err);
      setError("Failed to load attendance logs. Ensure API is running.");
    } finally {
      setLoading(false);
    }
  };

  // Trigger load on filter changes or manual trigger from dashboard
  useEffect(() => {
    fetchLogs();
  }, [startDate, endDate, department, logsUpdatedTrigger]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchLogs();
  };

  const handleResetFilters = () => {
    setStartDate("");
    setEndDate("");
    setDepartment("");
    setSearch("");
    setTimeout(fetchLogs, 50);
  };

  // Handle Export CSV
  const handleExportCSV = () => {
    const params = new URLSearchParams();
    if (startDate) params.append("start_date", startDate);
    if (endDate) params.append("end_date", endDate);
    if (department) params.append("department", department);
    if (search) params.append("search", search);

    const exportUrl = `http://localhost:8000/attendance/export?${params.toString()}`;
    window.open(exportUrl, "_blank");
  };

  // Handle Manual Log Submission
  const handleManualCheckIn = async (e) => {
    e.preventDefault();
    setModalError("");
    setModalSuccess("");
    
    if (!manualId.strip) {
      // Basic check
      if (!manualId.trim()) {
        setModalError("Please enter a valid Student ID.");
        return;
      }
    }
    
    setModalSubmitting(true);
    try {
      const response = await axios.post("http://localhost:8000/attendance/log", {
        student_id: manualId.trim(),
        status: manualStatus,
        method: "Manual Override"
      });
      
      setModalSuccess(response.data.message || "Attendance logged successfully!");
      setManualId("");
      
      // Reload logs
      fetchLogs();
      if (onRefreshRequest) onRefreshRequest();
      
      // Auto close modal after a short delay
      setTimeout(() => {
        setShowManualModal(false);
        setModalSuccess("");
      }, 1500);
      
    } catch (err) {
      console.error("Error writing manual log:", err);
      setModalError(err.response?.data?.detail || "Failed to log attendance. Check Student ID.");
    } finally {
      setModalSubmitting(false);
    }
  };

  const formatTimestamp = (isoString) => {
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString() + " " + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch (e) {
      return isoString;
    }
  };

  return (
    <div className="space-y-6">
      {/* Search and Filters Bar */}
      <div className="glass-panel p-5 rounded-2xl border border-glass-border">
        <form onSubmit={handleSearchSubmit} className="flex flex-col md:flex-row md:items-end gap-4">
          {/* Search bar */}
          <div className="flex-1">
            <label className="block text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wider">Search Student</label>
            <div className="relative">
              <input
                type="text"
                placeholder="Search by ID or Name..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-slate-900/60 border border-slate-800 rounded-xl py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-purple-500 transition"
              />
              <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
            </div>
          </div>

          {/* Department filter */}
          <div className="w-full md:w-48">
            <label className="block text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wider">Department</label>
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full bg-slate-900/60 border border-slate-800 rounded-xl py-2.5 px-3.5 text-sm text-slate-300 focus:outline-none focus:border-purple-500 transition"
            >
              <option value="">All Departments</option>
              {departments.map((dept, i) => (
                <option key={i} value={dept}>{dept}</option>
              ))}
            </select>
          </div>

          {/* Date range filters */}
          <div className="w-full md:w-auto flex gap-3">
            <div className="w-full md:w-36">
              <label className="block text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wider">Start Date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full bg-slate-900/60 border border-slate-800 rounded-xl py-2 px-3 text-sm text-slate-300 focus:outline-none focus:border-purple-500 transition"
              />
            </div>
            <div className="w-full md:w-36">
              <label className="block text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wider">End Date</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full bg-slate-900/60 border border-slate-800 rounded-xl py-2 px-3 text-sm text-slate-300 focus:outline-none focus:border-purple-500 transition"
              />
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-2 w-full md:w-auto">
            <button
              type="submit"
              className="flex-1 md:flex-none px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-sm font-semibold transition border border-slate-700"
            >
              Apply
            </button>
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-3.5 py-2.5 bg-slate-900 hover:bg-slate-800 text-slate-400 rounded-xl text-sm transition border border-slate-800"
              title="Reset Filters"
            >
              Clear
            </button>
          </div>
        </form>
      </div>

      {/* Main Table Card */}
      <div className="glass-panel rounded-2xl border border-glass-border overflow-hidden">
        <div className="p-5 border-b border-glass-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-slate-950/20">
          <div>
            <h3 className="font-bold text-white text-lg">Attendance Logs</h3>
            <p className="text-xs text-slate-500">List of student sign-ins logged by camera or manually</p>
          </div>

          <div className="flex gap-3">
            <button
              onClick={() => setShowManualModal(true)}
              className="px-4 py-2 bg-purple-600/10 hover:bg-purple-600/20 text-purple-400 border border-purple-500/20 rounded-xl text-xs font-bold flex items-center gap-2 transition"
            >
              <UserPlus className="w-3.5 h-3.5" /> Manual Check-in
            </button>
            <button
              onClick={handleExportCSV}
              disabled={logs.length === 0}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:hover:bg-slate-800 text-slate-200 border border-slate-700 rounded-xl text-xs font-bold flex items-center gap-2 transition"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
          </div>
        </div>

        {/* Table Viewport */}
        <div className="overflow-x-auto w-full">
          {loading ? (
            <div className="p-20 text-center flex flex-col justify-center items-center">
              <RefreshCw className="w-8 h-8 text-purple-500 animate-spin mb-3" />
              <p className="text-slate-400 text-sm">Querying database logs...</p>
            </div>
          ) : error ? (
            <div className="p-20 text-center flex flex-col justify-center items-center text-red-400">
              <AlertCircle className="w-10 h-10 mb-3" />
              <p className="text-sm font-semibold">{error}</p>
            </div>
          ) : logs.length === 0 ? (
            <div className="p-20 text-center flex flex-col justify-center items-center text-slate-500">
              <Calendar className="w-12 h-12 mb-3 text-slate-700" />
              <p className="text-sm font-semibold text-slate-400">No Check-in Logs Found</p>
              <p className="text-xs text-slate-600 mt-1">Try modifying your filters or registering check-ins.</p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-glass-border text-[11px] font-bold text-slate-400 tracking-wider bg-slate-950/40 uppercase">
                  <th className="py-4 px-6">Timestamp</th>
                  <th className="py-4 px-6">Student ID</th>
                  <th className="py-4 px-6">Name</th>
                  <th className="py-4 px-6">Department</th>
                  <th className="py-4 px-6">Method</th>
                  <th className="py-4 px-6 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-900/20 transition-colors">
                    <td className="py-3.5 px-6 text-sm text-slate-300 font-mono">
                      {formatTimestamp(log.timestamp)}
                    </td>
                    <td className="py-3.5 px-6 text-sm text-slate-400 font-semibold font-mono">
                      {log.student_id}
                    </td>
                    <td className="py-3.5 px-6 text-sm text-white font-medium">
                      {log.name}
                    </td>
                    <td className="py-3.5 px-6 text-sm text-slate-400">
                      {log.department}
                    </td>
                    <td className="py-3.5 px-6 text-xs text-slate-400">
                      <span className="bg-slate-800/60 px-2.5 py-1 rounded-md border border-slate-700/50">
                        {log.method}
                      </span>
                    </td>
                    <td className="py-3.5 px-6 text-center">
                      <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                        log.status === "Present" ? "bg-green-500/10 border-green-500/25 text-green-400" :
                        log.status === "Late" ? "bg-amber-500/10 border-amber-500/25 text-amber-400" :
                        "bg-red-500/10 border-red-500/25 text-red-400"
                      }`}>
                        {log.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Manual Check-in Modal Overlay */}
      {showManualModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-md rounded-2xl border border-glass-border overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="p-5 border-b border-glass-border flex items-center justify-between bg-slate-900/40">
              <h3 className="font-bold text-white text-lg">Manual Check-In Override</h3>
              <button
                onClick={() => setShowManualModal(false)}
                className="p-1.5 hover:bg-slate-800 text-slate-400 hover:text-white rounded-lg transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleManualCheckIn} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-2 uppercase tracking-wide">Student ID</label>
                <input
                  type="text"
                  placeholder="e.g. STU12345"
                  value={manualId}
                  onChange={(e) => setManualId(e.target.value)}
                  required
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl py-2.5 px-3.5 text-sm text-white focus:outline-none focus:border-purple-500 transition font-mono uppercase"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-2 uppercase tracking-wide">Status</label>
                <div className="grid grid-cols-3 gap-2">
                  {["Present", "Late", "Absent"].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setManualStatus(st)}
                      className={`py-2 px-3 rounded-xl border text-xs font-bold transition ${
                        manualStatus === st
                          ? st === "Present" ? "bg-green-500/10 border-green-500/50 text-green-400" :
                            st === "Late" ? "bg-amber-500/10 border-amber-500/50 text-amber-400" :
                            "bg-red-500/10 border-red-500/50 text-red-400"
                          : "bg-slate-950 border-slate-800/80 text-slate-400 hover:bg-slate-800/50"
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              {modalError && (
                <div className="flex items-center gap-2 bg-red-500/10 text-red-400 p-3 rounded-xl border border-red-500/15 text-xs font-medium">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <p>{modalError}</p>
                </div>
              )}

              {modalSuccess && (
                <div className="flex items-center gap-2 bg-green-500/10 text-green-400 p-3 rounded-xl border border-green-500/15 text-xs font-medium">
                  <CheckCircle className="w-4 h-4 shrink-0" />
                  <p>{modalSuccess}</p>
                </div>
              )}

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowManualModal(false)}
                  className="px-4 py-2.5 bg-slate-900 border border-slate-800 text-slate-300 rounded-xl text-xs font-bold hover:bg-slate-800 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalSubmitting}
                  className="px-5 py-2.5 bg-purple-600 hover:bg-purple-500 disabled:bg-purple-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition shadow-lg shadow-purple-600/10"
                >
                  {modalSubmitting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : null}
                  Submit Check-In
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
