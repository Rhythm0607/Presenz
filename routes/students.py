from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from pydantic import BaseModel, EmailStr
from typing import List, Optional
from database.connection import get_db
from database.models import Student, FaceEmbedding
from vision_engine.recognizer import base64_to_cv2, get_face_embeddings_from_image

router = APIRouter(prefix="/students", tags=["Students"])

class FaceImageEnrollment(BaseModel):
    label: str  # "straight", "left", "right"
    image_base64: str  # base64 image string

class StudentRegisterRequest(BaseModel):
    id: str  # Student ID (e.g. STU12345)
    name: str
    email: EmailStr
    department: str
    faces: List[FaceImageEnrollment]  # Must provide exactly 3 faces

class StudentResponse(BaseModel):
    id: str
    name: str
    email: str
    department: str
    created_at: str

    class Config:
        from_attributes = True

@router.post("/register", status_code=status.HTTP_201_CREATED)
def register_student(request: StudentRegisterRequest, db: Session = Depends(get_db)):
    # 1. Check if student already exists
    existing_student = db.query(Student).filter(Student.id == request.id).first()
    if existing_student:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Student with ID {request.id} already exists."
        )

    existing_email = db.query(Student).filter(Student.email == request.email).first()
    if existing_email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Student with email {request.email} already exists."
        )

    # 2. Check if exactly 3 photos are provided
    if len(request.faces) != 3:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You must capture exactly 3 face positions (straight, left, right)."
        )

    # 3. Process each face, detect exactly 1 face, and extract embedding
    embeddings_to_save = []
    for face in request.faces:
        try:
            cv2_img = base64_to_cv2(face.image_base64)
        except Exception:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid base64 image data for position '{face.label}'."
            )

        faces_detected = get_face_embeddings_from_image(cv2_img)
        if not faces_detected:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"No face detected in '{face.label}' position photo. Please try again."
            )
        if len(faces_detected) > 1:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Multiple faces detected in '{face.label}' position photo. Only one face should be visible."
            )

        embeddings_to_save.append({
            "embedding": faces_detected[0]["embedding"],
            "label": face.label
        })

    # 4. Save Student metadata
    new_student = Student(
        id=request.id,
        name=request.name,
        email=request.email,
        department=request.department
    )
    db.add(new_student)

    # 5. Save Embeddings
    for emb_data in embeddings_to_save:
        new_emb = FaceEmbedding(
            student_id=request.id,
            embedding=emb_data["embedding"],
            label=emb_data["label"]
        )
        db.add(new_emb)

    try:
        db.commit()
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Database transaction failed: {str(e)}"
        )

    return {"status": "success", "message": f"Student '{request.name}' registered successfully."}

@router.get("/", response_model=List[StudentResponse])
def list_students(db: Session = Depends(get_db)):
    students = db.query(Student).all()
    # Format created_at to string
    res = []
    for s in students:
        res.append(StudentResponse(
            id=s.id,
            name=s.name,
            email=s.email,
            department=s.department,
            created_at=s.created_at.isoformat()
        ))
    return res

class StudentUpdateRequest(BaseModel):
    name: str
    email: EmailStr
    department: str

@router.delete("/{student_id}")
def delete_student(student_id: str, db: Session = Depends(get_db)):
    student = db.query(Student).filter(Student.id == student_id).first()
    if not student:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Student with ID {student_id} not found."
        )

    db.delete(student)
    db.commit()
    return {"status": "success", "message": f"Student with ID {student_id} deleted successfully."}

@router.put("/{student_id}")
def update_student(student_id: str, request: StudentUpdateRequest, db: Session = Depends(get_db)):
    student = db.query(Student).filter(Student.id == student_id).first()
    if not student:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Student with ID {student_id} not found."
        )

    # Verify email uniqueness if email is modified
    if request.email != student.email:
        existing_email = db.query(Student).filter(Student.email == request.email).first()
        if existing_email:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Student with email {request.email} already exists."
            )

    student.name = request.name
    student.email = request.email
    student.department = request.department

    db.commit()
    return {"status": "success", "message": f"Student '{student.name}' updated successfully."}
