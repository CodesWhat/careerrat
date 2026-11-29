import { Parser } from "htmlparser2";
import { MAX_PARSE_DEPTH } from "../liveness/job-link-checker.mjs";
import { htmlToPlainText } from "../text/html-text.mjs";

// Elements whose body is raw text: a "<script" inside one is not a tag.
const RAW_TEXT_TAGS = new Set(["script", "style", "title", "textarea", "iframe", "noembed", "xmp"]);

function isNameEnd(code) {
  // whitespace, "/", ">" or the end of the input
  return Number.isNaN(code) || code === 62 || code === 47 || code <= 32;
}

function isLetter(code) {
  return (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
}

// indexOf that records how far it scanned, so tests can bound total work.
function find(input, needle, from, probe) {
  const at = input.indexOf(needle, from);
  if (probe) probe.steps += (at === -1 ? input.length : at + 1) - from + 1;
  return at;
}

// Index of the ">" that ends the tag starting at `from` (just past the name),
// stepping over quoted attribute values. -1 when the tag never ends.
function findTagEnd(input, from, probe) {
  let i = from;
  while (i < input.length) {
    const code = input.charCodeAt(i);
    if (probe) probe.steps += 1;
    if (code === 62) return i;
    if (code === 61) {
      i += 1;
      while (i < input.length && input.charCodeAt(i) <= 32) i += 1;
      const quote = input.charCodeAt(i);
      if (quote === 34 || quote === 39) {
        const close = find(input, input[i], i + 1, probe);
        if (close === -1) return -1;
        i = close;
      }
    }
    i += 1;
  }
  return -1;
}

// Index of the "</name" that closes a raw-text element, or -1. Forward-only:
// each "</" is looked at once.
function findRawTextEnd(input, name, from, probe) {
  let at = find(input, "</", from, probe);
  while (at !== -1) {
    const end = at + 2 + name.length;
    if (input.slice(at + 2, end).toLowerCase() === name && isNameEnd(input.charCodeAt(end))) {
      return at;
    }
    at = find(input, "</", at + 2, probe);
  }
  return -1;
}

function scriptType(tagText) {
  let type = "";
  const parser = new Parser(
    {
      onopentag(_name, attributes) {
        type = String(attributes.type || "")
          .trim()
          .toLowerCase();
      },
    },
    { decodeEntities: true }
  );
  parser.end(tagText);
  return type;
}

// Finds <script type="application/ld+json"> bodies with one forward scan that
// never re-anchors, so nesting depth can't make it slow. Only the JSON text
// of those blocks goes on to JSON.parse. `probe` is an optional { steps }
// counter that tests use to bound the work.
function jsonLdBlocks(html, probe = null) {
  const input = String(html || "");
  const blocks = [];
  let i = find(input, "<", 0, probe);
  while (i !== -1) {
    if (input.startsWith("<!--", i)) {
      const end = find(input, "-->", i + 4, probe);
      if (end === -1) break;
      i = find(input, "<", end + 3, probe);
      continue;
    }
    if (isLetter(input.charCodeAt(i + 1))) {
      let nameEnd = i + 1;
      while (nameEnd < input.length && !isNameEnd(input.charCodeAt(nameEnd))) nameEnd += 1;
      if (probe) probe.steps += nameEnd - i;
      const name = input.slice(i + 1, nameEnd).toLowerCase();
      const tagEnd = findTagEnd(input, nameEnd, probe);
      if (tagEnd === -1) break;
      const selfClosing = input.charCodeAt(tagEnd - 1) === 47;
      if (RAW_TEXT_TAGS.has(name) && !selfClosing) {
        const closer = findRawTextEnd(input, name, tagEnd + 1, probe);
        if (name === "script" && scriptType(input.slice(i, tagEnd + 1)) === "application/ld+json") {
          blocks.push(input.slice(tagEnd + 1, closer === -1 ? input.length : closer));
        }
        if (closer === -1) break;
        i = find(input, "<", closer + 2, probe);
        continue;
      }
      i = find(input, "<", tagEnd + 1, probe);
      continue;
    }
    i = find(input, "<", i + 1, probe);
  }
  return blocks;
}

function isJobPosting(value) {
  const types = Array.isArray(value?.["@type"]) ? value["@type"] : [value?.["@type"]];
  return types.some((type) => String(type || "").toLowerCase() === "jobposting");
}

function collectJobPostings(value, output) {
  if (Array.isArray(value)) {
    for (const item of value) collectJobPostings(item, output);
    return;
  }
  if (!value || typeof value !== "object") return;
  if (isJobPosting(value)) output.push(value);
  if (Array.isArray(value["@graph"])) collectJobPostings(value["@graph"], output);
}

function normalizeDescription(value) {
  return htmlToPlainText(String(value || ""), { blockSeparator: "\n" })
    .replace(/\u00a0/g, " ")
    .split(/\r?\n/u)
    .map((line) => line.replace(/[\t ]+/g, " ").trim())
    .filter(Boolean)
    .join("\n")
    .trim();
}

function structuredIdentifier(value) {
  if (typeof value === "string") return value.trim();
  if (!value || typeof value !== "object") return "";
  return String(value.value || value["@id"] || "").trim();
}

// Two postings are the same when every field but the identifier matches and
// the identifiers don't conflict (a missing identifier never conflicts). The
// index groups kept postings by those fields, so a new posting needs one Map
// lookup plus a Set check instead of a comparison with every earlier entry.
// `probe` is an optional { steps } counter that tests use to bound the work.
export function createStructuredPostingIndex(probe = null) {
  const groups = new Map();
  return {
    // Returns true and records the posting, or false when it duplicates one.
    add(entry) {
      if (probe) probe.steps += 1;
      const key = JSON.stringify([
        entry.title,
        entry.description,
        entry.url,
        entry.company,
        entry.location,
        entry.comp,
        entry.postedAt,
      ]);
      let group = groups.get(key);
      if (!group) {
        group = { hasUnidentified: false, identifiers: new Set() };
        groups.set(key, group);
      } else if (
        !entry.identifier ||
        group.hasUnidentified ||
        group.identifiers.has(entry.identifier)
      ) {
        return false;
      }
      if (entry.identifier) group.identifiers.add(entry.identifier);
      else group.hasUnidentified = true;
      return true;
    },
  };
}

function locationText(jobLocation) {
  const locations = Array.isArray(jobLocation) ? jobLocation : [jobLocation];
  for (const location of locations) {
    const address = location?.address;
    if (typeof address === "string" && address.trim()) return address.trim();
    if (!address || typeof address !== "object") continue;
    const locality = String(address.addressLocality || "").trim();
    if (locality.includes(",")) return locality;
    const country =
      typeof address.addressCountry === "object"
        ? address.addressCountry.name
        : address.addressCountry;
    const parts = [locality, address.addressRegion, address.postalCode, country]
      .map((part) => String(part || "").trim())
      .filter(Boolean);
    if (parts.length > 0) return [...new Set(parts)].join(", ");
  }
  return "";
}

function numberText(value) {
  if (value === null || value === undefined || String(value).trim() === "") return "";
  const number = Number(value);
  if (!Number.isFinite(number)) return "";
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(number);
}

function compensationText(baseSalary) {
  if (!baseSalary || typeof baseSalary !== "object") return "";
  const currency = String(baseSalary.currency || "").toUpperCase();
  const prefix = currency === "USD" ? "$" : currency ? `${currency} ` : "";
  const value = baseSalary.value;
  if (typeof value === "number" || typeof value === "string") {
    const amount = numberText(value);
    return amount ? `${prefix}${amount}` : "";
  }
  if (!value || typeof value !== "object") return "";
  const min = numberText(value.minValue);
  const max = numberText(value.maxValue);
  const exact = numberText(value.value);
  const amount =
    min && max ? `${prefix}${min} to ${prefix}${max}` : `${prefix}${min || max || exact}`;
  if (!min && !max && !exact) return "";
  const unit = String(value.unitText || "")
    .trim()
    .toLowerCase();
  return unit ? `${amount} per ${unit}` : amount;
}

function parsedDate(value) {
  const timestamp = Date.parse(String(value || ""));
  return Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : null;
}

export function extractStructuredJobPostings(html = "", probe = null) {
  const normalized = [];
  const index = createStructuredPostingIndex();
  for (const block of jsonLdBlocks(html, probe)) {
    let parsed;
    try {
      parsed = JSON.parse(block.trim());
    } catch {
      continue;
    }
    const postings = [];
    collectJobPostings(parsed, postings);
    for (const posting of postings) {
      const entry = {
        title: String(posting.title || "").trim(),
        description: normalizeDescription(posting.description),
        url: String(posting.url || posting["@id"] || "").trim(),
        identifier: structuredIdentifier(posting.identifier),
        company: String(posting.hiringOrganization?.name || "").trim(),
        location: locationText(posting.jobLocation),
        comp: compensationText(posting.baseSalary),
        postedAt: parsedDate(posting.datePosted),
      };
      if (!entry.title || (!entry.description && !entry.url && !entry.identifier)) continue;
      if (!index.add(entry)) continue;
      normalized.push(entry);
    }
  }
  return normalized;
}

function normalizeIdentityText(value) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim();
}

// Real pages nest a few dozen elements. Past this depth the parse stops and
// keeps what it has, so htmlparser2 never scans a huge open-element stack for
// each closing tag. `probe` is an optional { steps, maxDepth } counter that
// tests use to bound the work.
export function extractJobPageIdentity(html = "", probe = null) {
  let active = null;
  let pageTitle = "";
  let depth = 0;
  let aborted = false;
  const headings = [];
  const parser = new Parser(
    {
      onopentag(name) {
        if (aborted) return;
        depth += 1;
        if (probe) {
          probe.steps += 1;
          probe.maxDepth = Math.max(probe.maxDepth ?? 0, depth);
        }
        if (depth > MAX_PARSE_DEPTH) {
          aborted = true;
          parser.pause();
          return;
        }
        if (active || (name !== "title" && name !== "h1")) return;
        active = { name, text: "" };
      },
      ontext(text) {
        if (aborted) return;
        if (probe) probe.steps += 1;
        if (active) active.text += text;
      },
      onclosetag(name) {
        if (aborted) return;
        if (probe) probe.steps += 1;
        depth -= 1;
        if (!active || name !== active.name) return;
        const text = normalizeIdentityText(active.text);
        if (text) {
          if (name === "title" && !pageTitle) pageTitle = text;
          if (name === "h1") headings.push(text);
        }
        active = null;
      },
    },
    { decodeEntities: true }
  );
  parser.end(String(html || ""));
  return { pageTitle, headings };
}
