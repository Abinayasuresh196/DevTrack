// Words that join skills when people type a sentence instead of a comma list,
// e.g. "node js and mongodb with react" -> ["node js", "mongodb", "react"].
const STOPWORDS = [
  "and", "or", "plus", "with", "also", "including", "include", "includes", "such as",
  "as well as", "along with", "together with", "then", "etc", "etcetera",
];

const STOPWORD_PATTERN = new RegExp(`(?:^|\\s)(?:${STOPWORDS.map((word) => word.replace(/ /g, "\\s+")).join("|")})(?=\\s|$|[.,;])`, "gi");
// Punctuation that separates items; "&" only when it stands alone ("AT&T" stays whole).
const DELIMITER_PATTERN = /[,;|\n\r•·]+|(?:^|\s)&(?=\s|$)|\s[-–—]\s/g;
const LEADING_LABEL = /^\s*(?:my\s+)?(?:key\s+|technical\s+)?skills?\s*(?:are|is|include)?\s*[:-]?\s*/i;

const MIN_WORDS_TO_SPLIT = 3;
export const MAX_SKILLS = 20;
export const MAX_SKILL_LENGTH = 50;

/** Turn free text into a clean, de-duplicated list of skills. */
export function parseSkills(text) {
  const normalized = String(text ?? "")
    .replace(LEADING_LABEL, "")
    .replace(DELIMITER_PATTERN, ",")
    .replace(STOPWORD_PATTERN, ",");
  const seen = new Set();
  const skills = [];
  for (const part of normalized.split(",")) {
    const cleaned = part.replace(/^[\s.:\u2022-]+|[\s.:-]+$/g, "").replace(/\s+/g, " ");
    // One or two words stay together ("machine learning"); three or more with no separator are
    // treated as a space-separated list ("html css javascript").
    const pieces = cleaned.split(" ").length >= MIN_WORDS_TO_SPLIT ? cleaned.split(" ") : [cleaned];
    for (const skill of pieces) {
      const key = skill.toLowerCase();
      if (skill && !seen.has(key)) {
        seen.add(key);
        skills.push(skill);
      }
    }
  }
  return skills;
}

/** Returns an error message, or "" when the parsed skills are acceptable. */
export function validateSkills(skills) {
  if (skills.length > MAX_SKILLS) return `Enter at most ${MAX_SKILLS} skills.`;
  if (skills.some((skill) => skill.length > MAX_SKILL_LENGTH)) {
    return `Each skill must be ${MAX_SKILL_LENGTH} characters or fewer.`;
  }
  return "";
}
