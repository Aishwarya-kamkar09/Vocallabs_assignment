/**
 * logger.js — Simple structured console logging for the pipeline.
 */

function log(msg) {
  console.log(msg);
}

function logStage(num, title) {
  console.log(`\n── STAGE ${num}: ${title} ${"─".repeat(Math.max(0, 48 - title.length))}`);
}

function logError(stage, err) {
  console.error(`\n❌  Error in ${stage}:`);
  console.error(`   ${err.message || err}`);
  if (err.response?.data) {
    console.error("   API response:", JSON.stringify(err.response.data, null, 2));
  }
}

function logSummary(seedDomain, domains, prospects, contacts) {
  console.log(`
  Seed domain      : ${seedDomain}
  Lookalike co's   : ${domains.length}
  Decision-makers  : ${prospects.length}
  Verified emails  : ${contacts.length}

  Contacts to be emailed:
  ${"─".repeat(60)}`);

  contacts.forEach((c, i) => {
    console.log(
      `  ${String(i + 1).padStart(2)}. ${(c.firstName + " " + c.lastName).padEnd(24)} ${c.email.padEnd(36)} ${c.company}`
    );
  });

  console.log(`  ${"─".repeat(60)}`);
}

module.exports = { log, logStage, logError, logSummary };
