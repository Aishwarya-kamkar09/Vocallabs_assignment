/**
 * stage4_brevo.js — Send personalized outreach emails via Brevo (formerly Sendinblue).
 *
 * Brevo API docs: https://developers.brevo.com/reference/sendtransacemail
 * Auth: api-key header.
 *
 * Input : array of verified contact objects
 * Output: array of send results { email, success, messageId?, error? }
 */

const axios = require("axios");
const config = require("./config");
const { log } = require("./logger");

const BREVO_BASE = "https://api.brevo.com/v3";

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

/**
 * Composes a personalized outreach email for a contact.
 * Edit this function to customize your pitch.
 */
function composeEmail(contact, seedDomain) {
  const firstName = contact.firstName || "there";
  const company = contact.company || contact.domain;

  const subject = `Quick question about ${company}'s growth`;

  const htmlContent = `
<div style="font-family: Arial, sans-serif; max-width: 600px; color: #222;">
  <p>Hi ${firstName},</p>

  <p>
    I came across ${company} while researching high-growth companies in your space —
    and I was genuinely impressed by what you're building.
  </p>

  <p>
    I work with teams similar to yours (we partner with companies like 
    <strong>${seedDomain.replace(/\..+$/, "")}</strong>) to help them 
    streamline their outreach and pipeline generation — cutting the manual work 
    out of prospecting entirely.
  </p>

  <p>
    Would you be open to a 15-minute call this week to explore if there's a fit? 
    No pitch deck, just a conversation.
  </p>

  <p>
    Either way, keep up the great work — ${company} is on an exciting trajectory.
  </p>

  <p>
    Best,<br/>
    <strong>${config.BREVO_SENDER_NAME}</strong><br/>
    <a href="mailto:${config.BREVO_SENDER_EMAIL}">${config.BREVO_SENDER_EMAIL}</a>
  </p>
</div>
  `.trim();

  const textContent = `
Hi ${firstName},

I came across ${company} while researching high-growth companies in your space — and I was genuinely impressed by what you're building.

I work with teams similar to yours (we partner with companies like ${seedDomain.replace(/\..+$/, "")}) to help them streamline their outreach and pipeline generation — cutting the manual work out of prospecting entirely.

Would you be open to a 15-minute call this week to explore if there's a fit? No pitch deck, just a conversation.

Either way, keep up the great work — ${company} is on an exciting trajectory.

Best,
${config.BREVO_SENDER_NAME}
${config.BREVO_SENDER_EMAIL}
  `.trim();

  return { subject, htmlContent, textContent };
}

/**
 * Sends one transactional email via Brevo API.
 */
async function sendOne(contact, seedDomain) {
  const { subject, htmlContent, textContent } = composeEmail(contact, seedDomain);

  const payload = {
    sender: {
      name: config.BREVO_SENDER_NAME,
      email: config.BREVO_SENDER_EMAIL,
    },
    to: [
      {
        email: contact.email,
        name: `${contact.firstName} ${contact.lastName}`.trim(),
      },
    ],
    subject,
    htmlContent,
    textContent,
    // Tag emails for tracking in Brevo dashboard
    tags: ["outreach-pipeline", "automated"],
  };

  const res = await axios.post(`${BREVO_BASE}/smtp/email`, payload, {
    headers: {
      "api-key": config.BREVO_API_KEY,
      "Content-Type": "application/json",
    },
    timeout: 15000,
  });

  return res.data?.messageId || "sent";
}

/**
 * Sends outreach emails to all contacts.
 * Returns array of { email, success, messageId?, error? }.
 */
async function sendOutreach(contacts, seedDomain) {
  if (!config.BREVO_API_KEY) {
    throw new Error(
      "BREVO_API_KEY is not set. Add it to your .env file.\n" +
        "Get your key at: https://app.brevo.com → Settings → API Keys"
    );
  }
  if (!config.BREVO_SENDER_EMAIL) {
    throw new Error(
      "BREVO_SENDER_EMAIL is not set. Add your verified sender email to .env."
    );
  }

  const results = [];

  for (let i = 0; i < contacts.length; i++) {
    const contact = contacts[i];
    if (config.VERBOSE) {
      log(
        `   [${i + 1}/${contacts.length}] Sending to ${contact.email} (${contact.firstName} ${contact.lastName})`
      );
    }

    try {
      const messageId = await sendOne(contact, seedDomain);
      results.push({ email: contact.email, success: true, messageId });
      if (config.VERBOSE) log(`      ✅  Sent — messageId: ${messageId}`);
    } catch (err) {
      const errMsg =
        err.response?.data?.message || err.message || "Unknown error";
      log(`      ❌  Failed to send to ${contact.email}: ${errMsg}`);
      results.push({ email: contact.email, success: false, error: errMsg });
    }

    // Respect Brevo rate limits (300 emails/min on free tier)
    if (i < contacts.length - 1) {
      await sleep(config.RATE_LIMIT_DELAY);
    }
  }

  return results;
}

module.exports = { sendOutreach };
