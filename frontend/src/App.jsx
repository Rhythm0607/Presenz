import React, { useState, useEffect } from "react";
import axios from "axios";
import { 
  LayoutDashboard, 
  Camera, 
  UserCheck, 
  Users, 
  Bot, 
  Sparkles, 
  Clock, 
  Activity, 
  UserCircle2,
  RefreshCw,
  Cpu
} from "lucide-react";

import StatCard from "./components/StatCard";
import CameraStream from "./components/CameraStream";
import AttendanceTable from "./components/AttendanceTable";
import ChatBot from "./components/ChatBot";
import RegistrationPortal from "./components/RegistrationPortal";
import StudentDirectory from "./components/StudentDirectory";

export default function App() {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [students, setStudents] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [logsUpdated, setLogsUpdated] = useState(0); // Trigger to force reload
  
  // Real-time activity feed of scans detected during current session
  const [recentScans, setRecentScans] = useState([]);

  // Fetch student count and logs to compute statistics
  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const studentsRes = await axios.get("http://localhost:8000/students/");
      setStudents(studentsRes.data);
      
      const logsRes = await axios.get("http://localhost:8000/attendance/logs");
      setLogs(logsRes.data);
    } catch (err) {
      console.warn("Failed to fetch initial stats. Make sure API is online.", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [logsUpdated]);

  // Compute metrics for today
  const totalStudents = students.length;
  
  // Filter present today
  const todayStr = new Date().toISOString().split("T")[0];
  const logsToday = logs.filter(log => log.timestamp.startsWith(todayStr));
  
  const presentCount = new Set(
    logsToday
      .filter(log => log.status === "Present" || log.status === "Late")
      .map(log => log.student_id)
  ).size;
  
  const absentCount = Math.max(0, totalStudents - presentCount);
  
  const attendanceRate = totalStudents > 0 
    ? Math.round((presentCount / totalStudents) * 100) 
    : 0;

  // Real-time WebSocket detection event handler
  const handleCheckInLogged = (scanData) => {
    // 1. Add to session-based recent scans feed
    const newScan = {
      id: Date.now(),
      student_id: scanData.student_id,
      name: scanData.name,
      timestamp: new Date().toISOString(),
      status: "Present", // default or calculated status
      similarity: scanData.similarity
    };
    
    setRecentScans(prev => [newScan, ...prev].slice(0, 15)); // Limit to top 15
    
    // 2. Trigger stats reload
    setLogsUpdated(prev => prev + 1);
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-600 flex flex-col selection:bg-indigo-500/20 selection:text-indigo-900">
      
      {/* Top Banner Navigation */}
      <header className="sticky top-0 z-40 glass-panel border-b border-glass-border">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="relative flex items-center justify-center w-11 h-11 bg-gradient-to-tr from-indigo-600 to-sky-500 rounded-xl shadow-md border border-indigo-100 overflow-hidden">
              <Cpu className="w-5.5 h-5.5 text-white animate-pulse" />
            </div>
            <div>
              <span className="font-extrabold text-xl tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-slate-950 via-slate-800 to-slate-600">
                PRESEИZ
              </span>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                <span className="text-[9px] font-bold text-slate-400 tracking-wider uppercase font-mono">AI Face Core v1.0</span>
              </div>
            </div>
          </div>

          {/* Navigation Tabs */}
          <nav className="flex items-center gap-2">
            {[
              { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
              { id: "scanner", label: "Scanner", icon: Camera },
              { id: "enrollment", label: "Enrollment", icon: UserCheck },
              { id: "directory", label: "Student Directory", icon: Users },
              { id: "logs", label: "Attendance Logs", icon: Clock },
              { id: "chatbot", label: "Ask AI Analytics", icon: Bot }
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
                    active 
                      ? "bg-indigo-50 border border-indigo-200/60 text-indigo-650 font-extrabold shadow-sm scale-[1.01]" 
                      : "text-slate-500 border border-transparent hover:text-slate-800 hover:bg-slate-100/70"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="hidden sm:inline">{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Body */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8">
        
        {/* VIEW 1: Admin Dashboard */}
        {activeTab === "dashboard" && (
          <div className="space-y-8 animate-in fade-in duration-300">
            {/* Metric Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <StatCard 
                title="Total Enrolled Students" 
                value={totalStudents} 
                subtext="Registered facial matrices" 
                icon={Users} 
                color="purple" 
              />
              <StatCard 
                title="Today's Attendance Rate" 
                value={`${attendanceRate}%`} 
                subtext="Successful scans against total" 
                icon={Activity} 
                color="blue" 
              />
              <StatCard 
                title="Present Today" 
                value={presentCount} 
                subtext="Scans logged today" 
                icon={UserCheck} 
                color="green" 
              />
              <StatCard 
                title="Absent Today" 
                value={absentCount} 
                subtext="Unaccounted students" 
                icon={UserCircle2} 
                color="slate" 
              />
            </div>

            {/* Main Dashboard Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              
              {/* Left Column: Recent Real-Time Scans Feed */}
              <div className="lg:col-span-2 glass-panel p-6 rounded-2xl border border-glass-border flex flex-col h-[480px]">
                <div className="flex justify-between items-center border-b border-glass-border pb-4 mb-4">
                  <div>
                    <h3 className="font-bold text-slate-800 text-lg flex items-center gap-2">
                      <Clock className="w-5 h-5 text-indigo-500" /> Recent Scans Feed
                    </h3>
                    <p className="text-xs text-slate-450 mt-1">Real-time check-in stream of recognized students</p>
                  </div>
                  <button
                    onClick={fetchDashboardData}
                    className="p-2 bg-slate-50 border border-slate-200 rounded-xl hover:bg-slate-100 text-slate-500 hover:text-slate-800 transition"
                    title="Refresh Stats"
                  >
                    <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto pr-1 space-y-3.5">
                  {recentScans.length === 0 ? (
                    <div className="h-full flex flex-col justify-center items-center text-slate-500 text-center p-6">
                      <Camera className="w-10 h-10 text-slate-700 mb-2 animate-pulse" />
                      <p className="text-sm font-semibold text-slate-400">Stream Inactive</p>
                      <p className="text-xs text-slate-600 mt-1 max-w-xs">
                        Start the live webcam scanner to log attendance and view events here.
                      </p>
                    </div>
                  ) : (
                    recentScans.map((scan) => (
                      <div 
                        key={scan.id} 
                        className="flex items-center justify-between p-4 rounded-xl bg-slate-50/50 border border-slate-200 shadow-sm hover:border-indigo-150 transition-all duration-150"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-indigo-50 border border-indigo-100 flex items-center justify-center">
                            <UserCheck className="w-5 h-5 text-indigo-650" />
                          </div>
                          <div>
                            <p className="text-sm font-bold text-slate-800">{scan.name}</p>
                            <div className="flex items-center gap-1.5 text-[10px] text-slate-450 mt-1">
                              <span className="font-semibold font-mono">{scan.student_id}</span>
                              <span>•</span>
                              <span>Similarity {Math.round(scan.similarity * 100)}%</span>
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 border border-emerald-100 text-emerald-650">
                            Present
                          </span>
                          <p className="text-[10px] text-slate-450 font-mono mt-1.5">
                            {new Date(scan.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
              {/* Right Column: Mini Info Panel / Getting Started */}
              <div className="glass-panel p-6 rounded-2xl border border-glass-border flex flex-col justify-between h-[480px]">
                <div>
                  <h3 className="font-bold text-slate-800 text-lg flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-indigo-500" /> AI Attendance Guide
                  </h3>
                  <p className="text-xs text-slate-450 mt-1">Follow these steps to run the pipeline:</p>
 
                  <ul className="mt-5 space-y-4 text-xs text-slate-655">
                    <li className="flex gap-3">
                      <div className="w-5.5 h-5.5 shrink-0 rounded-full bg-slate-50 border border-slate-200 text-[10px] font-bold text-indigo-650 flex items-center justify-center font-mono">
                        1
                      </div>
                      <p className="leading-relaxed">
                        Go to <strong>Enrollment</strong> page, fill in student details, and capture their face from 3 angles to build reference vectors.
                      </p>
                    </li>
                    <li className="flex gap-3">
                      <div className="w-5.5 h-5.5 shrink-0 rounded-full bg-slate-50 border border-slate-200 text-[10px] font-bold text-indigo-650 flex items-center justify-center font-mono">
                        2
                      </div>
                      <p className="leading-relaxed">
                        Launch the <strong>Scanner</strong> to capture webcam frames. The WebSocket will match faces and log attendance inside a 1-hour cooldown window.
                      </p>
                    </li>
                    <li className="flex gap-3">
                      <div className="w-5.5 h-5.5 shrink-0 rounded-full bg-slate-50 border border-slate-200 text-[10px] font-bold text-indigo-650 flex items-center justify-center font-mono">
                        3
                      </div>
                      <p className="leading-relaxed">
                        Query attendance metrics using the <strong>Ask AI Analytics</strong> portal (e.g. <em>"Which department has the best attendance?"</em>).
                      </p>
                    </li>
                  </ul>
                </div>
 
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Backend API Status</span>
                  <div className="flex items-center justify-between mt-2.5">
                    <span className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
                      <span className="w-2 h-2 bg-emerald-500 rounded-full animate-ping" />
                      FastAPI Server Online
                    </span>
                    <span className="text-[10px] font-bold text-indigo-650 font-mono bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100">
                      Port 8000
                    </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

        {/* VIEW 2: Scanner (Live Stream WebSocket Check-in) */}
        {activeTab === "scanner" && (
          <div className="space-y-6 animate-in fade-in duration-300">
            <div>
              <h2 className="font-extrabold text-2xl text-slate-850">Live Camera Recognition</h2>
              <p className="text-xs text-slate-450 mt-1">
                WebSocket-driven frame stream matching faces against registered student matrices
              </p>
            </div>
            <CameraStream onCheckInLogged={handleCheckInLogged} />
          </div>
        )}

        {/* VIEW 3: Student Registration */}
        {activeTab === "enrollment" && (
          <div className="space-y-6 animate-in fade-in duration-300">
            <div>
              <h2 className="font-extrabold text-2xl text-slate-850">Enrollment Portal</h2>
              <p className="text-xs text-slate-450 mt-1">
                Upload student metadata and capture multiple baseline images to generate reference vector face coordinates
              </p>
            </div>
            <RegistrationPortal onRegistrationSuccess={fetchDashboardData} />
          </div>
        )}

        {/* VIEW 4: Student Directory */}
        {activeTab === "directory" && (
          <div className="space-y-6 animate-in fade-in duration-300">
            <div>
              <h2 className="font-extrabold text-2xl text-slate-850">Student Directory</h2>
              <p className="text-xs text-slate-450 mt-1">
                View, edit, and delete registered student profiles and baseline vector configurations
              </p>
            </div>
            <StudentDirectory studentsUpdatedTrigger={logsUpdated} onRefreshRequest={fetchDashboardData} />
          </div>
        )}

        {/* VIEW 4.5: Attendance Logs */}
        {activeTab === "logs" && (
          <div className="space-y-6 animate-in fade-in duration-300">
            <div>
              <h2 className="font-extrabold text-2xl text-slate-850">Attendance Logs</h2>
              <p className="text-xs text-slate-450 mt-1">
                Search, filter, manually override, and export check-in logs database records
              </p>
            </div>
            <AttendanceTable logsUpdatedTrigger={logsUpdated} onRefreshRequest={fetchDashboardData} />
          </div>
        )}

        {/* VIEW 5: Natural Language Chatbot Query Agent */}
        {activeTab === "chatbot" && (
          <div className="space-y-6 animate-in fade-in duration-300">
            <div>
              <h2 className="font-extrabold text-2xl text-slate-850">Ask AI Analytics</h2>
              <p className="text-xs text-slate-450 mt-1">
                Translate natural language statements to SQL queries and return conversational insights from database
              </p>
            </div>
            <ChatBot />
          </div>
        )}

      </main>

      {/* Footer */}
      <footer className="glass-panel border-t border-glass-border py-5 mt-10">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row justify-between items-center gap-3.5 text-[11px] text-slate-500">
          <p>© 2026 PRESEИZ Attendance & Analytics System. Open-source MIT License.</p>
          <div className="flex gap-4">
            <span>Powered by face_recognition & dlib</span>
            <span>•</span>
            <span>FastAPI & PostgreSQL/SQLite</span>
          </div>
        </div>
      </footer>

    </div>
  );
}
