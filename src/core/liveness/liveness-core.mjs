const PRIMARY_EXPIRED_PATTERNS = [
  /job (is )?no longer available/i,
  /job.*no longer open/i,
  /position has been filled/i,
  /this job has expired/i,
  /job posting has expired/i,
  /\bjob expired\b/i,
  /no longer accepting applications/i,
  /this (position|role|job) (is )?no longer/i,
  /this job (listing )?is closed/i,
  /job (listing )?not found/i,
  /sorry,?\s+this job was removed\b/i,
  /applications?\s+(?:(?:have|are|is)\s+)?closed/i,
  /closed on \d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i,
  /closed on (?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\s+\d{1,2}/i,
  /\b(?:expired|archived):\s*(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\s+\d{1,2},?\s+\d{4}\b/i,
];

const PAGE_EXPIRED_PATTERNS = [
  /(?:account|career page) is no longer active/i,
  /the page you are looking for doesn.t exist/i,
];

const RECOMMENDATION_SECTION_PATTERNS = [
  /\bother jobs you might like\b/i,
  /\brecommended jobs\b/i,
  /\brelated jobs\b/i,
  /\bsimilar jobs\b/i,
  /\bjobs you (?:may|might) (?:also )?like\b/i,
  /\bsee open jobs similar to\b/i,
];

// Same matches as /\d+\s+jobs?\s+found/i without the retries: a digit run can
// only be followed by whitespace at its end, so each run is checked once and
// the scan never moves backwards. `probe` is an optional { steps } counter
// that tests use to bound the work.
const WHITESPACE = /\s/;

function wordAt(text, index, word) {
  if (index + word.length > text.length) return false;
  for (let k = 0; k < word.length; k += 1) {
    let code = text.charCodeAt(index + k);
    if (code >= 65 && code <= 90) code += 32;
    if (code !== word.charCodeAt(k)) return false;
  }
  return true;
}

function skipWhitespace(text, index, probe) {
  let i = index;
  while (i < text.length && WHITESPACE.test(text[i])) {
    i += 1;
    if (probe) probe.steps += 1;
  }
  return i;
}

export function hasJobsFoundListing(text = "", probe = null) {
  const input = String(text);
  let i = 0;
  while (i < input.length) {
    if (probe) probe.steps += 1;
    const code = input.charCodeAt(i);
    if (code < 48 || code > 57) {
      i += 1;
      continue;
    }
    while (i < input.length && input.charCodeAt(i) >= 48 && input.charCodeAt(i) <= 57) {
      i += 1;
      if (probe) probe.steps += 1;
    }
    const afterSpace = skipWhitespace(input, i, probe);
    if (afterSpace > i && wordAt(input, afterSpace, "job")) {
      let k = afterSpace + 3;
      if (wordAt(input, k, "s")) k += 1;
      const afterJobs = skipWhitespace(input, k, probe);
      if (afterJobs > k && wordAt(input, afterJobs, "found")) return true;
    }
    i = afterSpace;
  }
  return false;
}

const LISTING_PAGE_PATTERNS = [
  {
    source: "\\d+\\s+jobs?\\s+found",
    test: (text) => hasJobsFoundListing(text),
  },
  /search for jobs page is loaded/i,
];

// Bot-wall / anti-automation interstitials (Cloudflare, hCaptcha, JS challenge).
// These return 200-OK with thin HTML, so without this tier they fall into the
// `insufficient_content` branch and get classified `expired` — permanently
// deduping a job that is actually live behind the challenge.
const BOT_CHALLENGE_PATTERNS = [
  /just a moment/i,
  /checking your browser/i,
  /cloudflare ray id/i,
  /enable javascript and cookies/i,
  /verify you are (a )?human/i,
  /attention required/i,
  /needs to review the security of your connection/i,
];

// Same matches as /[?&][^#]*expired[_-]?jd[_-]?redirect/i. Each "#"-free
// segment only needs its first "?" or "&", so every character is read a
// constant number of times instead of once per separator.
const EXPIRED_REDIRECT_TOKEN = /expired[_-]?jd[_-]?redirect/i;

export function hasExpiredRedirectParam(url = "", probe = null) {
  const input = String(url);
  let start = 0;
  while (start <= input.length) {
    let end = input.indexOf("#", start);
    if (end === -1) end = input.length;
    const segment = input.slice(start, end);
    if (probe) probe.steps += segment.length + 1;
    const separator = segment.search(/[?&]/);
    if (separator !== -1) {
      const rest = segment.slice(separator + 1);
      if (probe) probe.steps += rest.length;
      if (EXPIRED_REDIRECT_TOKEN.test(rest)) return true;
    }
    start = end + 1;
  }
  return false;
}

const EXPIRED_URL_PATTERNS = [
  /[?&]error=true/i,
  {
    source: "[?&][^#]*expired[_-]?jd[_-]?redirect",
    test: (url) => hasExpiredRedirectParam(url),
  },
];

const APPLY_PATTERNS = [/\bapply\b/i, /submit application/i, /easy apply/i, /start application/i];

const MIN_CONTENT_CHARS = 300;

function firstMatch(patterns, text = "") {
  return patterns.find((pattern) => pattern.test(text));
}

function hasApplyControl(controls = []) {
  return controls.some((control) => APPLY_PATTERNS.some((pattern) => pattern.test(control)));
}

export function primaryPostingText(bodyText = "") {
  const text = String(bodyText);
  let end = text.length;
  for (const pattern of RECOMMENDATION_SECTION_PATTERNS) {
    const match = pattern.exec(text);
    if (match && match.index < end) end = match.index;
  }
  return text.slice(0, end);
}

export function classifyLiveness({
  status = 0,
  finalUrl = "",
  bodyText = "",
  applyControls = [],
} = {}) {
  if (status === 404 || status === 410) {
    return { result: "expired", code: "http_gone", reason: `HTTP ${status}` };
  }
  // 401/403/429/5xx say nothing about whether the job is still open. A thin
  // error page must never read as "expired" and get a live job dropped.
  if (status >= 400) {
    return {
      result: "uncertain",
      code: "http_error",
      reason: `HTTP ${status}: the site did not return the page, so the job could not be checked`,
    };
  }

  const expiredUrl = firstMatch(EXPIRED_URL_PATTERNS, finalUrl);
  if (expiredUrl) {
    return {
      result: "expired",
      code: "expired_url",
      reason: `redirect to ${finalUrl}`,
    };
  }

  const primaryExpired = firstMatch(
    PRIMARY_EXPIRED_PATTERNS,
    primaryPostingText(bodyText).slice(0, 2000)
  );
  if (primaryExpired) {
    return {
      result: "expired",
      code: "expired_body",
      reason: `pattern matched: ${primaryExpired.source}`,
    };
  }

  const expiredBody = firstMatch(PAGE_EXPIRED_PATTERNS, bodyText);
  if (expiredBody) {
    return {
      result: "expired",
      code: "expired_body",
      reason: `pattern matched: ${expiredBody.source}`,
    };
  }

  if (hasApplyControl(applyControls)) {
    return {
      result: "active",
      code: "apply_control_visible",
      reason: "visible apply control detected",
    };
  }

  const listingPage = firstMatch(LISTING_PAGE_PATTERNS, bodyText);
  if (listingPage) {
    return {
      result: "expired",
      code: "listing_page",
      reason: `pattern matched: ${listingPage.source}`,
    };
  }

  const botChallenge = firstMatch(BOT_CHALLENGE_PATTERNS, bodyText);
  if (botChallenge) {
    return {
      result: "uncertain",
      code: "bot_challenge",
      reason: `bot-wall interstitial matched: ${botChallenge.source} - check manually`,
    };
  }

  if (bodyText.trim().length < MIN_CONTENT_CHARS) {
    return {
      result: "uncertain",
      code: "thin_content",
      reason:
        "page had almost no content (likely a shell or error page), so the job could not be checked",
    };
  }

  return {
    result: "uncertain",
    code: "no_apply_control",
    reason: "content present but no visible apply control found",
  };
}

export { APPLY_PATTERNS };
