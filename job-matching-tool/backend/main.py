"""
Job Matching Tool - FastAPI Backend
Matches resumes to relevant jobs and handles applications.
"""

import json
import uuid
from datetime import datetime
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from job_matcher import get_skill_recommendations, match_jobs
from resume_parser import parse_resume, parse_resume_text

# ---------------------------------------------------------------------------
# App setup
# ---------------------------------------------------------------------------

app = FastAPI(
    title="Job Matching Tool",
    description="Upload your resume and instantly find the most relevant jobs.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory storage for applications (replace with a real DB in production)
APPLICATIONS: dict[str, dict] = {}

# ---------------------------------------------------------------------------
# Models
# ---------------------------------------------------------------------------


class ResumeTextRequest(BaseModel):
    text: str
    min_score: float = 15.0
    limit: int = 20


class ApplicationRequest(BaseModel):
    job_id: str
    applicant_name: str
    applicant_email: str
    phone: Optional[str] = None
    linkedin: Optional[str] = None
    cover_letter: Optional[str] = None
    resume_text: Optional[str] = None


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------


@app.get("/")
async def root():
    """Serve the frontend."""
    frontend_path = Path(__file__).parent.parent / "frontend" / "index.html"
    if frontend_path.exists():
        return FileResponse(str(frontend_path))
    return {"message": "Job Matching Tool API", "docs": "/docs"}


@app.post("/api/match/upload")
async def match_from_upload(
    file: UploadFile = File(...),
    min_score: float = Form(15.0),
    limit: int = Form(20),
):
    """
    Upload a resume file (PDF, DOCX, or TXT) and get matched jobs.
    Returns ranked job listings with match scores.
    """
    if not file.filename:
        raise HTTPException(status_code=400, detail="No file provided.")

    # Validate file type
    allowed_extensions = {".pdf", ".docx", ".txt"}
    file_ext = Path(file.filename).suffix.lower()
    if file_ext not in allowed_extensions:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{file_ext}'. Please upload a PDF, DOCX, or TXT file.",
        )

    # Read file bytes
    file_bytes = await file.read()
    if len(file_bytes) > 10 * 1024 * 1024:  # 10 MB limit
        raise HTTPException(status_code=400, detail="File too large. Maximum size is 10 MB.")

    # Parse resume
    try:
        parsed = parse_resume(file_bytes, file_ext.lstrip("."))
    except Exception as e:
        raise HTTPException(status_code=422, detail=f"Failed to parse resume: {str(e)}")

    if not parsed["skills"]:
        raise HTTPException(
            status_code=422,
            detail="No recognizable skills found in your resume. Try a plain text version.",
        )

    # Match jobs
    matched_jobs = match_jobs(parsed["skills"], min_score=min_score, limit=limit)
    skill_recommendations = get_skill_recommendations(parsed["skills"])

    return {
        "status": "success",
        "resume": {
            "skills": parsed["skills"],
            "skill_count": len(parsed["skills"]),
            "experience_years": parsed["experience_years"],
            "contact": parsed["contact"],
            "word_count": parsed["word_count"],
        },
        "jobs": matched_jobs,
        "total_matches": len(matched_jobs),
        "skill_recommendations": skill_recommendations,
    }


@app.post("/api/match/text")
async def match_from_text(request: ResumeTextRequest):
    """
    Paste resume text and get matched jobs.
    Returns ranked job listings with match scores.
    """
    if len(request.text.strip()) < 50:
        raise HTTPException(
            status_code=400,
            detail="Resume text is too short. Please paste your full resume.",
        )

    parsed = parse_resume_text(request.text)

    if not parsed["skills"]:
        raise HTTPException(
            status_code=422,
            detail="No recognizable skills found. Make sure your resume includes skill names.",
        )

    matched_jobs = match_jobs(
        parsed["skills"],
        min_score=request.min_score,
        limit=request.limit,
    )
    skill_recommendations = get_skill_recommendations(parsed["skills"])

    return {
        "status": "success",
        "resume": {
            "skills": parsed["skills"],
            "skill_count": len(parsed["skills"]),
            "experience_years": parsed["experience_years"],
            "contact": parsed["contact"],
            "word_count": parsed["word_count"],
        },
        "jobs": matched_jobs,
        "total_matches": len(matched_jobs),
        "skill_recommendations": skill_recommendations,
    }


@app.post("/api/apply")
async def apply_for_job(application: ApplicationRequest):
    """
    Submit a job application.
    In production, this would send emails and store to a database.
    """
    # Basic validation
    if not application.applicant_name.strip():
        raise HTTPException(status_code=400, detail="Name is required.")
    if "@" not in application.applicant_email:
        raise HTTPException(status_code=400, detail="Valid email is required.")

    # Find the job
    from jobs_db import JOBS
    job = next((j for j in JOBS if j["id"] == application.job_id), None)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found.")

    # Create application record
    app_id = f"APP-{str(uuid.uuid4())[:8].upper()}"
    application_record = {
        "application_id": app_id,
        "job_id": application.job_id,
        "job_title": job["title"],
        "company": job["company"],
        "applicant_name": application.applicant_name,
        "applicant_email": application.applicant_email,
        "phone": application.phone,
        "linkedin": application.linkedin,
        "cover_letter": application.cover_letter,
        "resume_text": application.resume_text,
        "status": "submitted",
        "submitted_at": datetime.utcnow().isoformat(),
    }

    APPLICATIONS[app_id] = application_record

    return {
        "status": "success",
        "application_id": app_id,
        "message": f"Application submitted to {job['company']} for {job['title']}!",
        "next_steps": [
            f"Confirmation sent to {application.applicant_email}",
            "The hiring team will review your application within 3-5 business days",
            "Check your email for updates",
        ],
    }


@app.get("/api/applications/{email}")
async def get_applications(email: str):
    """Get all applications submitted by an email address."""
    user_apps = [
        app for app in APPLICATIONS.values()
        if app["applicant_email"].lower() == email.lower()
    ]
    return {"applications": user_apps, "count": len(user_apps)}


@app.get("/api/jobs")
async def get_all_jobs():
    """Get all available jobs (without matching)."""
    from jobs_db import JOBS
    return {"jobs": JOBS, "total": len(JOBS)}


@app.get("/api/health")
async def health():
    return {"status": "ok", "timestamp": datetime.utcnow().isoformat()}


# ---------------------------------------------------------------------------
# Static files (frontend)
# ---------------------------------------------------------------------------

frontend_dir = Path(__file__).parent.parent / "frontend"
if frontend_dir.exists():
    app.mount("/static", StaticFiles(directory=str(frontend_dir)), name="static")


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
