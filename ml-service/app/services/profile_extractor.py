import re
from datetime import datetime
from app.services.skill_normalizer import extract_skills_from_text, normalize_skills

SECTION_PATTERNS: dict[str, re.Pattern[str]] = {
    "summary": re.compile(
        r"^(summary|professional summary|objective|career objective|profile|about me|about)\s*:?$",
        re.IGNORECASE,
    ),
    "skills": re.compile(
        r"^(skills|technical skills|core skills|core competencies|tech stack|technologies|tools & technologies)\s*:?$",
        re.IGNORECASE,
    ),
    "education": re.compile(
        r"^(education|academic background|academics|educational qualifications|qualifications)\s*:?$",
        re.IGNORECASE,
    ),
    "experience": re.compile(
        r"^(experience|work experience|professional experience|employment history|employment|internships?|relevant experience)\s*:?$",
        re.IGNORECASE,
    ),
    "projects": re.compile(
        r"^(projects|personal projects|academic projects|key projects|selected projects|technical projects)\s*:?$",
        re.IGNORECASE,
    ),
    "other": re.compile(
        r"^(certifications?|awards?|honors?|achievements?|publications?|languages?|interests?|hobbies?|references?|volunteer(?:ing)?)\s*:?$",
        re.IGNORECASE,
    ),
}

MONTH_MAP = {
    "jan": 1, "january": 1,
    "feb": 2, "february": 2,
    "mar": 3, "march": 3,
    "apr": 4, "april": 4,
    "may": 5,
    "jun": 6, "june": 6,
    "jul": 7, "july": 7,
    "aug": 8, "august": 8,
    "sep": 9, "sept": 9, "september": 9,
    "oct": 10, "october": 10,
    "nov": 11, "november": 11,
    "dec": 12, "december": 12,
}

DATE_RANGE_RE = re.compile(
    r"((?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+\d{4}|\d{4})"
    r"\s*(?:–|—|-|to)\s*"
    r"(present|current|now|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+\d{4}|\d{4})",
    re.IGNORECASE,
)

YEAR_RE = re.compile(r"\b(19|20)\d{2}\b")
DEGREE_RE = re.compile(
    r"\b(b\.?\s?tech|b\.?\s?e\.?|b\.?\s?s\.?|b\.?\s?sc\.?|bachelor(?:'s)?|m\.?\s?tech|m\.?\s?s\.?|m\.?\s?sc\.?|mba|master(?:'s)?|ph\.?\s?d\.?|diploma|bca|mca)\b",
    re.IGNORECASE,
)
BULLET_RE = re.compile(r"^[\s•\-*▪▸►·]+")


def _detect_heading(line: str) -> str | None:
    cleaned = line.strip().rstrip(":").strip()
    if not cleaned or len(cleaned) > 40:
        return None
    for section_name, pattern in SECTION_PATTERNS.items():
        if pattern.match(cleaned):
            return section_name
    return None


def _split_sections(text: str) -> dict[str, list[str]]:
    sections: dict[str, list[str]] = {
        "header": [],
        "summary": [],
        "skills": [],
        "education": [],
        "experience": [],
        "projects": [],
        "other": [],
    }
    current = "header"

    for raw_line in text.splitlines():
        line = raw_line.strip()
        if not line:
            # Keep blank line marker inside list-based sections to separate entries
            if current in {"education", "experience", "projects"} and sections[current]:
                if sections[current][-1] != "":
                    sections[current].append("")
            continue

        heading = _detect_heading(line)
        if heading:
            current = heading
            continue

        sections[current].append(line)

    return sections


def _parse_date_part(value: str) -> tuple[int, int] | None:
    token = value.strip().lower().rstrip(".")
    if token in {"present", "current", "now"}:
        now = datetime.utcnow()
        return (now.year, now.month)

    parts = token.split()
    if len(parts) == 2 and parts[0].rstrip(".") in MONTH_MAP and parts[1].isdigit():
        return (int(parts[1]), MONTH_MAP[parts[0].rstrip(".")])
    if len(parts) == 1 and parts[0].isdigit() and len(parts[0]) == 4:
        return (int(parts[0]), 1)
    return None


def _estimate_duration_months(duration_text: str) -> int:
    match = DATE_RANGE_RE.search(duration_text)
    if not match:
        return 0
    start = _parse_date_part(match.group(1))
    end = _parse_date_part(match.group(2))
    if not start or not end:
        return 0
    months = (end[0] - start[0]) * 12 + (end[1] - start[1])
    if months < 0:
        return 0
    return max(1, min(months, 480))


def _group_blocks(lines: list[str], start_new_predicate=None) -> list[list[str]]:
    blocks: list[list[str]] = []
    current: list[str] = []

    for line in lines:
        if line == "":
            if current:
                blocks.append(current)
                current = []
            continue

        if current and start_new_predicate and start_new_predicate(line, current):
            blocks.append(current)
            current = [line]
        else:
            current.append(line)

    if current:
        blocks.append(current)
    return blocks


def _extract_skills(sections: dict[str, list[str]], full_text: str) -> list[str]:
    candidates: list[str] = []

    # 1. Explicit skills section: split on commas, pipes, bullets, semicolons, slashes
    for line in sections["skills"]:
        cleaned = line
        # Strip category labels like "Languages:" or "Frontend:"
        if ":" in cleaned:
            prefix, rest = cleaned.split(":", 1)
            if len(prefix.split()) <= 3:
                cleaned = rest
        parts = re.split(r"[,|;•·\u2022]+|\s+/\s+", cleaned)
        for part in parts:
            token = BULLET_RE.sub("", part).strip()
            if token and 1 <= len(token) <= 40 and len(token.split()) <= 4:
                candidates.append(token)

    normalized_explicit = normalize_skills(candidates)

    # 2. Scan full text against known canonical skills catalog & aliases
    prose_matches = extract_skills_from_text(full_text, allow_short_aliases=False)

    return normalize_skills([*normalized_explicit, *prose_matches])


def _extract_education(lines: list[str]) -> list[dict]:
    def starts_new(line: str, _current: list[str]) -> bool:
        return bool(DEGREE_RE.search(line)) and not line.startswith(("-", "•", "*"))

    blocks = _group_blocks(lines, start_new_predicate=starts_new)
    entries: list[dict] = []

    for block in blocks:
        joined = " | ".join(block)
        degree_line = next((ln for ln in block if DEGREE_RE.search(ln)), block[0])
        year_match = YEAR_RE.findall(joined)
        years = re.findall(r"\b(?:19|20)\d{2}\b", joined)
        year = years[-1] if years else ""

        institution = ""
        field = ""
        if "|" in degree_line:
            parts = [p.strip() for p in degree_line.split("|") if p.strip()]
            degree = parts[0]
            if len(parts) > 1:
                institution = parts[1]
        elif " - " in degree_line:
            parts = [p.strip() for p in degree_line.split(" - ", 1)]
            degree = parts[0]
            institution = parts[1] if len(parts) > 1 else ""
        else:
            degree = degree_line
            if len(block) > 1:
                institution = block[1]

        field_match = re.search(r"\bin\s+([A-Za-z &/]+?)(?:\s*[,|•\-]|$)", degree, re.IGNORECASE)
        if field_match:
            field = field_match.group(1).strip()

        details = " ".join(block[2:]).strip() if len(block) > 2 else ""

        if degree.strip():
            entries.append(
                {
                    "degree": degree.strip()[:160],
                    "institution": institution.strip()[:160],
                    "field": field[:120],
                    "year": year if year_match else "",
                    "details": details[:400],
                }
            )

    return entries[:10]


def _extract_experience(lines: list[str]) -> tuple[list[dict], float]:
    def starts_new(line: str, current: list[str]) -> bool:
        if BULLET_RE.match(line):
            return False
        # A non-bullet line with a date range typically begins a new role
        if DATE_RANGE_RE.search(line) and len(current) >= 2:
            return True
        return False

    blocks = _group_blocks(lines, start_new_predicate=starts_new)
    entries: list[dict] = []
    total_months = 0

    for block in blocks:
        header_line = BULLET_RE.sub("", block[0]).strip()
        rest_lines = block[1:]

        date_match = DATE_RANGE_RE.search(header_line)
        duration = date_match.group(0).strip() if date_match else ""
        clean_header = DATE_RANGE_RE.sub("", header_line).strip(" |–—-(),")

        if not duration and rest_lines:
            second_match = DATE_RANGE_RE.search(rest_lines[0])
            if second_match:
                duration = second_match.group(0).strip()
                cleaned_second = DATE_RANGE_RE.sub("", rest_lines[0]).strip(" |–—-(),")
                if not cleaned_second:
                    rest_lines = rest_lines[1:]
                else:
                    rest_lines = [cleaned_second, *rest_lines[1:]]

        title = clean_header
        company = ""
        for sep in [" | ", " — ", " – ", " - ", " at ", " @ "]:
            if sep in clean_header:
                parts = clean_header.split(sep, 1)
                title = parts[0].strip()
                company = parts[1].strip()
                break

        if not company and rest_lines and not BULLET_RE.match(rest_lines[0]):
            company = rest_lines[0].strip(" |–—-")
            rest_lines = rest_lines[1:]

        desc_lines = [BULLET_RE.sub("", ln).strip() for ln in rest_lines if ln.strip()]
        description = " ".join(desc_lines).strip()
        duration_months = _estimate_duration_months(duration) if duration else 0
        total_months += duration_months

        if title or description:
            entries.append(
                {
                    "title": title[:120] or "Role",
                    "company": company[:120],
                    "duration": duration[:80],
                    "durationMonths": duration_months,
                    "description": description[:2000],
                }
            )

    years_estimate = round(min(50.0, total_months / 12.0), 1)
    return entries[:15], years_estimate


def _extract_projects(lines: list[str]) -> list[dict]:
    def starts_new(line: str, current: list[str]) -> bool:
        if BULLET_RE.match(line):
            return False
        # Non-bullet title line after bullet descriptions starts the next project
        if any(BULLET_RE.match(ln) for ln in current) and len(line) <= 100:
            return True
        return False

    blocks = _group_blocks(lines, start_new_predicate=starts_new)
    entries: list[dict] = []

    for block in blocks:
        header = BULLET_RE.sub("", block[0]).strip()
        body_lines = [BULLET_RE.sub("", ln).strip() for ln in block[1:] if ln.strip()]

        title = header
        header_tech = ""
        for sep in [" | ", " — ", " – ", " - ", ": "]:
            if sep in header:
                left, right = header.split(sep, 1)
                title = left.strip()
                header_tech = right.strip()
                break

        description = " ".join(body_lines).strip()
        tech_source = f"{header_tech} {description}".strip()
        technologies = extract_skills_from_text(tech_source, allow_short_aliases=False)

        if header_tech:
            raw_header_skills = [
                p.strip() for p in re.split(r"[,/|]+", header_tech) if p.strip()
            ]
            # Only append short non-numeric tokens that don't look like plain years
            extra = [
                s
                for s in raw_header_skills
                if len(s.split()) <= 3 and not re.fullmatch(r"\d{4}", s)
            ]
            technologies = normalize_skills([*technologies, *extra])

        if title:
            entries.append(
                {
                    "title": title[:140],
                    "description": description[:2000],
                    "technologies": technologies[:20],
                }
            )

    return entries[:15]


def extract_profile_from_text(text: str) -> dict:
    """Parse structured sections from resume text deterministically."""
    sections = _split_sections(text)

    summary = " ".join(sections["summary"]).strip()[:2000]
    skills = _extract_skills(sections, text)
    education = _extract_education(sections["education"])
    experience, years_of_experience = _extract_experience(sections["experience"])
    projects = _extract_projects(sections["projects"])

    warnings: list[str] = []
    if not skills:
        warnings.append("No skills were automatically detected. Please add your skills below.")
    if not education:
        warnings.append("Could not detect an Education section. Add it manually if you'd like it on your profile.")
    if not experience:
        warnings.append("No Experience section detected. Add internships or roles manually if applicable.")
    if not projects:
        warnings.append("No Projects section detected. Adding projects improves semantic matching later.")
    if experience and years_of_experience == 0:
        warnings.append("Experience dates could not be parsed automatically — please confirm your total years of experience.")

    return {
        "summary": summary,
        "skills": skills,
        "yearsOfExperience": years_of_experience,
        "education": education,
        "experience": experience,
        "projects": projects,
        "warnings": warnings,
    }
