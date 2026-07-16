import json
from datetime import datetime, timedelta
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Depends
from sqlalchemy.orm import Session
from database.connection import SessionLocal
from database.models import FaceEmbedding, Student, AttendanceLog
from vision_engine.recognizer import base64_to_cv2, get_face_embeddings_from_image, match_face

router = APIRouter(prefix="/webcam", tags=["Live Webcam Scanner"])

# Maintain in-memory set of recently logged student IDs to prevent double logging in DB within the same session.
# We also query the DB for absolute safety.
# Cooldown window is 1 hour.
COOLDOWN_WINDOW = timedelta(hours=1)

def check_cooldown_and_log(student_id: str, db: Session) -> bool:
    """
    Checks if the student was recognized in the last hour.
    If not, logs a new check-in and returns True (indicating attendance was logged).
    If yes, returns False (indicating cooldown is active).
    """
    time_limit = datetime.utcnow() - COOLDOWN_WINDOW
    
    # Query database for logs in the last hour
    recent_log = db.query(AttendanceLog).filter(
        AttendanceLog.student_id == student_id,
        AttendanceLog.timestamp >= time_limit
    ).first()
    
    if recent_log:
        return False  # Cooldown active, don't write new log
        
    # No recent log, write a new one
    # If check-in is after 9:15 AM (local time), log as Late, else Present.
    # To keep it robust, we'll check current hour/minute.
    current_time = datetime.now()
    status = "Present"
    if current_time.hour > 9 or (current_time.hour == 9 and current_time.minute > 15):
        status = "Late"
        
    new_log = AttendanceLog(
        student_id=student_id,
        status=status,
        method="Face Recognition",
        timestamp=datetime.utcnow()
    )
    db.add(new_log)
    db.commit()
    return True

@router.websocket("/ws")
async def webcam_stream_endpoint(websocket: WebSocket):
    await websocket.accept()
    
    # Open a new DB session for the duration of the websocket connection
    db: Session = SessionLocal()
    
    try:
        # 1. Fetch all known face embeddings from the database to cache in memory for matching speed
        db_embeddings = db.query(FaceEmbedding).all()
        known_embeddings = [
            {
                "student_id": emb.student_id,
                "embedding": emb.embedding
            }
            for emb in db_embeddings
        ]
        
        # Keep a dictionary of student ID to name to avoid repetitive queries
        db_students = db.query(Student).all()
        student_names = {s.id: s.name for s in db_students}
        
        while True:
            # Receive frame data from client
            # Format: {"image": "data:image/jpeg;base64,...", "similarity_threshold": 0.88}
            message_text = await websocket.receive_text()
            data = json.loads(message_text)
            
            image_b64 = data.get("image")
            threshold = data.get("similarity_threshold", 0.88)
            
            if not image_b64:
                continue
                
            try:
                # Decode frame
                cv2_img = base64_to_cv2(image_b64)
            except Exception:
                await websocket.send_json({"error": "Failed to decode base64 frame."})
                continue
                
            # Run face detection and embedding extraction
            detected_faces = get_face_embeddings_from_image(cv2_img)
            
            response_faces = []
            
            for face in detected_faces:
                box = face["box"]  # [top, right, bottom, left]
                embedding = face["embedding"]
                
                # Match against known embeddings
                match = match_face(embedding, known_embeddings, threshold=threshold)
                
                if match:
                    student_id = match["student_id"]
                    name = student_names.get(student_id, "Registered Student")
                    similarity = match["similarity"]
                    
                    # Cooldown check & Log attendance
                    attendance_logged = check_cooldown_and_log(student_id, db)
                    
                    response_faces.append({
                        "box": box,
                        "student_id": student_id,
                        "name": name,
                        "match": True,
                        "similarity": similarity,
                        "attendance_logged": attendance_logged,
                        "cooldown_active": not attendance_logged
                    })
                else:
                    response_faces.append({
                        "box": box,
                        "student_id": "unknown",
                        "name": "Unknown Face",
                        "match": False,
                        "similarity": 0.0,
                        "attendance_logged": False,
                        "cooldown_active": False
                    })
            
            # Send results back to frontend
            await websocket.send_json({
                "status": "success",
                "faces": response_faces
            })
            
    except WebSocketDisconnect:
        # Client closed connection
        pass
    except Exception as e:
        # Handle exceptions to prevent socket crash
        try:
            await websocket.send_json({"error": f"Internal server error: {str(e)}"})
        except Exception:
            pass
    finally:
        db.close()
