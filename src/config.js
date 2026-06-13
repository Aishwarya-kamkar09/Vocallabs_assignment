require("dotenv").config();

module.exports = {
  // ── Apollo.io ─────────────────────────────────────────────────────────────
  APOLLO_API_KEY: process.env.APOLLO_API_KEY || "",
  APOLLO_MAX_RESULTS: parseInt(process.env.APOLLO_MAX_RESULTS || "10"),

  // ── Prospeo ──────────────────────────────────────────────────────────────
  PROSPEO_API_KEY: process.env.PROSPEO_API_KEY || "",
  PROSPEO_JOB_LEVELS: ["C_LEVEL", "VP"],
  PROSPEO_MAX_PER_DOMAIN: parseInt(process.env.PROSPEO_MAX_PER_DOMAIN || "3"),

  // ── Eazyreach ────────────────────────────────────────────────────────────
  EAZYREACH_API_KEY: process.env.EAZYREACH_API_KEY || "",

  // ── Brevo ────────────────────────────────────────────────────────────────
  BREVO_API_KEY: process.env.BREVO_API_KEY || "",
  BREVO_SENDER_NAME: process.env.BREVO_SENDER_NAME || "Aishwarya",
  BREVO_SENDER_EMAIL: process.env.BREVO_SENDER_EMAIL || "aishwaryakamkar45@gmail.com",

  // ── Pipeline behaviour ───────────────────────────────────────────────────
  RATE_LIMIT_DELAY: parseInt(process.env.RATE_LIMIT_DELAY || "1200"),
  VERBOSE: process.env.VERBOSE !== "false",
};
