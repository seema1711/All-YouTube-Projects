"""
Job matching engine: scores and ranks jobs based on resume skills.
Uses weighted TF-IDF style scoring with skill overlap analysis.
"""

from typing import Any
from jobs_db import JOBS


def compute_match_score(resume_skills: list[str], job: dict) -> dict:
    """
    Compute a match score between resume skills and a job posting.

    Scoring formula:
    - Required skills match: 70% weight
    - Nice-to-have skills match: 30% weight
    - Bonus for covering ALL required skills

    Returns a dict with score (0-100) and breakdown.
    """
    resume_skill_set = {s.lower() for s in resume_skills}
    required = [s.lower() for s in job["requirements"]]
    nice_to_have = [s.lower() for s in job.get("nice_to_have", [])]

    # Required skills score
    if required:
        required_matched = [s for s in required if s in resume_skill_set]
        required_ratio = len(required_matched) / len(required)
    else:
        required_matched = []
        required_ratio = 0.0

    # Nice-to-have skills score
    if nice_to_have:
        nice_matched = [s for s in nice_to_have if s in resume_skill_set]
        nice_ratio = len(nice_matched) / len(nice_to_have)
    else:
        nice_matched = []
        nice_ratio = 0.0

    # Compute base score
    base_score = (required_ratio * 70) + (nice_ratio * 30)

    # Bonus: full coverage of required skills
    if required and required_ratio == 1.0:
        base_score = min(100, base_score + 5)

    # Partial match threshold — require at least 1 required skill
    if not required_matched:
        base_score = 0

    # Build match explanation
    missing_required = [s for s in required if s not in resume_skill_set]

    return {
        "score": round(base_score, 1),
        "required_matched": [job["requirements"][required.index(s)] for s in required_matched],
        "nice_matched": [job["nice_to_have"][nice_to_have.index(s)] for s in nice_matched if s in nice_to_have],
        "missing_required": [job["requirements"][required.index(s)] for s in missing_required],
        "required_ratio": round(required_ratio * 100),
        "nice_ratio": round(nice_ratio * 100),
    }


def get_match_label(score: float) -> dict:
    """Return a human-readable match label and color based on score."""
    if score >= 80:
        return {"label": "Excellent Match", "color": "green", "emoji": "🔥"}
    elif score >= 60:
        return {"label": "Strong Match", "color": "blue", "emoji": "⭐"}
    elif score >= 40:
        return {"label": "Good Match", "color": "yellow", "emoji": "👍"}
    elif score >= 20:
        return {"label": "Partial Match", "color": "orange", "emoji": "📋"}
    else:
        return {"label": "Weak Match", "color": "gray", "emoji": ""}


def match_jobs(
    resume_skills: list[str],
    min_score: float = 15.0,
    limit: int = 20,
    job_type_filter: str | None = None,
    location_filter: str | None = None,
) -> list[dict[str, Any]]:
    """
    Match resume against all jobs and return ranked results.

    Args:
        resume_skills: List of skills extracted from resume
        min_score: Minimum score threshold (0-100)
        limit: Maximum number of results
        job_type_filter: Optional filter by job type (e.g. "Remote", "Full-time")
        location_filter: Optional text filter for location

    Returns:
        List of matched jobs sorted by score (descending)
    """
    results = []

    for job in JOBS:
        # Apply filters
        if job_type_filter and job_type_filter.lower() not in job["type"].lower():
            if job_type_filter.lower() != "remote" or "remote" not in job["location"].lower():
                if job_type_filter.lower() == "remote" and "remote" in job["location"].lower():
                    pass  # Keep remote jobs
                elif job_type_filter.lower() != "remote":
                    pass  # Non-remote filter, skip type check
                else:
                    continue

        if location_filter and location_filter.lower() not in job["location"].lower():
            continue

        match = compute_match_score(resume_skills, job)

        if match["score"] < min_score:
            continue

        label = get_match_label(match["score"])

        results.append({
            **job,
            "match_score": match["score"],
            "match_label": label["label"],
            "match_color": label["color"],
            "match_emoji": label["emoji"],
            "required_matched": match["required_matched"],
            "nice_matched": match["nice_matched"],
            "missing_required": match["missing_required"],
            "required_ratio": match["required_ratio"],
            "nice_ratio": match["nice_ratio"],
        })

    # Sort by score descending, then by recency
    results.sort(key=lambda x: (-x["match_score"], x["posted_days_ago"]))

    return results[:limit]


def get_skill_gaps(resume_skills: list[str], job: dict) -> list[str]:
    """Return skills required by a job that the resume is missing."""
    resume_skill_set = {s.lower() for s in resume_skills}
    return [
        skill for skill in job["requirements"]
        if skill.lower() not in resume_skill_set
    ]


def get_skill_recommendations(resume_skills: list[str], top_n: int = 8) -> list[str]:
    """
    Suggest skills to learn based on what's most commonly
    required in jobs that almost match the resume.
    """
    resume_skill_set = {s.lower() for s in resume_skills}
    skill_gap_count: dict[str, int] = {}

    for job in JOBS:
        match = compute_match_score(resume_skills, job)
        # Focus on jobs with partial match (25-70 range)
        if 20 <= match["score"] <= 75:
            for skill in match["missing_required"]:
                skill_lower = skill.lower()
                if skill_lower not in resume_skill_set:
                    skill_gap_count[skill] = skill_gap_count.get(skill, 0) + 1

    # Sort by frequency
    sorted_gaps = sorted(skill_gap_count.items(), key=lambda x: -x[1])
    return [skill for skill, _ in sorted_gaps[:top_n]]
