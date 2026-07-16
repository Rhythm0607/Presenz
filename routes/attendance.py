import csv
import io
from datetime import datetime, date, time
from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import and_, or_
from pydantic import BaseModel
from typing import List, Optional
from database.connection import get_db
from database.models import AttendanceLog, Student

router = APIRouter(prefix="/attendance", tags=["Attendance"])

class ManualLogRequest(BaseModel):
    student_id: str
    status: str  # Present, Late, Absent
    method: str = "Manual"

@router.get("/logs")
def get_attendance_logs(
    start_date: Optional[str] = Query(None, description="Start date (YYYY-MM-DD)"),
    end_date: Optional[str] = Query(None, description="End date (YYYY-MM-DD)"),
    department: Optional[str] = Query(None, description="Filter by department"),
    search: Optional[str] = Query(None, description="Search by Student ID or Name"),
    db: Session = Depends(get_db)
):
    query = db.query(
        AttendanceLog.id,
        AttendanceLog.student_id,
        AttendanceLog.timestamp,
        AttendanceLog.status,
        AttendanceLog.method,
        Student.name.label("student_name"),
        Student.department.label("student_department")
    ).join(Student, AttendanceLog.student_id == Student.id)

    filters = []

    # Filter by date range
    if start_date:
        try:
            parsed_start = datetime.combine(date.fromisoformat(start_date), time.min)
            filters.append(AttendanceLog.timestamp >= parsed_start)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid start_date format. Use YYYY-MM-DD")
            
    if end_date:
        try:
            parsed_end = datetime.combine(date.fromisoformat(end_date), time.max)
            filters.append(AttendanceLog.timestamp <= parsed_end)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid end_date format. Use YYYY-MM-DD")

    # Filter by department
    if department:
        filters.append(Student.department == department)

    # Search by student ID or Name
    if search:
        search_filter = or_(
            Student.id.ilike(f"%{search}%"),
            Student.name.ilike(f"%{search}%")
        )
        filters.append(search_filter)

    if filters:
        query = query.filter(and_(*filters))

    # Order by timestamp descending (newest first)
    logs = query.order_by(AttendanceLog.timestamp.desc()).all()

    # Format output
    result = []
    for log in logs:
        result.append({
            "id": log.id,
            "student_id": log.student_id,
            "name": log.student_name,
            "department": log.student_department,
            "timestamp": log.timestamp.isoformat(),
            "status": log.status,
            "method": log.method
        })
    return result

@router.post("/log", status_code=status.HTTP_201_CREATED)
def manual_log_attendance(request: ManualLogRequest, db: Session = Depends(get_db)):
    # Verify student exists
    student = db.query(Student).filter(Student.id == request.student_id).first()
    if not student:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Student with ID {request.student_id} not found."
        )

    # Allow custom status
    if request.status not in ["Present", "Late", "Absent"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Status must be one of: Present, Late, Absent"
        )

    new_log = AttendanceLog(
        student_id=request.student_id,
        status=request.status,
        method=request.method,
        timestamp=datetime.utcnow()
    )
    db.add(new_log)
    db.commit()
    
    return {
        "status": "success", 
        "message": f"Attendance logged for {student.name} ({request.status})."
    }

@router.get("/export")
def export_attendance_logs(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    department: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    db: Session = Depends(get_db)
):
    # Retrieve logs with same filters
    logs = get_attendance_logs(
        start_date=start_date,
        end_date=end_date,
        department=department,
        search=search,
        db=db
    )

    # Generate CSV in memory
    output = io.StringIO()
    writer = csv.writer(output)
    
    # Header
    writer.writerow(["Log ID", "Student ID", "Student Name", "Department", "Timestamp", "Status", "Method"])
    
    # Rows
    for log in logs:
        writer.writerow([
            log["id"],
            log["student_id"],
            log["name"],
            log["department"],
            log["timestamp"],
            log["status"],
            log["method"]
        ])
    
    output.seek(0)
    
    # Streaming response
    filename = f"attendance_export_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"
    headers = {
        "Content-Disposition": f"attachment; filename={filename}"
    }
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers=headers
    )
