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
            className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 pl-10 pr-4 text-sm text-slate-750 placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:bg-white transition"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
        </div>
      </div>

      {/* Main Directory Table */}
      <div className="glass-panel rounded-2xl border border-glass-border overflow-hidden">
        <div className="p-5 border-b border-glass-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-slate-50/50">
          <div>
            <h3 className="font-bold text-slate-800 text-lg">Enrolled Students Registry</h3>
            <p className="text-xs text-slate-500">Directory of registered student profiles containing baseline embeddings</p>
          </div>
          <div className="text-xs text-slate-500 font-semibold">
            Total Enrolled: <span className="text-indigo-600 font-extrabold">{students.length}</span>
          </div>
        </div>

        {/* Table Viewport */}
        <div className="overflow-x-auto w-full">
          {loading ? (
            <div className="p-20 text-center flex flex-col justify-center items-center">
              <RefreshCw className="w-8 h-8 text-indigo-650 animate-spin mb-3" />
              <p className="text-slate-500 text-sm">Querying student registry...</p>
            </div>
          ) : error ? (
            <div className="p-20 text-center flex flex-col justify-center items-center text-red-650">
              <AlertCircle className="w-10 h-10 mb-3" />
              <p className="text-sm font-semibold">{error}</p>
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="p-20 text-center flex flex-col justify-center items-center text-slate-500">
              <Users className="w-12 h-12 mb-3 text-slate-300" />
              <p className="text-sm font-semibold text-slate-550">No Students Found</p>
              <p className="text-xs text-slate-450 mt-1">Try registering students or modifying your search query.</p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-bold text-slate-450 tracking-wider bg-slate-50 uppercase">
                  <th className="py-4 px-6">Date Enrolled</th>
                  <th className="py-4 px-6">Student ID</th>
                  <th className="py-4 px-6">Full Name</th>
                  <th className="py-4 px-6">Email Address</th>
                  <th className="py-4 px-6">Department</th>
                  <th className="py-4 px-6 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredStudents.map((student) => (
                  <tr key={student.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-3.5 px-6 text-sm text-slate-600 font-mono">
                      {formatTimestamp(student.created_at)}
                    </td>
                    <td className="py-3.5 px-6 text-sm text-indigo-650 font-bold font-mono">
                      {student.id}
                    </td>
                    <td className="py-3.5 px-6 text-sm text-slate-800 font-medium">
                      {student.name}
                    </td>
                    <td className="py-3.5 px-6 text-sm text-slate-600">
                      {student.email}
                    </td>
                    <td className="py-3.5 px-6 text-sm text-slate-500">
                      {student.department}
                    </td>
                    <td className="py-3.5 px-6 text-center">
                      <div className="flex justify-center gap-2">
                        <button
                          onClick={() => handleEditClick(student)}
                          className="p-1.5 hover:bg-indigo-50 text-indigo-600 rounded-lg transition"
                          title="Edit Student Info"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteClick(student.id)}
                          className="p-1.5 hover:bg-red-50 text-red-650 rounded-lg transition"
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
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-md rounded-2xl border border-slate-200 overflow-hidden shadow-xl animate-in fade-in zoom-in-95 duration-150 bg-white">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <h3 className="font-bold text-slate-800 text-base">Edit Student Profile</h3>
              <button
                onClick={() => setEditingStudent(null)}
                className="p-1.5 hover:bg-slate-100 text-slate-400 hover:text-slate-800 rounded-lg transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateStudent} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-2 uppercase tracking-wide">Student ID (Read-only)</label>
                <input
                  type="text"
                  value={editingStudent.id}
                  disabled
                  className="w-full bg-slate-100 border border-slate-200 text-slate-500 rounded-xl py-2.5 px-3.5 text-sm font-mono uppercase cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 mb-2 uppercase tracking-wide">Full Name</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3.5 text-sm text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white transition"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 mb-2 uppercase tracking-wide">Email Address</label>
                <input
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  required
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3.5 text-sm text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white transition"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 mb-2 uppercase tracking-wide">Department</label>
                <select
                  value={editDept}
                  onChange={(e) => setEditDept(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3.5 text-sm text-slate-600 focus:outline-none focus:border-indigo-500 focus:bg-white transition"
                >
                  {departments.map((dept, i) => (
                    <option key={i} value={dept}>{dept}</option>
                  ))}
                </select>
              </div>

              {editError && (
                <div className="flex items-center gap-2 bg-red-50 text-red-655 p-3 rounded-xl border border-red-200 text-xs font-semibold">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <p>{editError}</p>
                </div>
              )}

              {editSuccess && (
                <div className="flex items-center gap-2 bg-green-50 text-green-655 p-3 rounded-xl border border-green-200 text-xs font-semibold">
                  <CheckCircle className="w-4 h-4 shrink-0" />
                  <p>{editSuccess}</p>
                </div>
              )}

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingStudent(null)}
                  className="px-4 py-2.5 bg-slate-50 border border-slate-200 text-slate-550 rounded-xl text-xs font-bold hover:bg-slate-100 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editSubmitting}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-550 disabled:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition shadow-sm"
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
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-sm rounded-2xl border border-slate-200 overflow-hidden shadow-xl animate-in fade-in zoom-in-95 duration-150 bg-white">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <h3 className="font-bold text-slate-800 text-base">Confirm Deletion</h3>
              <button
                onClick={() => setDeletingId(null)}
                className="p-1.5 hover:bg-slate-100 text-slate-400 hover:text-slate-800 rounded-lg transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="flex items-start gap-3 text-amber-700 bg-amber-50 p-4 rounded-xl border border-amber-200">
                <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
                <div className="text-xs">
                  <p className="font-bold text-amber-800">Warning: Permanent Action</p>
                  <p className="mt-1 text-slate-600 leading-relaxed">
                    Deleting student <strong>{deletingId}</strong> will permanently remove all their associated face embeddings and check-in logs. This action cannot be undone.
                  </p>
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setDeletingId(null)}
                  className="px-4 py-2.5 bg-slate-50 border border-slate-200 text-slate-550 rounded-xl text-xs font-bold hover:bg-slate-100 transition"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmDeleteStudent}
                  disabled={deleteSubmitting}
                  className="px-5 py-2.5 bg-red-600 hover:bg-red-550 disabled:bg-red-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition shadow-sm"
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
