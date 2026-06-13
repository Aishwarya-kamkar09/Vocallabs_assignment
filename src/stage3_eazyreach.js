/**
 * stage3_eazyreach.js — Resolve LinkedIn URLs → verified work emails via Eazyreach.
 *
 * Eazyreach API: https://eazyreach.app
 * Auth: API key in Authorization header (Bearer token).
 *
 * Input : array of prospect objects (with linkedinUrl)
 * Output: array of contact objects with verified email added
 */

const axios = require("axios");
const config = require("./config");
const { log } = require("./logger");

const EAZYREACH_BASE = "https://api.eazyreach.app";

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function resolveOneEmail(prospect) {
  if (!prospect.linkedinUrl) return null;

  try {
    const res = await axios.post(
      `${EAZYREACH_BASE}/v1/email/find`,
      { linkedin_url: prospect.linkedinUrl },
      {
        headers: {
          Authorization: `Bearer ${config.EAZYREACH_API_KEY}`,
          "Content-Type": "application/json",
        },
        timeout: 20000,
      }
    );

    const email =
      res.data?.email ||
      res.data?.data?.email ||
      res.data?.work_email ||
      null;

    const status =
      res.data?.status || res.data?.verification_status || "unknown";

    if (!email) return null;

    const validStatuses = ["valid", "verified", "deliverable", "unknown"];
    if (!validStatuses.includes(String(status).toLowerCase())) {
      if (config.VERBOSE) log(`   ⚠️  Skipping ${email} — status: ${status}`);
      return null;
    }

    return { ...prospect, email, emailStatus: status };
  } catch (err) {
    if (err.response?.status === 402) {
      throw new Error("Eazyreach: out of credits. Contact Vocallabs (+91 99400 91513) to top up.");
    }
    if (err.response?.status === 429) {
      throw new Error("Eazyreach rate limit hit. Increase RATE_LIMIT_DELAY in .env");
    }
    if (config.VERBOSE) {
      log(`   ⚠️  Could not resolve ${prospect.firstName} ${prospect.lastName}: ${err.message}`);
    }
    return null;
  }
}

async function resolveEmails(prospects) {
  if (!config.EAZYREACH_API_KEY) {
    throw new Error(
      "EAZYREACH_API_KEY is not set.\n" +
      "1. Create account at eazyreach.app\n" +
      "2. Message Vocallabs on WhatsApp (+91 99400 91513) with your account details to get credits topped up\n" +
      "3. Find your API key in the Eazyreach dashboard and add to .env"
    );
  }

  const contacts = [];

  for (let i = 0; i < prospects.length; i++) {
    const p = prospects[i];
    if (config.VERBOSE) {
      log(`   [${i + 1}/${prospects.length}] Resolving ${p.firstName} ${p.lastName} @ ${p.domain}`);
    }

    const contact = await resolveOneEmail(p);
    if (contact) {
      contacts.push(contact);
      if (config.VERBOSE) log(`      ✅  ${contact.email}`);
    }

    if (i < prospects.length - 1) await sleep(config.RATE_LIMIT_DELAY);
  }

  return contacts;
}

module.exports = { resolveEmails };
