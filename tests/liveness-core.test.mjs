import assert from "node:assert/strict";
import test from "node:test";

import {
  classifyLiveness,
  hasExpiredRedirectParam,
  hasJobsFoundListing,
  primaryPostingText,
} from "../src/core/liveness/liveness-core.mjs";

test("classifies a visible apply control as active", () => {
  const result = classifyLiveness({
    status: 200,
    finalUrl: "https://jobs.example.com/role",
    bodyText: "Senior Forward Deployed Engineer\nAbout the role\nRequirements",
    applyControls: ["Apply for this job"],
  });

  assert.equal(result.result, "active");
  assert.equal(result.code, "apply_control_visible");
});

test("expired body text wins even when generic apply text is present", () => {
  const result = classifyLiveness({
    status: 200,
    finalUrl: "https://jobs.example.com/role",
    bodyText: "This job is no longer available. Apply to other roles on our careers page.",
    applyControls: ["Apply"],
  });

  assert.equal(result.result, "expired");
  assert.equal(result.code, "expired_body");
});

test("a primary no-longer-accepting banner expires an Accel portfolio posting", () => {
  const result = classifyLiveness({
    status: 200,
    finalUrl:
      "https://jobs.accel.com/companies/squarespace/jobs/84408668-staff-software-engineer-backend-communications-platform",
    bodyText:
      "Staff Software Engineer, Backend (Communications Platform) Squarespace This job is no longer accepting applications See open jobs at Squarespace. See open jobs similar to this role.",
    applyControls: ["Apply to a similar job"],
  });

  assert.equal(result.result, "expired");
  assert.equal(result.code, "expired_body");
});

test("a primary removed-job banner expires a Built In posting", () => {
  const result = classifyLiveness({
    status: 200,
    finalUrl: "https://www.builtinnyc.com/job/staff-platform-engineer-1745/6283094",
    bodyText:
      "Collibra Staff Platform Engineer (1745) Sorry, this job was removed at 04:14 p.m. (EST) on Friday, Jun 27, 2025 Remote or Hybrid Hiring Remotely in USA Similar Jobs Headway Director of Customer Experience Operations Easy Apply",
    applyControls: ["Easy Apply"],
  });

  assert.equal(result.result, "expired");
  assert.equal(result.code, "expired_body");
});

test("a stale recommendation does not expire the active primary posting", () => {
  const result = classifyLiveness({
    status: 200,
    finalUrl: "https://jobs.example.com/active-role",
    bodyText:
      "Active Staff Platform Engineer Apply now Primary job details. Similar Jobs Staff Backend Engineer This job is no longer accepting applications",
    applyControls: ["Apply now", "Apply to a similar job"],
  });

  assert.equal(result.result, "active");
  assert.equal(result.code, "apply_control_visible");
});

test("primary posting text finds a recommendation boundary after a long description", () => {
  const bodyText = `Staff Platform Engineer ${"Detailed responsibility. ".repeat(110)}Final primary requirement. Similar Jobs This job is no longer accepting applications`;

  const primary = primaryPostingText(bodyText);

  assert.match(primary, /Final primary requirement/);
  assert.doesNotMatch(primary, /Similar Jobs|no longer accepting applications/);
});

test("an inactive employer account wins over generic application-site controls", () => {
  const result = classifyLiveness({
    status: 200,
    finalUrl: "https://employer.applytojob.com/apply/abc/Assistant-General-Manager",
    bodyText: "JazzHR Inactive Career Page. This account is no longer active. Learn more.",
    applyControls: ["Apply"],
  });

  assert.equal(result.result, "expired");
  assert.equal(result.code, "expired_body");
});

test("a bare job-expired banner wins over recommendation and sign-in controls", () => {
  const result = classifyLiveness({
    status: 200,
    finalUrl: "https://aggregator.example/job-listing/event-operations-manager",
    bodyText: "Job expired. This job from Apr 30, 2026 is no longer available for applications.",
    applyControls: ["Apply", "Sign in"],
  });

  assert.equal(result.result, "expired");
  assert.equal(result.code, "expired_body");
});

test("an expired LinkedIn redirect is expired even when the destination has apply controls", () => {
  const result = classifyLiveness({
    status: 200,
    finalUrl: "https://www.linkedin.com/jobs/lead-bartender-jobs?trk=expired_jd_redirect",
    bodyText: "Lead bartender jobs in New York. Browse current opportunities.",
    applyControls: ["Apply"],
  });

  assert.equal(result.result, "expired");
  assert.equal(result.code, "expired_url");
});

test("bare expired and archived date banners win over recommendation apply controls", () => {
  for (const banner of ["Expired: Apr 21, 2026", "Archived: May 8, 2026"]) {
    const result = classifyLiveness({
      status: 200,
      finalUrl: "https://culinary.example/jobs/123-Bar-Manager",
      bodyText: `${banner}\nBar Manager\nSimilar jobs`,
      applyControls: ["Apply to a similar job"],
    });

    assert.equal(result.result, "expired", banner);
    assert.equal(result.code, "expired_body", banner);
  }
});

test("an archived recommendation card does not close the active primary posting", () => {
  const result = classifyLiveness({
    status: 200,
    finalUrl: "https://jobs.example.com/active-role",
    bodyText: `Active Bar Manager\nApply now\n${"Primary job details. ".repeat(140)}\nOther jobs you might like\nArchived: May 8, 2026`,
    applyControls: ["Apply now"],
  });

  assert.equal(result.result, "active");
  assert.equal(result.code, "apply_control_visible");
});

test("short pages without apply controls are uncertain, not expired", () => {
  const result = classifyLiveness({
    status: 200,
    finalUrl: "https://jobs.example.com/role",
    bodyText: "Careers",
    applyControls: [],
  });

  assert.equal(result.result, "uncertain");
  assert.equal(result.code, "thin_content");
});

test("HTTP errors other than 404 and 410 are uncertain, never expired", () => {
  for (const status of [401, 403, 429, 500, 503]) {
    const result = classifyLiveness({
      status,
      finalUrl: "https://jobs.example.com/role",
      bodyText: "",
      applyControls: [],
    });
    assert.equal(result.result, "uncertain", `status ${status}`);
    assert.equal(result.code, "http_error");
  }
  assert.equal(
    classifyLiveness({
      status: 404,
      finalUrl: "https://jobs.example.com/x",
      bodyText: "",
    }).result,
    "expired"
  );
});

// CR136: the old regexes, kept as the reference the linear scans must match.
const REFERENCE_LISTING = /\d+\s+jobs?\s+found/i;
const REFERENCE_EXPIRED_REDIRECT = /[?&][^#]*expired[_-]?jd[_-]?redirect/i;

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomString(random, tokens, maxTokens) {
  const length = 1 + Math.floor(random() * maxTokens);
  let out = "";
  for (let k = 0; k < length; k += 1) out += tokens[Math.floor(random() * tokens.length)];
  return out;
}

test("hasJobsFoundListing matches the old regex on hand cases", () => {
  for (const text of [
    "",
    "42 jobs found",
    "1 job found",
    "12  JOBS\n\tFOUND",
    "no 3jobs found",
    "3 jobsfound",
    "3 job s found",
    "x 12 34 jobs found",
    "999999 job",
    "7\u00a0jobs\u00a0found",
    "a 1 jobs  nope 2 jobs found",
    "1 jobss found",
    "12345678901234567890x jobs found",
  ]) {
    assert.equal(hasJobsFoundListing(text), REFERENCE_LISTING.test(text), JSON.stringify(text));
  }
});

test("hasJobsFoundListing matches the old regex on seeded random text", () => {
  const tokens = [
    "1",
    "23",
    "9",
    " ",
    "  ",
    "\n",
    "\u00a0",
    "job",
    "jobs",
    "JOBS",
    "s",
    "found",
    "Found",
    "x",
    ".",
  ];
  const random = seededRandom(0x136a);
  for (let n = 0; n < 4000; n += 1) {
    const text = randomString(random, tokens, 12);
    assert.equal(hasJobsFoundListing(text), REFERENCE_LISTING.test(text), JSON.stringify(text));
  }
});

test("hasJobsFoundListing does a bounded amount of scanning on adversarial input", () => {
  for (const unit of ["1", "1 ", "1 job ", "1 jobs  ", "12 jobs  fou", " 1"]) {
    for (const n of [300, 20000]) {
      const text = unit.repeat(n);
      const probe = { steps: 0 };
      const found = hasJobsFoundListing(text, probe);
      if (n <= 300) assert.equal(found, REFERENCE_LISTING.test(text));
      assert.ok(
        probe.steps <= 4 * text.length + 4,
        `${JSON.stringify(unit)} x${n} took ${probe.steps} steps for ${text.length} chars`
      );
    }
  }
});

test("hasExpiredRedirectParam matches the old regex on hand cases", () => {
  for (const url of [
    "",
    "https://x.test/jobs?expired_jd_redirect=1",
    "https://x.test/jobs?a=1&expiredjdredirect",
    "https://x.test/jobs?x=1#expired-jd-redirect",
    "https://x.test/jobs#a?expired_jd_redirect",
    "https://x.test/jobs/expired_jd_redirect",
    "https://x.test/jobs&EXPIRED-JD_REDIRECT",
    "https://x.test/?a#b&c#expired_jd_redirect",
    "https://x.test/?a=1&b=2&c=3",
    "?",
    "&expired_jd_redirect",
    "expired_jd_redirect?",
  ]) {
    assert.equal(
      hasExpiredRedirectParam(url),
      REFERENCE_EXPIRED_REDIRECT.test(url),
      JSON.stringify(url)
    );
  }
});

test("hasExpiredRedirectParam matches the old regex on seeded random URLs", () => {
  const tokens = [
    "?",
    "&",
    "#",
    "expired",
    "jd",
    "redirect",
    "_",
    "-",
    "x",
    "=",
    "/",
    "EXPIRED",
    "a",
  ];
  const random = seededRandom(0x136b);
  for (let n = 0; n < 4000; n += 1) {
    const url = randomString(random, tokens, 14);
    assert.equal(
      hasExpiredRedirectParam(url),
      REFERENCE_EXPIRED_REDIRECT.test(url),
      JSON.stringify(url)
    );
  }
});

test("hasExpiredRedirectParam does a bounded amount of scanning on adversarial input", () => {
  for (const unit of ["&", "?a&", "&expired_jd_", "&expired_jd_redirec", "&a#", "?expired"]) {
    for (const n of [300, 20000]) {
      const url = `https://x.test/${unit.repeat(n)}`;
      const probe = { steps: 0 };
      const found = hasExpiredRedirectParam(url, probe);
      if (n <= 300) assert.equal(found, REFERENCE_EXPIRED_REDIRECT.test(url));
      assert.ok(
        probe.steps <= 4 * url.length + 4,
        `${JSON.stringify(unit)} x${n} took ${probe.steps} steps for ${url.length} chars`
      );
    }
  }
});

test("classifyLiveness still reports the listing and expired-redirect patterns", () => {
  const listing = classifyLiveness({
    status: 200,
    finalUrl: "https://x.test/jobs",
    bodyText: "Showing 42 jobs found",
  });
  assert.equal(listing.code, "listing_page");
  assert.equal(listing.reason, "pattern matched: \\d+\\s+jobs?\\s+found");
  const redirect = classifyLiveness({
    status: 200,
    finalUrl: "https://x.test/jobs?expired_jd_redirect=1",
    bodyText: "x",
  });
  assert.equal(redirect.code, "expired_url");
});
