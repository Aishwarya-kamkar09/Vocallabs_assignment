#!/usr/bin/env node

/**
 * Automated Cold-Outreach Pipeline
 * Stages: Apollo.io → Prospeo → Brevo
 * (Eazyreach removed — Prospeo returns emails directly)
 *
 * Usage:
 *   node pipeline.js <seed_domain>
 *   node pipeline.js stripe.com
 */

require("dotenv").config();
const readline = require("readline");

const { findLookalikes }     = require("./src/stage1_apollo");
const { findDecisionMakers } = require("./src/stage2_prospeo");
const { sendOutreach }       = require("./src/stage4_brevo");
const { log, logStage, logSummary, logError } = require("./src/logger");

async function promptConfirm(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(question, (ans) => { rl.close(); resolve(ans.trim().toLowerCase() === "y"); });
  });
}

async function run() {
  const seedDomain = process.argv[2];

  if (!seedDomain) {
    console.error("\n❌  Usage: node pipeline.js <seed_domain>\n   Example: node pipeline.js stripe.com\n");
    process.exit(1);
  }

  console.log(`
╔══════════════════════════════════════════════════════╗
║      AUTOMATED COLD-OUTREACH PIPELINE                ║
║      Apollo.io  →  Prospeo  →  Brevo                 ║
╚══════════════════════════════════════════════════════╝
`);

  log(`🌱  Seed domain: ${seedDomain}`);
  const startTime = Date.now();

  // ── STAGE 1: Apollo.io — Find lookalike companies ───────────────────────
  logStage(1, "Apollo.io — Finding lookalike companies");
  let lookalikeDomains;
  try {
    lookalikeDomains = await findLookalikes(seedDomain);
    log(`✅  Found ${lookalikeDomains.length} lookalike company domains`);
    lookalikeDomains.forEach((d) => log(`   · ${d}`));
  } catch (err) {
    logError("Stage 1 (Apollo.io)", err);
    process.exit(1);
  }

  if (!lookalikeDomains.length) { log("⚠️  No lookalike companies found. Exiting."); process.exit(0); }

  // ── STAGE 2: Prospeo — Find decision-makers + emails ────────────────────
  logStage(2, "Prospeo — Finding decision-makers + verified emails");
  let contacts;
  try {
    contacts = await findDecisionMakers(lookalikeDomains);
    log(`✅  Found ${contacts.length} contacts with verified emails`);
  } catch (err) {
    logError("Stage 2 (Prospeo)", err);
    process.exit(1);
  }

  if (!contacts.length) { log("⚠️  No contacts with emails found. Exiting."); process.exit(0); }

  // ── SAFETY CHECKPOINT ────────────────────────────────────────────────────
  console.log(`
┌──────────────────────────────────────────────────────┐
│  ⚠️   SAFETY CHECKPOINT — Review before sending       │
└──────────────────────────────────────────────────────┘`);
  logSummary(seedDomain, lookalikeDomains, contacts, contacts);

  const confirmed = await promptConfirm("\n🚀  Send outreach emails to all contacts above? [y/N]: ");
  if (!confirmed) { log("\n🛑  Cancelled. No emails sent."); process.exit(0); }

  // ── STAGE 3: Brevo — Send personalized outreach ──────────────────────────
  logStage(3, "Brevo — Sending personalized outreach emails");
  let results;
  try {
    results = await sendOutreach(contacts, seedDomain);
    const sent   = results.filter((r) => r.success).length;
    const failed = results.filter((r) => !r.success).length;
    log(`✅  ${sent} sent, ${failed} failed`);
    results.filter((r) => !r.success).forEach((r) => log(`   ❌ ${r.email}: ${r.error}`));
  } catch (err) {
    logError("Stage 3 (Brevo)", err);
    process.exit(1);
  }

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(`
╔══════════════════════════════════════════════════════╗
║  ✅  PIPELINE COMPLETE in ${elapsed}s
║  Companies found : ${lookalikeDomains.length}
║  Contacts found  : ${contacts.length}
║  Emails sent     : ${results.filter((r) => r.success).length}
╚══════════════════════════════════════════════════════╝
`);
}

run().catch((err) => { logError("Pipeline", err); process.exit(1); });
