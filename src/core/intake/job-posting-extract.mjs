import { parseHtmlEvents } from "../text/html-events.mjs";
import { htmlToPlainText } from "../text/html-text.mjs";

// JSON-LD script bodies, found with the same tree rules the page parser uses
// (see html-events.mjs), so a body is whatever that parser would call the
// text of a <script type="application/ld+json">. `probe` is an optional
// { steps } counter that tests use to bound the work.
function jsonLdBlocks(html, probe = null) {
  const blocks = [];
  let active = null;
  parseHtmlEvents(
    html,
    {
      onopentag(name, type) {
        if (name === "script" && coerceText(type).trim().toLowerCase() === "application/ld+json") {
          active = "";
        }
      },
      ontext(text) {
        if (active !== null) active += text;
      },
      onclosetag(name) {
        if (name !== "script" || active === null) return;
        blocks.push(active);
        active = null;
      },
    },
    probe
  );
  return blocks;
}

// String(value || "") without the recursion. String() on a nested array runs
// Array.prototype.join recursively, which gets super-linear on deep or wide
// nesting and can throw RangeError. This walks the arrays with an explicit
// stack and gives the same text wherever String() succeeds: elements are
// joined with commas at every level, null and undefined become "", and
// anything else goes through String().
// `probe` is an optional { steps } counter that tests use to bound the work.
export function coerceText(value, probe = null) {
  if (!value) return "";
  if (!Array.isArray(value)) return String(value);
  const parts = [];
  const stack = [{ items: value, next: 0 }];
  while (stack.length > 0) {
    if (probe) probe.steps += 1;
    const frame = stack[stack.length - 1];
    if (frame.next >= frame.items.length) {
      stack.pop();
      continue;
    }
    if (frame.next > 0) parts.push(",");
    const item = frame.items[frame.next];
    frame.next += 1;
    if (Array.isArray(item)) stack.push({ items: item, next: 0 });
    else if (item !== null && item !== undefined) parts.push(String(item));
  }
  return parts.join("");
}

function isJobPosting(value) {
  const types = Array.isArray(value?.["@type"]) ? value["@type"] : [value?.["@type"]];
  return types.some((type) => coerceText(type).toLowerCase() === "jobposting");
}

// Iterative so deeply nested arrays or @graph chains can't overflow the stack.
// Visits in document order, same as the recursive walk it replaced.
export function collectJobPostings(root, output) {
  const pending = [root];
  while (pending.length > 0) {
    const value = pending.pop();
    if (Array.isArray(value)) {
      for (let i = value.length - 1; i >= 0; i -= 1) pending.push(value[i]);
      continue;
    }
    if (!value || typeof value !== "object") continue;
    try {
      if (isJobPosting(value)) output.push(value);
    } catch {
      // A node whose @type can't be read is skipped. Its siblings and @graph
      // still get walked.
    }
    if (Array.isArray(value["@graph"])) pending.push(value["@graph"]);
  }
}

function normalizeDescription(value, probe = null) {
  return htmlToPlainText(coerceText(value), { blockSeparator: "\n", probe })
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
  return coerceText(value.value || value["@id"]).trim();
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
    const locality = coerceText(address.addressLocality).trim();
    if (locality.includes(",")) return locality;
    const country =
      typeof address.addressCountry === "object"
        ? address.addressCountry.name
        : address.addressCountry;
    const parts = [locality, address.addressRegion, address.postalCode, country]
      .map((part) => coerceText(part).trim())
      .filter(Boolean);
    if (parts.length > 0) return [...new Set(parts)].join(", ");
  }
  return "";
}

function numberText(value, probe = null) {
  if (value === null || value === undefined) return "";
  // Arrays go through the iterative coerceText once. Everything else keeps
  // String()/Number() semantics, so 0 and false still convert as before.
  const isArray = Array.isArray(value);
  const text = isArray ? coerceText(value, probe) : String(value);
  if (text.trim() === "") return "";
  const number = Number(isArray ? text : value);
  if (!Number.isFinite(number)) return "";
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(number);
}

function compensationText(baseSalary, probe = null) {
  if (!baseSalary || typeof baseSalary !== "object") return "";
  const currency = coerceText(baseSalary.currency).toUpperCase();
  const prefix = currency === "USD" ? "$" : currency ? `${currency} ` : "";
  const value = baseSalary.value;
  if (typeof value === "number" || typeof value === "string") {
    const amount = numberText(value, probe);
    return amount ? `${prefix}${amount}` : "";
  }
  if (!value || typeof value !== "object") return "";
  const min = numberText(value.minValue, probe);
  const max = numberText(value.maxValue, probe);
  const exact = numberText(value.value, probe);
  const amount =
    min && max ? `${prefix}${min} to ${prefix}${max}` : `${prefix}${min || max || exact}`;
  if (!min && !max && !exact) return "";
  const unit = coerceText(value.unitText).trim().toLowerCase();
  return unit ? `${amount} per ${unit}` : amount;
}

function parsedDate(value) {
  const timestamp = Date.parse(coerceText(value));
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
    try {
      collectJobPostings(parsed, postings);
    } catch {
      continue;
    }
    for (const posting of postings) {
      let entry;
      try {
        entry = {
          title: coerceText(posting.title).trim(),
          description: normalizeDescription(posting.description, probe),
          url: coerceText(posting.url || posting["@id"]).trim(),
          identifier: structuredIdentifier(posting.identifier),
          company: coerceText(posting.hiringOrganization?.name).trim(),
          location: locationText(posting.jobLocation),
          comp: compensationText(posting.baseSalary, probe),
          postedAt: parsedDate(posting.datePosted),
        };
      } catch {
        // One malformed posting must not stop the others.
        continue;
      }
      if (!entry.title || (!entry.description && !entry.url && !entry.identifier)) continue;
      if (!index.add(entry)) continue;
      normalized.push(entry);
    }
  }
  return normalized;
}

function normalizeIdentityText(value) {
  return coerceText(value).replace(/\s+/g, " ").trim();
}

// Reads the whole document. The parser's open-element bookkeeping is O(1) per
// event, so nesting depth costs nothing and later siblings are still read.
// `probe` is an optional { steps } counter that tests use to bound the work.
export function extractJobPageIdentity(html = "", probe = null) {
  let active = null;
  let pageTitle = "";
  const headings = [];
  parseHtmlEvents(
    html,
    {
      onopentag(name) {
        if (active || (name !== "title" && name !== "h1")) return;
        active = { name, text: "" };
      },
      ontext(text) {
        if (active) active.text += text;
      },
      onclosetag(name) {
        if (!active || name !== active.name) return;
        const text = normalizeIdentityText(active.text);
        if (text) {
          if (name === "title" && !pageTitle) pageTitle = text;
          if (name === "h1") headings.push(text);
        }
        active = null;
      },
    },
    probe
  );
  return { pageTitle, headings };
}
