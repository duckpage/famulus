// Deterministic check that a question for the cloud model carries no data: it must be generic.

export interface GuardResult {
  ok: boolean;
  /** Why the text was refused, one entry per finding (never the finding itself). */
  reasons: string[];
}

const PATTERNS: Array<[string, RegExp]> = [
  ['an email address', /[\w.+-]+@[\w-]+(\.[\w-]+)+/],
  ['a URL or domain', /\b(?:https?:\/\/|www\.)\S+|\b[\w-]+\.(?:com|net|org|it|eu|de|fr|es|io|dev|info|biz|co\.uk)\b/i],
  ['an IBAN', /\b[A-Z]{2}\d{2}[ ]?(?:[A-Z0-9]{4}[ ]?){2,7}[A-Z0-9]{1,4}\b/],
  ['a phone number', /(?:\+\d{1,3}[ .-]?)?(?:\(?\d{2,4}\)?[ .-]?){2,4}\d{3,4}\b/],
  ['a VAT or tax code', /\b(?:[A-Z]{2})?\d{11}\b|\b[A-Z]{6}\d{2}[A-Z]\d{2}[A-Z]\d{3}[A-Z]\b/i],
  ['an amount', /(?:[€$£]\s?\d|\d[\d.,]*\s?(?:€|eur|euro|usd|\$|£)\b)/i],
  ['a long number (id, code, account)', /\d{5,}/],
  ['an IP address', /\b\d{1,3}(?:\.\d{1,3}){3}\b/],
  ['a file path', /(?:^|\s)(?:\/[\w.-]+){2,}/],
];

// Words that start a sentence or are common in technical questions: never treated as names.
const COMMON = new Set([
  'the', 'and', 'for', 'with', 'how', 'what', 'when', 'which', 'why', 'should', 'would', 'could', 'this', 'that',
  'odoo', 'email', 'pdf', 'excel', 'word', 'json', 'yaml', 'sql', 'python', 'typescript', 'javascript', 'api',
  'il', 'lo', 'la', 'gli', 'le', 'un', 'una', 'come', 'cosa', 'quando', 'quale', 'perché', 'questo', 'questa',
]);

/** Distinctive words of the work context: capitalised mid-sentence, or with digits; they name people, companies and records. */
export function distinctiveTerms(context: string): Set<string> {
  const terms = new Set<string>();
  // A capital after a lowercase word is a name; at a sentence start it is only grammar.
  for (const m of context.matchAll(/(?<=[a-zà-ÿ,;:] )[A-ZÀ-Ý][\wÀ-ÿ'-]{2,}\b|\b[\w-]*\d[\w-]*\b/g)) {
    const word = m[0];
    const lower = word.toLowerCase();
    if (COMMON.has(lower) || /^\d{1,4}$/.test(word)) continue;
    terms.add(lower);
  }
  return terms;
}

/** Refuses a question that contains personal or business data, or words taken from the work context. */
export function checkQuestion(question: string, context = '', maxChars = 1500): GuardResult {
  const reasons: string[] = [];
  const text = question.trim();
  if (!text) reasons.push('the question is empty');
  if (text.length > maxChars) reasons.push(`the question is longer than ${maxChars} characters`);
  for (const [label, re] of PATTERNS) if (re.test(text)) reasons.push(`it contains ${label}`);

  if (context) {
    const terms = distinctiveTerms(context);
    const leaked = new Set<string>();
    for (const m of text.matchAll(/[\wÀ-ÿ'-]{3,}/g)) {
      const lower = m[0].toLowerCase();
      if (terms.has(lower)) leaked.add(lower);
    }
    if (leaked.size) reasons.push(`it repeats ${leaked.size} distinctive word(s) of the task (names, codes)`);
  }
  return { ok: reasons.length === 0, reasons };
}
