
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
import sqlite3
from datetime import datetime, timezone

app = FastAPI()

# Allow your frontend to communicate with FastAPI.
# For local testing only; restrict origins before deployment.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["POST"],
    allow_headers=["Content-Type"],
)

DATABASE = "feedback.db"


# Define the information employees submit
class Feedback(BaseModel):
    rating: int = Field(ge=1, le=5)
    comment: str = Field(min_length=1, max_length=5000)


# Create the database table
def create_database():
    with sqlite3.connect(DATABASE) as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS feedback (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                rating INTEGER NOT NULL,
                comment TEXT NOT NULL,
                submitted_at TEXT NOT NULL
            )
        """)


create_database()


# Receive and save feedback
@app.post("/feedback", status_code=201)
def save_feedback(feedback: Feedback):
    if not feedback.comment.strip():
        raise HTTPException(
            status_code=422,
            detail="Comment cannot be empty"
        )

    submitted_at = datetime.now(timezone.utc).isoformat()

    with sqlite3.connect(DATABASE) as conn:
        cursor = conn.execute(
            """
            INSERT INTO feedback
            (rating, comment, submitted_at)
            VALUES (?, ?, ?)
            """,
            (
                feedback.rating,
                feedback.comment.strip(),
                submitted_at
            )
        )
        feedback_id = cursor.lastrowid

    return {
        "message": "Feedback saved successfully",
        "id": feedback_id
    }
@app.get("/")
def homepage():
    return FileResponse("indexcopy.html")

@app.get("/main.js")
def javascript():
    return FileResponse(
        "main.js",
        media_type="application/javascript"
    )
