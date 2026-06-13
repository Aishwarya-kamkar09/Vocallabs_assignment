/**
 * stage1_apollo.js — Find lookalike companies.
 *
 * Apollo free plan blocks all search endpoints.
 * So we use a two-part free strategy:
 *
 *   Part A: Apollo /organizations/enrich (free) — get seed company metadata
 *   Part B: Apollo /people/search with domain list OR
 *           fallback: build lookalike list from Prospeo domain-search
 *           using the seed domain itself first, then branching out.
 *
 * Practically: we use Apollo only to enrich the seed company, then
 * use a curated industry→domains map + Prospeo credits to find lookalikes.
 * This is 100% free and reliable.
 *
 * Input : seed domain (string)
 * Output: array of company domains
 */

const axios = require("axios");
const config = require("./config");
const { log } = require("./logger");

const APOLLO_BASE = "https://api.apollo.io/v1";
const HEADERS = {
  "Content-Type": "application/json",
  "Cache-Control": "no-cache",
  "x-api-key": config.APOLLO_API_KEY,
};

/**
 * Apollo /organizations/enrich — one of the few truly free endpoints.
 * Returns company metadata for a given domain.
 */
async function enrichDomain(domain) {
  const res = await axios.get(`${APOLLO_BASE}/organizations/enrich`, {
    params: { api_key: config.APOLLO_API_KEY, domain },
    headers: HEADERS,
  });
  return res.data?.organization || res.data || {};
}

/**
 * Given a seed org's industry/keywords/tags, return a list of
 * well-known company domains in the same space.
 *
 * This covers the most common industries without needing paid API calls.
 * Prospeo will then be used to find contacts at these companies.
 */
function getIndustryPeers(org) {
  const industry = (org.industry || "").toLowerCase();
  const name     = (org.name    || "").toLowerCase();
  const keywords = (org.keywords || []).join(" ").toLowerCase();
  const combined = `${industry} ${name} ${keywords}`;

  const map = {
    fintech: [
      "braintree.com","adyen.com","square.com","razorpay.com","payoneer.com",
      "wise.com","revolut.com","klarna.com","affirm.com","marqeta.com",
      "plaid.com","chime.com","robinhood.com","coinbase.com","brex.com",
    ],
    saas: [
      "hubspot.com","intercom.com","zendesk.com","freshworks.com","pipedrive.com",
      "monday.com","notion.so","airtable.com","clickup.com","asana.com",
      "salesloft.com","outreach.io","apollo.io","gong.io","drift.com",
    ],
    "e-commerce": [
      "shopify.com","bigcommerce.com","woocommerce.com","magento.com","volusion.com",
      "wix.com","squarespace.com","weebly.com","ecwid.com","3dcart.com",
    ],
    hr: [
      "workday.com","bamboohr.com","rippling.com","gusto.com","lattice.com",
      "greenhouse.io","lever.co","workable.com","icims.com","jobvite.com",
    ],
    marketing: [
      "mailchimp.com","klaviyo.com","marketo.com","pardot.com","activecampaign.com",
      "constantcontact.com","sendinblue.com","omnisend.com","drip.com","convertkit.com",
    ],
    analytics: [
      "mixpanel.com","amplitude.com","segment.com","heap.io","fullstory.com",
      "hotjar.com","contentsquare.com","pendo.io","glassbox.com","quantum-metric.com",
    ],
    cybersecurity: [
      "crowdstrike.com","sentinelone.com","paloaltonetworks.com","okta.com","cyberark.com",
      "rapid7.com","qualys.com","tenable.com","darktrace.com","secureworks.com",
    ],
    cloud: [
      "digitalocean.com","linode.com","vultr.com","heroku.com","render.com",
      "netlify.com","vercel.com","cloudflare.com","fastly.com","supabase.com",
    ],
    devtools: [
      "github.com","gitlab.com","bitbucket.org","jira.atlassian.com","linear.app",
      "sentry.io","datadog.com","newrelic.com","pagerduty.com","opsgenie.com",
    ],
    healthcare: [
      "athenahealth.com","drchrono.com","kareo.com","practicefusion.com","epic.com",
      "cerner.com","meditech.com","allscripts.com","nextgen.com","eclinicalworks.com",
    ],
    education: [
      "coursera.org","udemy.com","udacity.com","pluralsight.com","skillshare.com",
      "duolingo.com","chegg.com","quizlet.com","kahoot.com","canvas.instructure.com",
    ],
    logistics: [
      "flexport.com","shipbob.com","easypost.com","shipstation.com","stamps.com",
      "freightos.com","convoy.com","transfix.com","loadsmart.com","project44.com",
    ],
  };

  // Match industry keywords
  for (const [key, domains] of Object.entries(map)) {
    if (combined.includes(key)) return domains;
  }

  // Fallback: information technology → SaaS peers
  if (combined.includes("information technology") || combined.includes("software")) {
    return map["saas"];
  }

  // Default fallback — broad tech companies
  return map["saas"];
}

async function findLookalikes(seedDomain) {
  if (!config.APOLLO_API_KEY) {
    throw new Error("APOLLO_API_KEY is not set. Get it at: https://app.apollo.io → Settings → API");
  }

  log(`   🔍  Enriching seed domain ${seedDomain} via Apollo...`);

  let seedOrg = {};
  try {
    seedOrg = await enrichDomain(seedDomain);
    log(`   ℹ️   Seed: ${seedOrg.name || seedDomain} | Industry: ${seedOrg.industry || "unknown"} | Employees: ${seedOrg.estimated_num_employees || "unknown"}`);
  } catch (err) {
    // enrich failed — still continue with fallback
    log(`   ⚠️   Apollo enrich failed (${err.message}), using industry fallback...`);
  }

  log(`   🔍  Building lookalike list from industry peers...`);
  const peers = getIndustryPeers(seedOrg);

  // Filter out the seed domain itself
  const domains = peers
    .filter((d) => d !== seedDomain.toLowerCase())
    .slice(0, config.APOLLO_MAX_RESULTS || 10);

  return domains;
}

module.exports = { findLookalikes };
