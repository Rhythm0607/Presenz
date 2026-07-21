import React, { useState, useRef, useEffect } from "react";
import axios from "axios";
import { Camera, CameraOff, PlusCircle, AlertCircle, CheckCircle, Trash2, RefreshCw } from "lucide-react";

export default function RegistrationPortal({ onRegistrationSuccess }) {
  // Student form fields
  const [studentId, setStudentId] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [department, setDepartment] = useState("Computer Science");
  
  // Photo states (straight, left, right)
  const [photos, setPhotos] = useState({
    straight: null,
    left: null,
    right: null
  });

  // Camera viewport states
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState("");
  
  // Submit feedback
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const departments = [
    "Computer Science",
    "Information Technology",
    "Electrical Engineering",
    "Mechanical Engineering",
    "Civil Engineering",
    "Business Administration"
  ];

  // Start webcam feed for photo capturing
  const startCamera = async () => {
    try {
      setCameraError("");
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480 }
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
      setCameraActive(true);
    } catch (err) {
      console.error("Camera capture access failed:", err);
      setCameraError("Unable to access camera for capturing photos.");
    }
  };

  // Stop camera feed
  const stopCamera = () => {
    setCameraActive(false);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
    }
  };

  // Capture frame to base64
  const capturePhoto = (position) => {
    if (!videoRef.current) return;
    
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 480;
    const ctx = canvas.getContext("2d");
    
    // Draw current video frame to canvas
    ctx.drawImage(videoRef.current, 0, 0, 640, 480);
    
    // Convert to base64 string
    const base64Data = canvas.toDataURL("image/jpeg", 0.9);
    
    // Update photos state
    setPhotos(prev => ({
      ...prev,
      [position]: base64Data
    }));
  };

  const removePhoto = (position) => {
    setPhotos(prev => ({
      ...prev,
      [position]: null
    }));
  };

  // Submit enrollment payload to backend
  const handleRegister = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    // Validation checks
    if (!photos.straight || !photos.left || !photos.right) {
      setErrorMsg("You must capture all 3 face angles (straight, left, right) to enroll.");
      return;
    }

    setSubmitting(true);
    try {
      const facesPayload = [
        { label: "straight", image_base64: photos.straight },
        { label: "left", image_base64: photos.left },
        { label: "right", image_base64: photos.right }
      ];

      const response = await axios.post("http://localhost:8000/students/register", {
        id: studentId.trim(),
        name: name.trim(),
        email: email.trim(),
        department: department,
        faces: facesPayload
      });

      setSuccessMsg(response.data.message || "Student enrolled successfully!");
      
      // Reset form & photos
      setStudentId("");
      setName("");
      setEmail("");
      setPhotos({ straight: null, left: null, right: null });
      
      // Stop camera
      stopCamera();
      
      // Callback
      if (onRegistrationSuccess) onRegistrationSuccess();

    } catch (err) {
      console.error("Registration error:", err);
      setErrorMsg(err.response?.data?.detail || "Registration failed. Ensure photos clearly show one face.");
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  return (
    <div className="glass-panel p-6 rounded-2xl border border-glass-border bg-white">
      <div className="border-b border-slate-200 pb-4 mb-6">
        <h3 className="font-bold text-slate-800 text-lg">Student Enrollment Portal</h3>
        <p className="text-xs text-slate-500 mt-1">Register new student metadata and capture baseline facial embeddings</p>
      </div>

      <form onSubmit={handleRegister} className="flex flex-col lg:flex-row gap-8">
        {/* Metadata Details Form */}
        <div className="flex-1 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-2 uppercase tracking-wide">Student ID</label>
              <input
                type="text"
                placeholder="e.g. STU12345"
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                required
                disabled={submitting}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3.5 text-sm text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white transition font-mono uppercase"
              />
            </div>
            
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-2 uppercase tracking-wide">Full Name</label>
              <input
                type="text"
                placeholder="e.g. John Doe"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                disabled={submitting}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3.5 text-sm text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white transition"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-2 uppercase tracking-wide">Email Address</label>
              <input
                type="email"
                placeholder="e.g. john.doe@university.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={submitting}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3.5 text-sm text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white transition"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 mb-2 uppercase tracking-wide">Department</label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                disabled={submitting}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3.5 text-sm text-slate-600 focus:outline-none focus:border-indigo-500 focus:bg-white transition"
              >
                {departments.map((dept, i) => (
                  <option key={i} value={dept}>{dept}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Feedback messages */}
          {errorMsg && (
            <div className="flex items-center gap-2 bg-red-50 text-red-650 p-3.5 rounded-xl border border-red-200 text-xs font-semibold">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <p>{errorMsg}</p>
            </div>
          )}

          {successMsg && (
            <div className="flex items-center gap-2 bg-green-50 text-green-655 p-3.5 rounded-xl border border-green-200 text-xs font-semibold">
              <CheckCircle className="w-5 h-5 shrink-0" />
              <p>{successMsg}</p>
            </div>
          )}

          {/* Submit Action */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 bg-indigo-600 hover:bg-indigo-550 disabled:bg-indigo-850 text-white rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition shadow-sm"
            >
              {submitting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" /> Processing Facial Vectors...
                </>
              ) : (
                <>
                  <PlusCircle className="w-4 h-4" /> Enroll Student Profile
                </>
              )}
            </button>
          </div>
        </div>

        {/* Capture Faces Camera Module */}
        <div className="w-full lg:w-96 flex flex-col gap-5">
          <label className="block text-xs font-bold text-slate-500 uppercase tracking-wide">
            Face Capture Baseline (3 Positions)
          </label>

          {/* Live Camera Box */}
          <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-slate-100 border border-slate-200 flex items-center justify-center">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`w-full h-full object-cover scale-x-[-1] ${cameraActive ? "block" : "hidden"}`}
            />
            {cameraActive && (
              <div className="absolute inset-0 border-2 border-dashed border-indigo-550/40 pointer-events-none m-6 rounded-lg flex items-center justify-center">
                <div className="text-[10px] text-indigo-655 bg-white/95 border border-indigo-150 px-2 py-1 rounded font-bold uppercase shadow-sm">
                  Align Face Here
                </div>
              </div>
            )}
            {!cameraActive && (
              <div className="flex flex-col items-center text-center p-4">
                <CameraOff className="w-10 h-10 text-slate-300 mb-2 animate-pulse" />
                {cameraError ? (
                  <p className="text-xs text-red-655 px-4">{cameraError}</p>
                ) : (
                  <>
                    <p className="text-xs text-slate-500 font-semibold">Webcam Capture Inactive</p>
                    <button
                      type="button"
                      onClick={startCamera}
                      className="mt-3 px-3.5 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-650 rounded-lg text-xs font-bold transition border border-slate-200"
                    >
                      Start Camera
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Capture Actions Grid */}
          <div className="grid grid-cols-3 gap-3">
            {[
              { key: "straight", label: "Straight Face" },
              { key: "left", label: "Turn Left" },
              { key: "right", label: "Turn Right" }
            ].map((pos) => (
              <div key={pos.key} className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => capturePhoto(pos.key)}
                  disabled={!cameraActive}
                  className={`py-2 px-2 rounded-xl text-[10px] font-bold text-center transition border ${
                    photos[pos.key]
                      ? "bg-emerald-50 border-emerald-250 text-emerald-650"
                      : "bg-slate-50 border-slate-200 text-slate-555 hover:bg-slate-100 disabled:opacity-40"
                  }`}
                >
                  <Camera className="w-3.5 h-3.5 mx-auto mb-1 opacity-70" />
                  {pos.label}
                </button>

                {/* Captured Photo thumbnail */}
                {photos[pos.key] ? (
                  <div className="relative group aspect-[4/3] rounded-lg overflow-hidden border border-slate-200 shadow-sm">
                    <img src={photos[pos.key]} alt={pos.key} className="w-full h-full object-cover scale-x-[-1]" />
                    <button
                      type="button"
                      onClick={() => removePhoto(pos.key)}
                      className="absolute inset-0 bg-red-600/90 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition duration-150"
                      title="Delete Capture"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="aspect-[4/3] rounded-lg border border-dashed border-slate-200 bg-slate-50 flex items-center justify-center text-[9px] text-slate-400 italic">
                    No image
                  </div>
                )}
              </div>
            ))}
          </div>

          {cameraActive && (
            <button
              type="button"
              onClick={stopCamera}
              className="py-1.5 w-full bg-red-50 hover:bg-red-100/80 border border-red-200 text-red-650 rounded-lg text-xs font-bold transition"
            >
              Turn Off Camera
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
