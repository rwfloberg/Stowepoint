# Stowpoint: market model and pre-$99 validation plan

*Prepared 2026-12-01 by Claude Fable 5.2. **S** = sourced, **E** = estimate. Revenue figures are a model, not a forecast. Re-run the numbers once real scan token counts are measured.*

## Verdict

**Real but small.** The base case is about 350 paying subscribers and about $12k ARR in year 3. That is in line with what the closest comparables appear to earn.

On Opus 5.5 at about 5¢ per scan, free-tier scans eat most of the margin. The scan caps matter more than the price.

The $99 Apple fee is trivial. The experiments below test whether the build time is worth it.

## 1. Bottom-up model (US)

| Step | Number | Basis |
|---|---|---|
| RV-owning households | 8.1M | S — RVIA/Go RVing 2025 |
| Boats in use (registered) | 15.2M (about 11.7M) | S — NMMA |
| Share of boats with a galley, fridge or cabin | about 10% → 1.2M households | E |
| Second homes / true vacation homes | 6.2M / 60% → 3.7M | S (NAHB) / E |
| Sum, minus 20% overlap | **TAM ≈ 10.4M households** | E |
| On iPhone (about 60%) | 6.2M | S — StatCounter |
| Would consider an inventory app (10%) | **SAM ≈ 620k** | E (weakest assumption) |
| 3-year cumulative downloads | **SOM 5k / 20k / 60k** | E (conservative / base / optimistic) |

**Funnel benchmarks** (RevenueCat 2026):

- Freemium apps convert a median 2.1% of downloads to paid by day 35.
- About 28% of annual subscribers renew after year 1.
- AI apps churn 36% faster than other apps.

**Canada, the UK and Australia** probably add 20–30% (E). The data there is thin.

## 2. Revenue scenarios

**Assumptions:**

- Download-to-paid conversion: 1.5% / 2.5% / 4%.
- Annual renewal: 30% / 40% / 50%.
- Apple's commission: 15% (Small Business Program).
- Paid users scan 15 times a month.
- Free users use 6 of their 10 free scans.
- Fixed costs: about $550 a year.

| | Conservative | Base | Optimistic |
|---|---|---|---|
| Downloads, years 1 / 2 / 3 | 1,000 / 1,500 / 2,500 | 3,000 / 6,000 / 11,000 | 8,000 / 20,000 / 32,000 |
| Paying subscribers at the end of year 3 | 46 | 347 | 1,760 |
| Year-3 ARR at $34.99 | $1,600 | $12,100 | $61,600 |
| Year-3 profit, **Opus** (about 5¢/scan) | −$350 | $3,300 | $26,400 |
| Year-3 profit, **cheap model** (about 0.5¢/scan) | $700 | $9,100 | $49,200 |

**Free scans dominate Opus economics.** About 40 people download for every one who pays. On Opus, their free scans cost about $12 per paying customer; on a cheap model, about $1.20.

## 3. Comparables (heuristic: 1 rating ≈ 50–150 downloads; unsourced)

| App | iOS ratings | Implied ARR |
|---|---|---|
| SnapFind | 499 | about $25k–80k |
| Under My Roof | 545 | about $17k–50k |
| MyBoatWorks (boat only) | 6 | under $5k in total |
| RV LIFE ($65/yr navigation) | 45,383 | RV owners do pay for must-have apps |

**Takeaway:** boat-only inventory apps get almost no traction. **RVs (8.1M households) and cabins have to carry the product.**

## 4. Validation experiments (total under $70)

| # | Test | Cost | Go / no-go |
|---|---|---|---|
| 1 | **Hands-on SnapFind test** on the real boat fridge, a locker and a toolbox; run the same photos through Claude | $0 | **Stop or rethink** if SnapFind gets 80%+ of items right *and* the in-store check feels fine. **Go** if it's under 60%, or it has no usable quantity or shopping flow |
| 2 | **Expo Go demos** with 5–10 boat and RV owners, on their own storage; ask for a $10 "founding member" pledge | $0 | Go at 4 of 10 asking to keep using it and 2 pledging. Under 2 of 10 is a no-go |
| 3 | **Landing page**: waitlist plus a fake-door "$34.99/yr founding plan" button | $0–20 | Go at a 15%+ email rate and 5%+ clicking the price, from targeted traffic |
| 4 | **Community posts** ("how do you track what's aboard?") in r/sailing, r/boating, r/GoRVing, r/RVLiving, iRV2 and Cruisers Forum. Read each sidebar and ask the moderators first | $0 | Go at 20+ pain-describing replies and 30+ signups |
| 5 | **$50 ad test**: Meta at about $0.60–1.40 per click, Reddit at about $1.25 per click | $50 | Go at $5 or less per signup. Weak evidence at this budget, so use only if tests 3 and 4 bring too little traffic |
| 6 | Standalone survey | — | Skip it. Put 3 questions on the waitlist confirmation page instead |

**What justifies the $99 and the rest of the build:** test 1 shows a real gap, **plus** any two of:

- 100+ waitlist signups at 15%+ conversion from targeted traffic;
- 5%+ of visitors clicking the price;
- 4 of 10 demo users asking to keep the app.

## 5. Pricing

| | If Opus 5.5 stays | If a ~0.5¢ model passes the accuracy test |
|---|---|---|
| Annual / monthly price | **$39.99 / $5.99** | $34.99 / $4.99 |
| Free tier | **5 scans, lifetime** | 10 scans, lifetime |
| Pro allowance | **300 scans a year, at most 100 in any month** | 150 a month |
| Scan pack | 50 scans for $4.99 | Same |

The backend defaults to **5 free scans** to match the Opus choice; change it with `FREE_SCAN_LIMIT`.

## Not verified

- The galley share, vacation-home share, overlap and "would consider" rates are unsourced estimates.
- The fleet mix comes from secondary compilations, not USCG tables.
- The ratings-to-downloads heuristic has no source.
- Subreddit rules, the Small Business Program rate and Supabase pricing were not checked.
