"""
Resume parser: extracts text and skills from PDF, DOCX, and plain text resumes.
"""

import re
from io import BytesIO
from typing import Optional

# Skills taxonomy for extraction
SKILLS_TAXONOMY = {
    # Programming Languages
    "Python", "JavaScript", "TypeScript", "Java", "C++", "C#", "Go", "Rust",
    "Ruby", "PHP", "Swift", "Kotlin", "Scala", "R", "MATLAB", "Dart", "Bash",
    # Web Frontend
    "React", "Vue.js", "Angular", "Next.js", "HTML", "CSS", "Sass", "Tailwind CSS",
    "Bootstrap", "jQuery", "Webpack", "Vite", "GraphQL", "REST API",
    # Web Backend
    "Node.js", "Django", "Flask", "FastAPI", "Spring Boot", "Express.js",
    "Laravel", "Rails", "ASP.NET",
    # Databases
    "SQL", "PostgreSQL", "MySQL", "MongoDB", "Redis", "Elasticsearch",
    "DynamoDB", "Cassandra", "SQLite", "Oracle", "Firebase",
    # Cloud & DevOps
    "AWS", "Azure", "GCP", "Docker", "Kubernetes", "Terraform", "Ansible",
    "CI/CD", "Jenkins", "GitHub Actions", "Linux", "Nginx", "Helm",
    # Data & ML
    "Machine Learning", "Deep Learning", "TensorFlow", "PyTorch", "Scikit-learn",
    "Pandas", "NumPy", "Data Science", "Data Analysis", "Statistics",
    "Spark", "Hadoop", "Airflow", "ETL", "Data Engineering", "NLP",
    "Computer Vision", "MLflow", "Databricks", "Snowflake", "DBT",
    # Tools
    "Git", "JIRA", "Confluence", "Figma", "Sketch", "Adobe XD",
    "Tableau", "Power BI", "Looker", "Excel", "Notion", "Slack",
    # Mobile
    "iOS", "Android", "React Native", "Flutter", "SwiftUI", "UIKit",
    "Xcode", "Android Studio", "Jetpack Compose",
    # Security
    "Cybersecurity", "Penetration Testing", "Security Auditing", "SIEM",
    "Wireshark", "Burp Suite", "OWASP",
    # Soft Skills / Business
    "Agile", "Scrum", "Product Management", "Project Management",
    "Stakeholder Management", "Communication", "Leadership", "Roadmap Planning",
    "User Research", "A/B Testing", "SEO", "SEM", "Digital Marketing",
    "Content Marketing", "Email Marketing", "Social Media", "Copywriting",
    "Financial Analysis", "Financial Modeling", "Accounting", "Finance",
    "Human Resources", "Talent Acquisition", "Employee Relations",
    "Sales", "CRM", "Salesforce", "Business Intelligence",
    # Architecture
    "Cloud Architecture", "Microservices", "System Design", "Solution Architecture",
    "Networking", "Prototyping", "Wireframing", "Design Systems", "UX Design",
    "UI Design", "Product Design",
}

# Common section headers in resumes
SECTION_HEADERS = [
    "experience", "work experience", "employment", "professional experience",
    "education", "skills", "technical skills", "projects", "certifications",
    "summary", "objective", "achievements", "awards", "publications",
    "languages", "interests", "references",
]


def extract_text_from_pdf(file_bytes: bytes) -> str:
    """Extract text content from a PDF file."""
    try:
        import pypdf
        reader = pypdf.PdfReader(BytesIO(file_bytes))
        text = ""
        for page in reader.pages:
            text += page.extract_text() + "\n"
        return text
    except ImportError:
        try:
            import PyPDF2
            reader = PyPDF2.PdfReader(BytesIO(file_bytes))
            text = ""
            for page in reader.pages:
                text += page.extract_text() + "\n"
            return text
        except ImportError:
            raise RuntimeError("PDF parsing requires pypdf or PyPDF2. Install with: pip install pypdf")


def extract_text_from_docx(file_bytes: bytes) -> str:
    """Extract text content from a DOCX file."""
    try:
        import docx
        doc = docx.Document(BytesIO(file_bytes))
        paragraphs = [para.text for para in doc.paragraphs if para.text.strip()]
        return "\n".join(paragraphs)
    except ImportError:
        raise RuntimeError("DOCX parsing requires python-docx. Install with: pip install python-docx")


def extract_skills(text: str) -> list[str]:
    """Extract skills from resume text using keyword matching."""
    found_skills = []
    text_lower = text.lower()

    for skill in SKILLS_TAXONOMY:
        # Create a pattern that matches the skill as a whole word/phrase
        pattern = r'\b' + re.escape(skill.lower()) + r'\b'
        if re.search(pattern, text_lower):
            found_skills.append(skill)

    return sorted(found_skills)


def extract_contact_info(text: str) -> dict:
    """Extract basic contact information from resume text."""
    info = {}

    # Email
    email_pattern = r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b'
    email_match = re.search(email_pattern, text)
    if email_match:
        info["email"] = email_match.group()

    # Phone
    phone_pattern = r'[\+]?[(]?[0-9]{3}[)]?[-\s\.]?[0-9]{3}[-\s\.]?[0-9]{4,6}'
    phone_match = re.search(phone_pattern, text)
    if phone_match:
        info["phone"] = phone_match.group()

    # LinkedIn
    linkedin_pattern = r'linkedin\.com/in/[\w\-]+'
    linkedin_match = re.search(linkedin_pattern, text, re.IGNORECASE)
    if linkedin_match:
        info["linkedin"] = linkedin_match.group()

    # GitHub
    github_pattern = r'github\.com/[\w\-]+'
    github_match = re.search(github_pattern, text, re.IGNORECASE)
    if github_match:
        info["github"] = github_match.group()

    return info


def extract_experience_years(text: str) -> Optional[int]:
    """Estimate years of experience from resume text."""
    patterns = [
        r'(\d+)\+?\s*years?\s+of\s+experience',
        r'(\d+)\+?\s*years?\s+experience',
        r'over\s+(\d+)\s*years?',
        r'(\d+)\+?\s*yrs?\s+experience',
    ]
    for pattern in patterns:
        match = re.search(pattern, text, re.IGNORECASE)
        if match:
            return int(match.group(1))
    return None


def parse_resume(file_bytes: bytes, file_extension: str) -> dict:
    """
    Parse resume from bytes and return structured data.

    Args:
        file_bytes: Raw file bytes
        file_extension: 'pdf', 'docx', or 'txt'

    Returns:
        dict with keys: text, skills, contact, experience_years
    """
    # Extract raw text
    ext = file_extension.lower().lstrip(".")
    if ext == "pdf":
        text = extract_text_from_pdf(file_bytes)
    elif ext == "docx":
        text = extract_text_from_docx(file_bytes)
    elif ext in ("txt", "text"):
        text = file_bytes.decode("utf-8", errors="ignore")
    else:
        raise ValueError(f"Unsupported file type: {file_extension}. Use PDF, DOCX, or TXT.")

    skills = extract_skills(text)
    contact = extract_contact_info(text)
    experience_years = extract_experience_years(text)

    return {
        "text": text,
        "skills": skills,
        "contact": contact,
        "experience_years": experience_years,
        "word_count": len(text.split()),
    }


def parse_resume_text(text: str) -> dict:
    """Parse resume from plain text string."""
    skills = extract_skills(text)
    contact = extract_contact_info(text)
    experience_years = extract_experience_years(text)

    return {
        "text": text,
        "skills": skills,
        "contact": contact,
        "experience_years": experience_years,
        "word_count": len(text.split()),
    }
