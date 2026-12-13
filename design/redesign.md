# Macro Lens research brief

Primary task: identify the most unusual relative move, read the evidence, then scan the broader market.

Visual order:
1. Four lead selectors cover distinct themes across 22 relative comparisons, sorted by absolute pre-window-adjusted sigma. One navy panel expands the selected comparison; the largest deviation is selected initially. Directional headline, unsigned leader-minus-laggard spread in pp, both returns and one two-series chart.
2. Quiet summary line, followed by cross-asset context and the full unusual-mover list.
3. The next two comparisons outside the four leads and the largest individual move, followed by sector breadth.
4. Markets, relative, rates and the full instrument universe remain separate views, reached from a left sidebar that can be hidden (button or `[` key; remembered per browser; a drawer on narrow screens).

Market read (top of the brief): six plain-language regime gauges, each one ETF return spread: risk appetite (SPHB vs USMV), cyclicals vs defensives (XLY vs XLP), credit (HYG vs LQD), safe havens (GLD vs IVV), breadth (RSP vs IVV) and style (IWF vs IWD). A spread within ±0.3/0.6/1.5 pp (WTD/MTD/YTD) reads as neutral. The first four set the overall tone: risk-on or risk-off needs a two-gauge majority, otherwise mixed. Every index relationship also carries a direction-specific "What it signals" line: conventional practitioner shorthand, not a causal claim.

Palette: warm canvas #f5f4f0, ink #172b3d, navy #152d3c, gold #edcb80.
Newsreader gives the lead headline a distinct research-publication voice. IBM Plex Sans handles the interface; IBM Plex Mono handles numbers. Secondary panels have light borders and small corner radii.

The lead is a factual relative-return observation. It does not imply flows, causality or statistical significance. If the top score is below 2, label it as the largest relative deviation.

Refresh stages all acceptable histories before replacing the active snapshot. A cancelled check discards staged histories. Feedback distinguishes newer closes, same-date revisions, unchanged checks, cached responses and failed sources. Observation dates remain separate from source-check time. All visible copy is English.

References: Anthropic frontend-design and Vercel Web Interface Guidelines.

Strategies: kept as a reference page under a "Reference" group in the sidebar (2026-12-13). It shows 20 ETFs across six families with WTD/MTD/YTD returns, index/active labels, issuer sources and SG CTA/SG Trend/HFRI references. Option-income, managed-futures and similar ETFs mix fees, leverage and option overlays, so they are excluded from the Market read, lead signals, featured charts and Relative pairs. The 13 strategy-vs-benchmark comparison charts appear only on this page (all comparisons for the selected family, sorted by unusualness, each with its caveat note).
