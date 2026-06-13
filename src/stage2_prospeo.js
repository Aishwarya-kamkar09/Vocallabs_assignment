/**
 * stage2_prospeo.js — Find decision-makers + emails using Prospeo API.
 *
 * EXACT API format per official docs (prospeo.io/api-docs):
 *
 * Step 1 → POST /search-person
 * {
 *   "page": 1,
 *   "filters": {
 *     "company": { "websites": { "include": ["hubspot.com"] } },
 *     "person_seniority": { "include": ["Founder/Owner", "C-Suite", "Vice President", "Head", "Director"] }
 *   }
 * }
 *
 * Step 2 → POST /enrich-person
 * {
 *   "only_verified_email": false,
 *   "enrich_mobile": false,
 *   "data": { "person_id": "..." }
 * }
 */

const axios = require("axios");
const config = require("./config");
const { log } = require("./logger");

const BASE    = "https://api.prospeo.io";
const HEADERS = { "Content-Type": "application/json", "X-KEY": config.PROSPEO_API_KEY };

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

/**
 * Step 1: Search persons by company website.
 * Uses exact filter structure from Prospeo docs.
 */
async function searchPersons(domain) {
  const body = {
    page: 1,
    filters: {
      company: {
        websites: {
          include: [domain],
        },
      },
      person_seniority: {
        include: ["Founder/Owner", "C-Suite", "Vice President", "Head", "Director"],
      },
    },
  };

  const res = await axios.post(`${BASE}/search-person`, body, {
    headers: HEADERS,
    timeout: 20000,
  });

  if (res.data?.error) {
    const code = res.data?.error_code || "";
    if (code === "NO_RESULTS" || code === "INSUFFICIENT_CREDITS") return [];
    throw new Error(`${res.data.error_code}: ${res.data.filter_error || res.data.error}`);
  }

  const results = res.data?.results || [];
  return results
    .slice(0, config.PROSPEO_MAX_PER_DOMAIN || 3)
    .map((r) => ({
      person_id:   r.person?.person_id       || "",
      firstName:   r.person?.first_name      || "",
      lastName:    r.person?.last_name       || "",
      jobTitle:    r.person?.current_job_title || r.person?.headline || "",
      linkedinUrl: r.person?.linkedin_url    || "",
      companyName: r.company?.name           || domain,
    }))
    .filter((p) => p.person_id);
}

/**
 * Step 2: Enrich a person_id → returns email + full profile.
 */
async function enrichPerson(stub, domain) {
  const body = {
    only_verified_email: false,
    enrich_mobile: false,
    data: {
      person_id: stub.person_id,
    },
  };

  const res = await axios.post(`${BASE}/enrich-person`, body, {
    headers: HEADERS,
    timeout: 20000,
  });

  if (res.data?.error) return null;

  const p = res.data?.person;
  if (!p) return null;

  // email can be { value, status } object or a plain string
  const emailObj  = p.email || {};
  const emailStr  =
    typeof emailObj === "string"
      ? emailObj
      : emailObj.value || emailObj.email || "";

  if (!emailStr) return null;

  return {
    firstName:   p.first_name         || stub.firstName,
    lastName:    p.last_name          || stub.lastName,
    jobTitle:    p.current_job_title  || stub.jobTitle,
    linkedinUrl: p.linkedin_url       || stub.linkedinUrl,
    email:       emailStr,
    emailStatus: typeof emailObj === "object" ? (emailObj.status || "unknown") : "unknown",
    company:     stub.companyName     || domain,
    domain,
  };
}

/**
 * Fetch all contacts for one domain (search → enrich each).
 */
async function fetchContactsForDomain(domain) {
  let stubs;
  try {
    stubs = await searchPersons(domain);
  } catch (err) {
    if (err.response?.status === 429) throw new Error("Prospeo rate limit. Increase RATE_LIMIT_DELAY.");
    log(`   ⚠️  search-person failed for ${domain}: ${err.response?.status || ""} ${err.message.slice(0,120)} — skipping`);
    return [];
  }

  if (!stubs.length) {
    if (config.VERBOSE) log(`      (no results for ${domain})`);
    return [];
  }

  const contacts = [];
  for (const stub of stubs) {
    await sleep(1500);
    try {
      const contact = await enrichPerson(stub, domain);
      if (contact) {
        contacts.push(contact);
        if (config.VERBOSE)
          log(`      + ${contact.firstName} ${contact.lastName} (${contact.jobTitle}) — ${contact.email}`);
      }
    } catch (err) {
      if (config.VERBOSE) log(`      ⚠️  enrich failed: ${err.message}`);
    }
  }

  return contacts;
}

/**
 * Main export.
 */
async function findDecisionMakers(domains) {
  if (!config.PROSPEO_API_KEY) {
    throw new Error("PROSPEO_API_KEY not set. Get it at: https://app.prospeo.io/api");
  }

  const allContacts = [];

  for (let i = 0; i < domains.length; i++) {
    const domain = domains[i];
    if (config.VERBOSE) log(`   [${i + 1}/${domains.length}] Searching ${domain}`);

    const contacts = await fetchContactsForDomain(domain);
    allContacts.push(...contacts);

    if (i < domains.length - 1) await sleep(config.RATE_LIMIT_DELAY);
  }

  // Deduplicate by email
  const seen = new Set();
  return allContacts.filter((c) => {
    if (!c.email || seen.has(c.email)) return false;
    seen.add(c.email);
    return true;
  });
}

module.exports = { findDecisionMakers };
