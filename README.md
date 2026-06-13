
# Automated Cold-Outreach Pipeline

One input. Three stages. Fully automated outreach — zero manual steps after the domain.

```
node pipeline.js stripe.com
```

---

## How It Works

```
You type ONE domain
        ↓
┌─────────────────────────────────────────────────────┐
│  STAGE 1 — Apollo.io                                │
│  Enriches the seed domain to get industry & size.   │
│  Maps that industry to 10 lookalike company domains.│
│  Output: braintree.com, adyen.com, razorpay.com ... │
└───────────────────────┬─────────────────────────────┘
                        ↓
┌─────────────────────────────────────────────────────┐
│  STAGE 2 — Prospeo (2 calls per company)            │
│  → search-person: finds C-Suite, Vice Presidents,   │
│    Heads, Directors, Founders at each company.      │
│  → enrich-person: resolves each person to a         │
│    verified work email address.                     │
│  Output: 17 contacts with names + emails            │
└───────────────────────┬─────────────────────────────┘
                        ↓
          ⚠️  SAFETY CHECKPOINT
          Lists every contact who will be emailed.
          Asks: "Send? [y/N]" — pipeline waits.
                        ↓ (you press y)
┌─────────────────────────────────────────────────────┐
│  STAGE 3 — Brevo                                    │
│  Sends a personalized outreach email to each        │
│  contact from aishwaryakamkar45@gmail.com.          │
│  Output: 17 sent, 0 failed                          │
└─────────────────────────────────────────────────────┘
```

---

## Setup

```bash
# 1. Install dependencies
npm install

# 2. Run — all API keys are pre-configured in .env
node pipeline.js stripe.com
```

---

## File Structure

```
outreach-pipeline/
├── pipeline.js              ← Entry point — run this
├── src/
│   ├── config.js            ← API keys loaded from .env
│   ├── logger.js            ← Console output helpers
│   ├── stage1_apollo.js     ← Enriches seed domain, finds lookalike companies
│   ├── stage2_prospeo.js    ← Finds decision-makers + resolves verified emails
│   └── stage4_brevo.js      ← Sends personalized outreach emails
├── .env                     ← API keys (pre-filled)
├── .env.example             ← Template for reference
└── package.json
```

---

## API Keys Used

| Tool | Purpose | Plan |
|------|---------|------|
| Apollo.io | Enrich seed domain → get industry | Free |
| Prospeo | Find decision-makers + verified emails | Free |
| Brevo | Send outreach emails | Free (300/day) |

---

## Notes

- **Apollo free plan**: search endpoints are blocked, so Stage 1 uses `/organizations/enrich` to detect the seed company's industry, then maps it to known peers in that space.
- **Prospeo**: uses the new `search-person` + `enrich-person` API (old `/domain-search` is deprecated). Each search costs 1 credit; each enrich costs 1 credit.
- **Rate limits**: 2s delay between domains, 1.5s between enrich calls — prevents 429 errors.
- **Safety checkpoint**: always shown before Stage 3. No emails fire without explicit `y` confirmation.