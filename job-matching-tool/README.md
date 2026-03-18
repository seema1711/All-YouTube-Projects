# ⚡ JobMatch — AI-Powered Job Matching Tool

Upload your resume and instantly see **only the jobs you're qualified for**, ranked by how well they match your skills. Apply in under 60 seconds.

---

## Features

- **Resume Parsing** — Upload PDF, DOCX, or paste plain text
- **Skill Extraction** — Automatically detects 100+ skills from your resume
- **Smart Matching** — Scores each job 0–100 based on required + nice-to-have skills
- **Ranked Results** — Jobs sorted by relevance (Excellent → Strong → Good → Partial)
- **One-Click Apply** — Pre-filled application form with contact info from your resume
- **Skill Gap Analysis** — See which skills to learn to unlock more job matches
- **25+ Jobs** — Covering software, data, design, product, marketing, finance & more

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Python · FastAPI · Pydantic |
| Resume Parsing | pypdf · python-docx · Regex |
| Matching Engine | Custom TF-IDF style scoring |
| Frontend | Vanilla HTML/CSS/JavaScript |
| Fonts | Google Fonts (Inter) |

---

## Quick Start

### 1. Install dependencies

```bash
cd job-matching-tool/backend
pip install -r requirements.txt
```

### 2. Run the server

```bash
python main.py
```

Or with uvicorn directly:

```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

### 3. Open in browser

```
http://localhost:8000
```

The API docs are available at:
```
http://localhost:8000/docs
```

---

## Project Structure

```
job-matching-tool/
├── backend/
│   ├── main.py           # FastAPI app + API routes
│   ├── resume_parser.py  # PDF/DOCX/TXT parsing + skill extraction
│   ├── job_matcher.py    # Matching algorithm + scoring
│   ├── jobs_db.py        # Job listings database (25+ jobs)
│   └── requirements.txt
└── frontend/
    ├── index.html        # Single-page app
    ├── style.css         # Styles (CSS variables, responsive)
    └── app.js            # Frontend logic
```

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/match/upload` | Upload resume file, get matched jobs |
| `POST` | `/api/match/text` | Paste resume text, get matched jobs |
| `POST` | `/api/apply` | Submit a job application |
| `GET` | `/api/applications/{email}` | Get applications by email |
| `GET` | `/api/jobs` | List all available jobs |
| `GET` | `/api/health` | Health check |

---

## How Matching Works

The matching engine uses a weighted scoring formula:

```
score = (required_skills_match × 70%) + (nice_to_have_match × 30%)
```

| Score Range | Label |
|------------|-------|
| 80–100% | 🔥 Excellent Match |
| 60–79% | ⭐ Strong Match |
| 40–59% | 👍 Good Match |
| 20–39% | 📋 Partial Match |
| < 20% | Filtered out |

Jobs with **zero** required skills matched are automatically excluded.

---

## Extending

### Add more jobs
Edit `backend/jobs_db.py` and add entries to the `JOBS` list.

### Add more skills
Edit the `SKILLS_TAXONOMY` set in `backend/resume_parser.py`.

### Connect a real database
Replace the `APPLICATIONS` dict in `backend/main.py` with a SQLAlchemy model.

### Add job APIs
Integrate with LinkedIn Jobs API, Indeed API, or Greenhouse for live job data.
