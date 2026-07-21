import React, { useEffect, useRef, useState } from "react";
import { Camera, CameraOff, AlertCircle, CheckCircle, RefreshCw } from "lucide-react";

export default function CameraStream({ onCheckInLogged }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const wsRef = useRef(null);
  const streamRef = useRef(null);
  const intervalRef = useRef(null);

  const [isActive, setIsActive] = useState(false);
  const [similarityThreshold, setSimilarityThreshold] = useState(0.88);
  const [status, setStatus] = useState("Disconnected");
  const [detectedFaces, setDetectedFaces] = useState([]);
  const [errorMessage, setErrorMessage] = useState("");
  
  // Play synthesizer audio chime
  const playChime = (type = "success") => {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioContext();
      const now = ctx.currentTime;
      
      if (type === "success") {
        // Ascending chime (C5 -> E5 -> G5)
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();
        
        osc1.type = "sine";
        osc2.type = "sine";
        
        osc1.frequency.setValueAtTime(523.25, now); // C5
        osc1.frequency.setValueAtTime(659.25, now + 0.08); // E5
        osc1.frequency.setValueAtTime(783.99, now + 0.16); // G5
        
        osc2.frequency.setValueAtTime(261.63, now); // C4
        osc2.frequency.setValueAtTime(329.63, now + 0.08); // E4
        osc2.frequency.setValueAtTime(392.00, now + 0.16); // G4
        
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
        
        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(ctx.destination);
        
        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 0.5);
        osc2.stop(now + 0.5);
      } else {
        // Low double blip for cooldown or unknown face (neutral alert)
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(330, now);
        osc.frequency.setValueAtTime(220, now + 0.1);
        
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.3);
      }
    } catch (e) {
      console.warn("Web Audio API not supported or blocked by browser policy.", e);
    }
  };

  // Start webcam feed
  const startCamera = async () => {
    try {
      setErrorMessage("");
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: "user" }
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
      setIsActive(true);
      connectWebSocket();
    } catch (err) {
      console.error("Camera access failed:", err);
      setErrorMessage("Could not access your webcam. Please check permissions.");
    }
  };

  // Stop webcam feed
  const stopCamera = () => {
    setIsActive(false);
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
    }
    if (wsRef.current) {
      wsRef.current.close();
    }
    setDetectedFaces([]);
    setStatus("Disconnected");
    
    // Clear canvas
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext("2d");
      ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
  };

  // Connect WebSocket to FastAPI backend
  const connectWebSocket = () => {
    setStatus("Connecting...");
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//localhost:8000/webcam/ws`;
    
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setStatus("Scanning Active");
      startFrameStreaming();
    };

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.status === "success" && data.faces) {
        setDetectedFaces(data.faces);
        
        // Notify parent dashboard and play chime on new logs
        data.faces.forEach(face => {
          if (face.attendance_logged) {
            playChime("success");
            if (onCheckInLogged) {
              onCheckInLogged(face);
            }
          }
        });
      }
    };

    ws.onerror = (err) => {
      console.error("WebSocket error:", err);
      setStatus("Connection Error");
    };

    ws.onclose = () => {
      if (isActive) {
        setStatus("Reconnecting...");
        setTimeout(connectWebSocket, 3000);
      } else {
        setStatus("Disconnected");
      }
    };
  };

  // Start sending frames periodically
  const startFrameStreaming = () => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    
    const captureCanvas = document.createElement("canvas");
    captureCanvas.width = 640;
    captureCanvas.height = 480;
    const ctx = captureCanvas.getContext("2d");

    intervalRef.current = setInterval(() => {
      if (
        wsRef.current && 
        wsRef.current.readyState === WebSocket.OPEN && 
        videoRef.current && 
        videoRef.current.readyState === videoRef.current.HAVE_ENOUGH_DATA
      ) {
        // Draw video frame to hidden canvas
        ctx.drawImage(videoRef.current, 0, 0, 640, 480);
        
        // Export base64 jpeg
        const base64Frame = captureCanvas.toDataURL("image/jpeg", 0.65);
        
        // Send payload
        wsRef.current.send(JSON.stringify({
          image: base64Frame,
          similarity_threshold: parseFloat(similarityThreshold)
        }));
      }
    }, 180); // ~5-6 frames per second
  };

  // Draw overlay boxes whenever detectedFaces list updates
  useEffect(() => {
    if (!canvasRef.current || !videoRef.current) return;
    
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const video = videoRef.current;
    
    // Match canvas size to display size of video element
    const width = video.clientWidth;
    const height = video.clientHeight;
    canvas.width = width;
    canvas.height = height;
    
    ctx.clearRect(0, 0, width, height);
    
    if (detectedFaces.length === 0) return;
    
    // Scale coordinates from 640x480 capture frame to client container size
    const scaleX = width / 640;
    const scaleY = height / 480;
    
    detectedFaces.forEach(face => {
      // face_locations return [top, right, bottom, left]
      const [top, right, bottom, left] = face.box;
      
      const x = left * scaleX;
      const y = top * scaleY;
      const w = (right - left) * scaleX;
      const h = (bottom - top) * scaleY;
      
      const isMatch = face.match;
      const isCooldown = face.cooldown_active;
      
      // Determine colors based on recognition state
      let boxColor = "#ef4444"; // Red (unknown)
      let labelBg = "rgba(239, 68, 68, 0.85)";
      
      if (isMatch) {
        if (isCooldown) {
          boxColor = "#3b82f6"; // Blue (cooldown)
          labelBg = "rgba(59, 130, 246, 0.85)";
        } else {
          boxColor = "#22c55e"; // Green (recognized & logged)
          labelBg = "rgba(34, 197, 94, 0.85)";
        }
      }
      
      // Draw Bounding Box
      ctx.lineWidth = 3;
      ctx.strokeStyle = boxColor;
      ctx.strokeRect(x, y, w, h);
      
      // Draw Box Corners (Gamer/Tech Aesthetic)
      const cornerLength = Math.min(w, h) * 0.2;
      ctx.lineWidth = 5;
      
      // Top-Left corner
      ctx.beginPath();
      ctx.moveTo(x - 2, y + cornerLength);
      ctx.lineTo(x - 2, y - 2);
      ctx.lineTo(x + cornerLength, y - 2);
      ctx.stroke();
      
      // Top-Right corner
      ctx.beginPath();
      ctx.moveTo(x + w + 2 - cornerLength, y - 2);
      ctx.lineTo(x + w + 2, y - 2);
      ctx.lineTo(x + w + 2, y + cornerLength);
      ctx.stroke();
      
      // Bottom-Left corner
      ctx.beginPath();
      ctx.moveTo(x - 2, y + h - cornerLength);
      ctx.lineTo(x - 2, y + h + 2);
      ctx.lineTo(x + cornerLength, y + h + 2);
      ctx.stroke();
      
      // Bottom-Right corner
      ctx.beginPath();
      ctx.moveTo(x + w + 2 - cornerLength, y + h + 2);
      ctx.lineTo(x + w + 2, y + h + 2);
      ctx.lineTo(x + w + 2, y + h - cornerLength);
      ctx.stroke();
      
      // Draw Label Background
      ctx.fillStyle = labelBg;
      ctx.font = "bold 13px sans-serif";
      
      let labelText = face.name;
      if (isMatch) {
        labelText += ` (${Math.round(face.similarity * 100)}%)`;
        if (isCooldown) {
          labelText += " [Active]";
        } else if (face.attendance_logged) {
          labelText += " [Checked In!]";
        }
      }
      
      const textWidth = ctx.measureText(labelText).width;
      ctx.fillRect(x - 1, y - 25, textWidth + 16, 25);
      
      // Draw Label Text
      ctx.fillStyle = "#ffffff";
      ctx.fillText(labelText, x + 7, y - 8);
    });
  }, [detectedFaces]);

  // Clean up on component unmount
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  return (
    <div className="flex flex-col lg:flex-row gap-6">
      {/* Webcam Viewport */}
      <div className="flex-1 glass-panel p-4 rounded-2xl border border-glass-border flex flex-col items-center">
        <div className="relative w-full aspect-[4/3] max-w-[640px] rounded-xl overflow-hidden bg-slate-100 flex items-center justify-center border border-slate-200/80 shadow-inner">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`w-full h-full object-cover scale-x-[-1] ${isActive ? "block" : "hidden"}`}
          />
          <canvas
            ref={canvasRef}
            className={`absolute inset-0 w-full h-full object-cover scale-x-[-1] ${isActive ? "block" : "hidden"}`}
          />
          {!isActive && (
            <div className="flex flex-col items-center p-6 text-center text-slate-550">
              <CameraOff className="w-16 h-16 text-slate-300 mb-4 animate-pulse" />
              <p className="font-semibold text-slate-700">Webcam Scanner Inactive</p>
              <p className="text-xs text-slate-500 mt-2 max-w-sm">
                Click "Start Scanner" to capture live video frames and detect student faces.
              </p>
            </div>
          )}
        </div>

        {/* Action Controls */}
        <div className="w-full max-w-[640px] flex items-center justify-between mt-4">
          <div className="flex items-center gap-2">
            <span className={`w-3 h-3 rounded-full ${
              status === "Scanning Active" ? "bg-emerald-500 animate-pulse" :
              status === "Connecting..." ? "bg-amber-500 animate-spin" :
              status === "Connection Error" ? "bg-red-500" :
              "bg-slate-300"
            }`} />
            <span className="text-xs font-bold text-slate-600 uppercase tracking-wide">{status}</span>
          </div>

          <div className="flex gap-3">
            {isActive ? (
              <button
                onClick={stopCamera}
                className="px-5 py-2.5 bg-red-50 hover:bg-red-100/80 text-red-650 rounded-xl font-bold border border-red-200 transition text-xs"
              >
                Stop Scanner
              </button>
            ) : (
              <button
                onClick={startCamera}
                className="px-5 py-2.5 bg-indigo-650 hover:bg-indigo-600 text-white rounded-xl font-bold shadow-sm shadow-indigo-600/10 flex items-center gap-2 transition text-xs"
              >
                <Camera className="w-4 h-4" /> Start Scanner
              </button>
            )}
          </div>
        </div>

        {errorMessage && (
          <div className="mt-4 flex items-center gap-2 bg-red-50 text-red-650 p-3.5 rounded-xl border border-red-200 w-full max-w-[640px]">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <p className="text-xs font-semibold">{errorMessage}</p>
          </div>
        )}
      </div>

      {/* Settings / Activity Sidebar */}
      <div className="w-full lg:w-80 flex flex-col gap-6">
        <div className="glass-panel p-6 rounded-2xl border border-glass-border">
          <h4 className="font-bold text-slate-800 text-sm flex items-center gap-2 uppercase tracking-wider">
            Settings
          </h4>
          <p className="text-[10px] text-slate-450 mt-1">Configure scanner confidence metrics</p>
          
          <div className="mt-5 space-y-4">
            <div>
              <div className="flex justify-between text-xs mb-2">
                <span className="text-slate-500 font-medium">Match Confidence</span>
                <span className="font-bold text-indigo-650">{Math.round(similarityThreshold * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.5"
                max="0.99"
                step="0.01"
                value={similarityThreshold}
                onChange={(e) => setSimilarityThreshold(e.target.value)}
                disabled={!isActive}
                className="w-full accent-indigo-600 bg-slate-100 rounded-lg appearance-none cursor-pointer disabled:opacity-40"
              />
              <div className="flex justify-between text-[9px] font-bold text-slate-400 mt-1.5 uppercase">
                <span>Lower (Loose)</span>
                <span>Higher (Strict)</span>
              </div>
            </div>
          </div>
        </div>

        {/* Real-time Detections Panel */}
        <div className="glass-panel p-6 rounded-2xl border border-glass-border flex-1 flex flex-col min-h-[220px]">
          <h4 className="font-bold text-slate-800 text-sm flex items-center gap-2 uppercase tracking-wider">
            Live Stream Info
          </h4>
          <p className="text-[10px] text-slate-450 mt-1">Active detections in the frame</p>
          
          <div className="mt-4 flex-1 flex flex-col justify-center items-center">
            {detectedFaces.length === 0 ? (
              <div className="text-center p-4">
                <RefreshCw className="w-8 h-8 text-slate-300 animate-spin mx-auto mb-2" />
                <p className="text-xs text-slate-450 font-medium">Waiting for stream...</p>
              </div>
            ) : (
              <div className="w-full space-y-3 overflow-y-auto max-h-[280px] pr-1">
                {detectedFaces.map((face, i) => (
                  <div key={i} className={`flex items-center justify-between p-3 rounded-xl border ${
                    face.match 
                      ? face.cooldown_active 
                        ? "bg-sky-50/50 border-sky-100 text-sky-650" 
                        : "bg-emerald-50/50 border-emerald-100 text-emerald-650"
                      : "bg-red-50/50 border-red-100 text-red-650"
                  }`}>
                    <div>
                      <p className="text-xs font-bold text-slate-850 truncate max-w-[130px]">{face.name}</p>
                      <p className="text-[10px] text-slate-450 font-semibold font-mono mt-0.5">{face.student_id}</p>
                    </div>
                    <div className="text-right">
                      {face.match ? (
                        <>
                          <span className="text-xs font-extrabold block">{Math.round(face.similarity * 100)}% Match</span>
                          <span className="text-[9px] uppercase font-bold text-slate-400 block mt-0.5">
                            {face.cooldown_active ? "Cooldown" : "Logged"}
                          </span>
                        </>
                      ) : (
                        <span className="text-[10px] font-bold uppercase text-red-600">Unregistered</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
