import re
from app.config import load_skill_aliases, load_skills_catalog


def _clean_token(value: str) -> str:
    return re.sub(r"\s+", " ", value.strip().lower()).strip(".,;:()[]{}\"'-•*")


def normalize_skill(raw: str) -> str:
    """Normalize a single skill string using the canonical alias map."""
    token = _clean_token(raw)
    if not token:
        return ""
    aliases = load_skill_aliases()
    return aliases.get(token, token)


def normalize_skills(raw_skills: list[str]) -> list[str]:
    """Normalize and deduplicate a list of skills while preserving order."""
    seen: set[str] = set()
    result: list[str] = []
    for raw in raw_skills:
        canonical = normalize_skill(raw)
        if canonical and canonical not in seen:
            seen.add(canonical)
            result.append(canonical)
    return result


def _term_pattern(term: str) -> re.Pattern[str]:
    """Build a boundary-safe regex that handles symbols like c++, c#, node.js."""
    escaped = re.escape(term)
    return re.compile(rf"(?<![a-zA-Z0-9+#]){escaped}(?![a-zA-Z0-9+#])", re.IGNORECASE)


# Terms too ambiguous to match blindly in free prose without a dedicated skills section
_AMBIGUOUS_PROSE_TERMS = {"c", "go", "rest", "ml", "dl", "js", "ts", "py", "gh", "tf"}


def extract_skills_from_text(text: str, allow_short_aliases: bool = False) -> list[str]:
    """Find canonical skills and aliases mentioned in free text."""
    if not text:
        return []

    aliases = load_skill_aliases()
    catalog = load_skills_catalog()

    candidates: dict[str, str] = {}
    for skill in catalog:
        candidates[skill] = skill
    for alias, canonical in aliases.items():
        if alias not in candidates:
            candidates[alias] = canonical

    # Match longer terms first for cleaner precedence (e.g. "spring boot" before "spring")
    sorted_terms = sorted(candidates.keys(), key=len, reverse=True)
    found: set[str] = set()
    ordered: list[str] = []

    for term in sorted_terms:
        if not allow_short_aliases and term in _AMBIGUOUS_PROSE_TERMS:
            continue
        if _term_pattern(term).search(text):
            canonical = candidates[term]
            if canonical not in found:
                found.add(canonical)
                ordered.append(canonical)

    return ordered
