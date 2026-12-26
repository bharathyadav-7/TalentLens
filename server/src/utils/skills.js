export function normalizeSkillList(skills = []) {
  const seen = new Set();
  const normalized = [];

  for (const raw of skills) {
    const clean = String(raw).trim().toLowerCase().replace(/\s+/g, ' ');
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      normalized.push(clean);
    }
  }

  return normalized;
}

export function escapeRegex(value = '') {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
