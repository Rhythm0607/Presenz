import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database.connection import engine, Base
from routes import students, attendance, webcam, chat

# Initialize database tables
Base.metadata.create_all(bind=engine)

# Create FastAPI instance
app = FastAPI(
    title="Smart Face Recognition Attendance & Analytics API",
    description="Backend API for real-time student check-in, registration, and natural language query analytics.",
    version="1.0.0"
)

# Configure CORS for React frontend (allow localhost dev server ports)
origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include Routers
app.include_router(students.router)
app.include_router(attendance.router)
app.include_router(webcam.router)
app.include_router(chat.router)

@app.get("/")
def get_root_status():
    """Health check endpoint displaying server connection state."""
    db_type = "SQLite" if str(engine.url).startswith("sqlite") else "PostgreSQL"
    return {
        "status": "online",
        "service": "Presenz Attendance API",
        "database_connected": True,
        "database_type": db_type
    }

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
