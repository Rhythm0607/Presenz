import React, { useState, useEffect } from "react";
import axios from "axios";
import { Edit2, Trash2, Search, X, CheckCircle, AlertCircle, RefreshCw, Users, ShieldAlert } from "lucide-react";

export default function StudentDirectory({ studentsUpdatedTrigger, onRefreshRequest }) {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  
  // Edit modal states
  const [editingStudent, setEditingStudent] = useState(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editDept, setEditDept] = useState("");
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editError, setEditError] = useState("");
  const [editSuccess, setEditSuccess] = useState("");

  // Delete states
  const [deletingId, setDeletingId] = useState(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);

  const departments = [
    "Computer Science",
    "Information Technology",
    "Electrical Engineering",
    "Mechanical Engineering",
    "Civil Engineering",
    "Business Administration"
  ];

  const fetchStudents = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await axios.get("http://localhost:8000/students/");
      setStudents(response.data);
    } catch (err) {
      console.error("Error loading students:", err);
      setError("Failed to retrieve student directory. Make sure backend is running.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudents();
  }, [studentsUpdatedTrigger]);

  const handleEditClick = (student) => {
    setEditingStudent(student);
    setEditName(student.name);
    setEditEmail(student.email);
    setEditDept(student.department);
    setEditError("");
    setEditSuccess("");
  };

  const handleUpdateStudent = async (e) => {
    e.preventDefault();
    setEditError("");
    setEditSuccess("");
    setEditSubmitting(true);

    try {
      await axios.put(`http://localhost:8000/students/${editingStudent.id}`, {
        name: editName.trim(),
        email: editEmail.trim(),
        department: editDept
      });

      setEditSuccess("Student profile updated successfully!");
      fetchStudents();
      if (onRefreshRequest) onRefreshRequest();

      // Auto close after success
      setTimeout(() => {
        setEditingStudent(null);
        setEditSuccess("");
      }, 1500);

    } catch (err) {
      console.error("Update failed:", err);
      setEditError(err.response?.data?.detail || "Update failed. Check field formatting.");
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleDeleteClick = (studentId) => {
    setDeletingId(studentId);
  };

  const confirmDeleteStudent = async () => {
    setDeleteSubmitting(true);
    try {
      await axios.delete(`http://localhost:8000/students/${deletingId}`);
      fetchStudents();
      if (onRefreshRequest) onRefreshRequest();
      setDeletingId(null);
    } catch (err) {
      console.error("Delete failed:", err);
      alert("Failed to delete student. Please try again.");
    } finally {
      setDeleteSubmitting(false);
    }
  };

  const formatTimestamp = (isoString) => {
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString();
    } catch (e) {
      return isoString;
    }
  };

  // Filter students based on search term
  const filteredStudents = students.filter(s => 
    s.name.toLowerCase().includes(search.toLowerCase()) ||
    s.id.toLowerCase().includes(search.toLowerCase()) ||
    s.department.toLowerCase().includes(search.toLowerCase()) ||
    s.email.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      
      {/* Search Input Bar */}
      <div className="glass-panel p-5 rounded-2xl border border-glass-border">
        <div className="relative">
          <input
            type="text"
            placeholder="Search students by name, ID, email, or department..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-slate-900/60 border border-slate-800 rounded-xl py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-purple-500 transition"
          />
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
        </div>
      </div>

      {/* Main Directory Table */}
      <div className="glass-panel rounded-2xl border border-glass-border overflow-hidden">
        <div className="p-5 border-b border-glass-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-slate-950/20">
          <div>
            <h3 className="font-bold text-white text-lg">Enrolled Students Registry</h3>
            <p className="text-xs text-slate-500">Directory of registered student profiles containing baseline embeddings</p>
          </div>
          <div className="text-xs text-slate-400 font-medium">
            Total Enrolled: <span className="text-purple-400 font-bold">{students.length}</span>
          </div>
        </div>

        {/* Table Viewport */}
        <div className="overflow-x-auto w-full">
          {loading ? (
            <div className="p-20 text-center flex flex-col justify-center items-center">
              <RefreshCw className="w-8 h-8 text-purple-500 animate-spin mb-3" />
              <p className="text-slate-400 text-sm">Querying student registry...</p>
            </div>
          ) : error ? (
            <div className="p-20 text-center flex flex-col justify-center items-center text-red-400">
              <AlertCircle className="w-10 h-10 mb-3" />
              <p className="text-sm font-semibold">{error}</p>
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="p-20 text-center flex flex-col justify-center items-center text-slate-500">
              <Users className="w-12 h-12 mb-3 text-slate-700" />
              <p className="text-sm font-semibold text-slate-400">No Students Found</p>
              <p className="text-xs text-slate-600 mt-1">Try registering students or modifying your search query.</p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-glass-border text-[11px] font-bold text-slate-400 tracking-wider bg-slate-950/40 uppercase">
                  <th className="py-4 px-6">Date Enrolled</th>
                  <th className="py-4 px-6">Student ID</th>
                  <th className="py-4 px-6">Full Name</th>
                  <th className="py-4 px-6">Email Address</th>
                  <th className="py-4 px-6">Department</th>
                  <th className="py-4 px-6 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {filteredStudents.map((student) => (
                  <tr key={student.id} className="hover:bg-slate-900/20 transition-colors">
                    <td className="py-3.5 px-6 text-sm text-slate-300 font-mono">
                      {formatTimestamp(student.created_at)}
                    </td>
                    <td className="py-3.5 px-6 text-sm text-purple-400 font-semibold font-mono">
                      {student.id}
                    </td>
                    <td className="py-3.5 px-6 text-sm text-white font-medium">
                      {student.name}
                    </td>
                    <td className="py-3.5 px-6 text-sm text-slate-300">
                      {student.email}
                    </td>
                    <td className="py-3.5 px-6 text-sm text-slate-400">
                      {student.department}
                    </td>
                    <td className="py-3.5 px-6 text-center">
                      <div className="flex justify-center gap-2">
                        <button
                          onClick={() => handleEditClick(student)}
                          className="p-1.5 hover:bg-purple-500/10 text-purple-400 rounded-lg transition"
                          title="Edit Student Info"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteClick(student.id)}
                          className="p-1.5 hover:bg-red-500/10 text-red-400 rounded-lg transition"
                          title="Delete Student Profile"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Edit Student Modal Overlay */}
      {editingStudent && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-md rounded-2xl border border-glass-border overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="p-5 border-b border-glass-border flex items-center justify-between bg-slate-900/40">
              <h3 className="font-bold text-white text-lg">Edit Student Profile</h3>
              <button
                onClick={() => setEditingStudent(null)}
                className="p-1.5 hover:bg-slate-800 text-slate-400 hover:text-white rounded-lg transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateStudent} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-2 uppercase tracking-wide">Student ID (Read-only)</label>
                <input
                  type="text"
                  value={editingStudent.id}
                  disabled
                  className="w-full bg-slate-950 border border-slate-800/60 text-slate-500 rounded-xl py-2.5 px-3.5 text-sm font-mono uppercase cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-2 uppercase tracking-wide">Full Name</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl py-2.5 px-3.5 text-sm text-white focus:outline-none focus:border-purple-500 transition"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-2 uppercase tracking-wide">Email Address</label>
                <input
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  required
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl py-2.5 px-3.5 text-sm text-white focus:outline-none focus:border-purple-500 transition"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-2 uppercase tracking-wide">Department</label>
                <select
                  value={editDept}
                  onChange={(e) => setEditDept(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl py-2.5 px-3.5 text-sm text-slate-300 focus:outline-none focus:border-purple-500 transition"
                >
                  {departments.map((dept, i) => (
                    <option key={i} value={dept}>{dept}</option>
                  ))}
                </select>
              </div>

              {editError && (
                <div className="flex items-center gap-2 bg-red-500/10 text-red-400 p-3 rounded-xl border border-red-500/15 text-xs font-medium">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <p>{editError}</p>
                </div>
              )}

              {editSuccess && (
                <div className="flex items-center gap-2 bg-green-500/10 text-green-400 p-3 rounded-xl border border-green-500/15 text-xs font-medium">
                  <CheckCircle className="w-4 h-4 shrink-0" />
                  <p>{editSuccess}</p>
                </div>
              )}

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingStudent(null)}
                  className="px-4 py-2.5 bg-slate-900 border border-slate-800 text-slate-300 rounded-xl text-xs font-bold hover:bg-slate-800 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editSubmitting}
                  className="px-5 py-2.5 bg-purple-600 hover:bg-purple-500 disabled:bg-purple-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition"
                >
                  {editSubmitting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : null}
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal Overlay */}
      {deletingId && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-sm rounded-2xl border border-glass-border overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="p-5 border-b border-glass-border flex items-center justify-between bg-slate-900/40">
              <h3 className="font-bold text-white text-lg">Confirm Deletion</h3>
              <button
                onClick={() => setDeletingId(null)}
                className="p-1.5 hover:bg-slate-800 text-slate-400 hover:text-white rounded-lg transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="flex items-start gap-3 text-amber-400 bg-amber-500/10 p-4 rounded-xl border border-amber-500/15">
                <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
                <div className="text-xs">
                  <p className="font-bold">Warning: Permanent Action</p>
                  <p className="mt-1 text-slate-400">
                    Deleting student <strong>{deletingId}</strong> will permanently remove all their associated face embeddings and check-in logs. This action cannot be undone.
                  </p>
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setDeletingId(null)}
                  className="px-4 py-2.5 bg-slate-900 border border-slate-800 text-slate-300 rounded-xl text-xs font-bold hover:bg-slate-800 transition"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmDeleteStudent}
                  disabled={deleteSubmitting}
                  className="px-5 py-2.5 bg-red-600 hover:bg-red-500 disabled:bg-red-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition"
                >
                  {deleteSubmitting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : null}
                  Delete Student
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
