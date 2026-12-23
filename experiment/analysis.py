"""Statistical analysis, failure-mode taxonomy, and OUP Computer Journal LaTeX table generator.

Pure Python standard-library implementation (no scipy/pandas required) providing:
  - Mean +- SD descriptive summaries across repeated runs per (model, strategy)
  - Paired Wilcoxon signed-rank test (exact enumeration for n <= 18, normal approx for n > 18)
  - Holm-Bonferroni multiple-comparison correction
  - Cliff's delta non-parametric effect size with Romano et al. (2006) magnitude thresholds
  - Friedman test (with tie correction + exact chi2(df=2) p-value) and Kendall's W
  - Failure-mode taxonomy aggregation across all evaluated specs
  - OUP Computer Journal-compatible LaTeX tables (plain tabular + \\toprule/\\midrule/\\bottomrule)
"""

from __future__ import annotations

import csv
import json
import math
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Sequence, Tuple

from .config import EXPERIMENT_DIR, MODEL_BY_SLUG, MODELS, STRATEGIES

BENCHMARKS_DIR = EXPERIMENT_DIR / "benchmarks"

STRATEGY_LABELS: Dict[str, str] = {
    "zero-shot": "Zero-Shot",
    "cot": "CoT",
    "few-shot": "Few-Shot",
}

FAILURE_CATEGORIES: Tuple[str, ...] = (
    "timeout_or_selector_not_found",
    "assertion_failure",
    "runtime_type_or_api_error",
    "compilation_or_bundler_error",
    "version_incompatibility_cy_intercept",
    "other_runtime_error",
)

FAILURE_SHORT_LABELS: Dict[str, str] = {
    "timeout_or_selector_not_found": "Timeout / Selector",
    "assertion_failure": "Assertion",
    "runtime_type_or_api_error": "Runtime / API",
    "compilation_or_bundler_error": "Compilation",
    "version_incompatibility_cy_intercept": "\\texttt{cy.intercept} Bias",
    "other_runtime_error": "Other Runtime",
}


def mean_std(values: Sequence[float]) -> Tuple[float, float]:
    if not values:
        return 0.0, 0.0
    m = sum(values) / len(values)
    if len(values) < 2:
        return m, 0.0
    var = sum((v - m) ** 2 for v in values) / (len(values) - 1)
    return m, math.sqrt(var)


def _rank_average_ties(values: Sequence[float]) -> Tuple[List[float], List[int]]:
    """Assign 1-based average ranks to values and return (ranks, tie_group_sizes)."""
    indexed = sorted(enumerate(values), key=lambda kv: kv[1])
    ranks = [0.0] * len(values)
    tie_sizes: List[int] = []
    i = 0
    while i < len(indexed):
        j = i + 1
        while j < len(indexed) and indexed[j][1] == indexed[i][1]:
            j += 1
        avg_rank = (i + 1 + j) / 2.0
        for k in range(i, j):
            ranks[indexed[k][0]] = avg_rank
        if j - i > 1:
            tie_sizes.append(j - i)
        i = j
    return ranks, tie_sizes


def cliffs_delta(x: Sequence[float], y: Sequence[float]) -> Tuple[float, str]:
    """Compute Cliff's delta effect size (x vs y, positive => x > y) and Romano (2006) label."""
    if not x or not y:
        return 0.0, "negligible"
    gt = 0
    lt = 0
    for a in x:
        for b in y:
            if a > b:
                gt += 1
            elif a < b:
                lt += 1
    delta = (gt - lt) / (len(x) * len(y))
    ad = abs(delta)
    if ad < 0.147:
        mag = "negligible"
    elif ad < 0.330:
        mag = "small"
    elif ad < 0.474:
        mag = "medium"
    else:
        mag = "large"
    return delta, mag


def wilcoxon_signed_rank(x: Sequence[float], y: Sequence[float]) -> Dict[str, Any]:
    """Two-sided paired Wilcoxon signed-rank test on paired samples (x_i - y_i).

    Uses exact distribution enumeration over all 2^n sign assignments when n_nonzero <= 18,
    and a tie- and continuity-corrected normal approximation otherwise.
    """
    if len(x) != len(y):
        raise ValueError(f"Paired samples must have equal length ({len(x)} vs {len(y)})")
    diffs = [a - b for a, b in zip(x, y)]
    nonzero = [d for d in diffs if abs(d) > 1e-12]
    n = len(nonzero)
    if n == 0:
        return {"n_pairs": len(x), "n_nonzero": 0, "statistic": 0.0, "p_value": 1.0, "method": "exact"}

    abs_vals = [abs(d) for d in nonzero]
    ranks, tie_sizes = _rank_average_ties(abs_vals)
    w_plus = sum(r for d, r in zip(nonzero, ranks) if d > 0)
    w_minus = sum(r for d, r in zip(nonzero, ranks) if d < 0)
    w_stat = min(w_plus, w_minus)

    if n <= 18:
        # Exact enumeration of sign-flip distribution over the observed ranks
        # Scale ranks by 2 to keep exact integers even with .5 tie ranks
        int_ranks = [int(round(r * 2)) for r in ranks]
        target = int(round(w_stat * 2))
        total_rank = sum(int_ranks)
        dp: Dict[int, int] = {0: 1}
        for r in int_ranks:
            nxt: Dict[int, int] = defaultdict(int)
            for s, cnt in dp.items():
                nxt[s] += cnt
                nxt[s + r] += cnt
            dp = nxt
        total_outcomes = 1 << n
        # Two-sided p-value: probability of obtaining min(W+, W-) <= w_stat
        extreme = sum(cnt for s, cnt in dp.items() if min(s, total_rank - s) <= target)
        p_val = min(1.0, extreme / total_outcomes)
        method = "exact"
    else:
        mean_w = n * (n + 1) / 4.0
        tie_corr = sum(t * (t * t - 1) for t in tie_sizes) / 48.0
        var_w = (n * (n + 1) * (2 * n + 1) / 24.0) - tie_corr
        if var_w <= 0.0:
            p_val = 1.0
        else:
            z = (abs(w_plus - mean_w) - 0.5) / math.sqrt(var_w)
            p_val = min(1.0, math.erfc(max(z, 0.0) / math.sqrt(2.0)))
        method = "normal_approx"

    return {
        "n_pairs": len(x),
        "n_nonzero": n,
        "statistic": round(w_stat, 4),
        "p_value": round(p_val, 6),
        "method": method,
    }


def holm_bonferroni(p_values: Sequence[float]) -> List[float]:
    """Adjust a family of p-values using the Holm-Bonferroni step-down procedure."""
    m = len(p_values)
    if m == 0:
        return []
    order = sorted(range(m), key=lambda idx: p_values[idx])
    adjusted = [0.0] * m
    running_max = 0.0
    for rank_idx, orig_idx in enumerate(order):
        mult = m - rank_idx
        val = min(1.0, p_values[orig_idx] * mult)
        running_max = max(running_max, val)
        adjusted[orig_idx] = round(running_max, 6)
    return adjusted


def friedman_test(blocks: Sequence[Sequence[float]]) -> Dict[str, Any]:
    """Friedman rank test across k >= 2 related treatments (exact p-value for k=3 via chi2 df=2)."""
    n_blocks = len(blocks)
    if n_blocks == 0:
        return {"n_blocks": 0, "k": 0, "chi2": 0.0, "p_value": 1.0, "kendalls_w": 0.0}
    k = len(blocks[0])
    if k < 2:
        raise ValueError("Friedman test requires at least k=2 treatments per block")

    col_rank_sums = [0.0] * k
    tie_term = 0.0
    for row in blocks:
        if len(row) != k:
            raise ValueError("All blocks in Friedman test must have the same length k")
        ranks, tie_sizes = _rank_average_ties(row)
        for j, r in enumerate(ranks):
            col_rank_sums[j] += r
        tie_term += sum(t * (t * t - 1) for t in tie_sizes)

    mean_sum = n_blocks * (k + 1) / 2.0
    ss_between = sum((rs - mean_sum) ** 2 for rs in col_rank_sums)
    denom = (n_blocks * k * (k + 1) / 12.0) - (tie_term / (12.0 * (k - 1)))
    if denom <= 0.0:
        return {"n_blocks": n_blocks, "k": k, "chi2": 0.0, "p_value": 1.0, "kendalls_w": 0.0}

    chi2 = ss_between / denom
    kendalls_w = min(1.0, chi2 / (n_blocks * (k - 1)))
    df = k - 1
    if df == 2:
        # Exact chi-square survival function for df=2: exp(-x/2)
        p_val = math.exp(-chi2 / 2.0)
    elif df == 1:
        p_val = math.erfc(math.sqrt(max(chi2, 0.0) / 2.0))
    else:
        # Wilson-Hilferty normal approximation for df >= 3
        z = ((chi2 / df) ** (1.0 / 3.0) - (1.0 - 2.0 / (9.0 * df))) / math.sqrt(2.0 / (9.0 * df))
        p_val = 0.5 * math.erfc(z / math.sqrt(2.0))
    return {
        "n_blocks": n_blocks,
        "k": k,
        "chi2": round(chi2, 4),
        "p_value": round(min(1.0, max(0.0, p_val)), 6),
        "kendalls_w": round(kendalls_w, 4),
    }


def load_docker_evaluations(results_dir: Path) -> List[Dict[str, Any]]:
    """Discover and parse all eval_docker.json files under results_dir."""
    records: List[Dict[str, Any]] = []
    for ef in sorted(results_dir.glob("*/*/run_*/eval_docker.json")):
        rel = ef.relative_to(results_dir).parts
        if len(rel) != 4:
            continue
        strategy, model, run_label, _ = rel
        data = json.loads(ef.read_text(encoding="utf-8"))
        specs = data.get("specs", [])
        cov = data.get("suiteCoverage") or {}

        l1 = sum(1 for s in specs if s["level1_syntactic"]["passed"])
        l2 = sum(1 for s in specs if s["level1_syntactic"]["passed"] and s["level2_compilation"]["passed"])
        t_decl = sum(s["level3_execution"].get("testsDeclared", s["level3_execution"]["testsTotal"]) for s in specs)
        t_att = sum(s["level3_execution"]["testsTotal"] for s in specs)
        t_pass = sum(s["level3_execution"]["testsPassed"] for s in specs)
        v_mis = sum(s["level3_execution"]["versionMismatchFailures"] for s in specs)
        gen_f = sum(s["level3_execution"]["genuineFailures"] for s in specs)
        l4_ok = sum(s["level4_logical"]["testsLogicallyValidHeuristic"] for s in specs)
        denom = t_decl if t_decl > 0 else t_att

        failures: Counter[str] = Counter()
        spec_rows: List[Dict[str, Any]] = []
        for s in specs:
            l3 = s["level3_execution"]
            for cat, cnt in (l3.get("failureBreakdown") or {}).items():
                failures[cat] += int(cnt)
            s_decl = l3.get("testsDeclared", l3["testsTotal"])
            s_denom = s_decl if s_decl > 0 else l3["testsTotal"]
            s_cov = s.get("specCoverage") or {}
            spec_rows.append(
                {
                    "spec_file": s["specFile"],
                    "l1": int(s["level1_syntactic"]["passed"]),
                    "l2": int(s["level1_syntactic"]["passed"] and s["level2_compilation"]["passed"]),
                    "tests_declared": s_decl,
                    "tests_passed": l3["testsPassed"],
                    "exec_rate_pct": (100.0 * l3["testsPassed"] / s_denom) if s_denom else 0.0,
                    "cov_branches_pct": float((s_cov.get("branches") or {}).get("pct", 0.0)),
                    "cov_lines_pct": float((s_cov.get("lines") or {}).get("pct", 0.0)),
                }
            )

        records.append(
            {
                "strategy": strategy,
                "model": model,
                "run": run_label,
                "specs_count": len(specs),
                "l1_specs": l1,
                "l2_specs": l2,
                "tests_declared": t_decl,
                "tests_attempted": t_att,
                "tests_passed": t_pass,
                "exec_rate_pct": (100.0 * t_pass / denom) if denom else 0.0,
                "version_mismatch_failures": v_mis,
                "genuine_failures": gen_f,
                "l4_logical_valid_tests": l4_ok,
                "cov_statements_pct": float((cov.get("statements") or {}).get("pct", 0.0)),
                "cov_branches_pct": float((cov.get("branches") or {}).get("pct", 0.0)),
                "cov_functions_pct": float((cov.get("functions") or {}).get("pct", 0.0)),
                "cov_lines_pct": float((cov.get("lines") or {}).get("pct", 0.0)),
                "failures": dict(failures),
                "specs": spec_rows,
            }
        )
    return records


def _load_benchmark(path: Path) -> Optional[Dict[str, Any]]:
    if not path.exists():
        return None
    data = json.loads(path.read_text(encoding="utf-8"))
    specs = data.get("specs", [])
    cov = data.get("suiteCoverage") or {}
    t_tot = sum(s["level3_execution"]["testsTotal"] for s in specs)
    t_pass = sum(s["level3_execution"]["testsPassed"] for s in specs)
    l4 = sum(s["level4_logical"]["testsLogicallyValidHeuristic"] for s in specs)
    return {
        "specs_count": len(specs),
        "tests_total": t_tot,
        "tests_passed": t_pass,
        "exec_rate_pct": round(100.0 * t_pass / t_tot, 2) if t_tot else 0.0,
        "l4_logical_valid_tests": l4,
        "cov_statements_pct": float((cov.get("statements") or {}).get("pct", 0.0)),
        "cov_branches_pct": float((cov.get("branches") or {}).get("pct", 0.0)),
        "cov_functions_pct": float((cov.get("functions") or {}).get("pct", 0.0)),
        "cov_lines_pct": float((cov.get("lines") or {}).get("pct", 0.0)),
    }


def _model_sort_key(slug: str) -> Tuple[int, str]:
    order = {m.slug: idx for idx, m in enumerate(MODELS)}
    return (order.get(slug, 999), slug)


def _strategy_sort_key(strategy: str) -> Tuple[int, str]:
    order = {s: idx for idx, s in enumerate(STRATEGIES)}
    return (order.get(strategy, 999), strategy)


def summarize_by_model_strategy(records: Sequence[Dict[str, Any]]) -> List[Dict[str, Any]]:
    grouped: Dict[Tuple[str, str], List[Dict[str, Any]]] = defaultdict(list)
    for rec in records:
        grouped[(rec["model"], rec["strategy"])].append(rec)

    rows: List[Dict[str, Any]] = []
    for (model, strategy) in sorted(grouped.keys(), key=lambda k: (_model_sort_key(k[0]), _strategy_sort_key(k[1]))):
        rs = grouped[(model, strategy)]
        display = MODEL_BY_SLUG[model].display_name if model in MODEL_BY_SLUG else model
        row: Dict[str, Any] = {
            "model": model,
            "model_display": display,
            "strategy": strategy,
            "strategy_label": STRATEGY_LABELS.get(strategy, strategy),
            "n_runs": len(rs),
            "specs_per_run": round(mean_std([r["specs_count"] for r in rs])[0], 1),
        }
        metric_keys = (
            "l1_specs",
            "l2_specs",
            "tests_declared",
            "tests_passed",
            "exec_rate_pct",
            "l4_logical_valid_tests",
            "cov_statements_pct",
            "cov_branches_pct",
            "cov_functions_pct",
            "cov_lines_pct",
        )
        for mk in metric_keys:
            m, s = mean_std([float(r[mk]) for r in rs])
            row[f"{mk}_mean"] = round(m, 2)
            row[f"{mk}_std"] = round(s, 2)
        row["version_mismatch_total"] = sum(int(r["version_mismatch_failures"]) for r in rs)
        row["genuine_failures_total"] = sum(int(r["genuine_failures"]) for r in rs)
        rows.append(row)
    return rows


def compute_strategy_comparisons(records: Sequence[Dict[str, Any]]) -> Dict[str, Any]:
    """Compute paired Wilcoxon (Holm-adjusted), Cliff's delta, and Friedman across prompting strategies."""
    # Suite-level paired lookup: (model, run) -> {strategy: record}
    suite_map: Dict[Tuple[str, str], Dict[str, Dict[str, Any]]] = defaultdict(dict)
    for r in records:
        suite_map[(r["model"], r["run"])][r["strategy"]] = r

    # Spec-level paired lookup: (model, run, spec_file) -> {strategy: spec_row}
    spec_map: Dict[Tuple[str, str, str], Dict[str, Dict[str, Any]]] = defaultdict(dict)
    for r in records:
        for sp in r["specs"]:
            spec_map[(r["model"], r["run"], sp["spec_file"])][r["strategy"]] = sp

    pairs = (("zero-shot", "cot"), ("zero-shot", "few-shot"), ("cot", "few-shot"))
    suite_metrics = (
        ("exec_rate_pct", "Executability Rate (%)"),
        ("cov_statements_pct", "Statement Coverage (%)"),
        ("cov_branches_pct", "Branch Coverage (%)"),
        ("cov_functions_pct", "Function Coverage (%)"),
        ("cov_lines_pct", "Line Coverage (%)"),
    )

    pairwise_rows: List[Dict[str, Any]] = []
    friedman_rows: List[Dict[str, Any]] = []

    for metric_key, metric_label in suite_metrics:
        # Friedman on blocks that have all 3 strategies
        complete_blocks = [
            [blk["zero-shot"][metric_key], blk["cot"][metric_key], blk["few-shot"][metric_key]]
            for blk in suite_map.values()
            if all(s in blk for s in STRATEGIES)
        ]
        if len(complete_blocks) >= 2:
            fr = friedman_test(complete_blocks)
            friedman_rows.append({"level": "suite", "metric": metric_key, "metric_label": metric_label, **fr})

        raw_ps: List[float] = []
        temp_rows: List[Dict[str, Any]] = []
        for s_a, s_b in pairs:
            matched = [(blk[s_b][metric_key], blk[s_a][metric_key]) for blk in suite_map.values() if s_a in blk and s_b in blk]
            if not matched:
                continue
            vals_b = [m[0] for m in matched]
            vals_a = [m[1] for m in matched]
            w = wilcoxon_signed_rank(vals_b, vals_a)
            delta, mag = cliffs_delta(vals_b, vals_a)
            diff_m, diff_s = mean_std([b - a for b, a in zip(vals_b, vals_a)])
            raw_ps.append(w["p_value"])
            temp_rows.append(
                {
                    "level": "suite",
                    "metric": metric_key,
                    "metric_label": metric_label,
                    "strategy_a": s_a,
                    "strategy_b": s_b,
                    "comparison": f"{STRATEGY_LABELS[s_b]} vs. {STRATEGY_LABELS[s_a]}",
                    "n_pairs": len(matched),
                    "mean_a": round(mean_std(vals_a)[0], 2),
                    "mean_b": round(mean_std(vals_b)[0], 2),
                    "mean_diff_b_minus_a": round(diff_m, 2),
                    "std_diff": round(diff_s, 2),
                    "wilcoxon_stat": w["statistic"],
                    "p_value": w["p_value"],
                    "cliffs_delta": round(delta, 4),
                    "effect_magnitude": mag,
                }
            )
        if temp_rows:
            adj = holm_bonferroni(raw_ps)
            for row, p_adj in zip(temp_rows, adj):
                row["p_holm"] = p_adj
                row["significant_005"] = p_adj < 0.05
                pairwise_rows.append(row)

    # Also compute spec-level paired tests for higher statistical power (N = models * runs * 7 specs)
    for metric_key, metric_label in (("exec_rate_pct", "Spec Executability (%)"), ("cov_branches_pct", "Spec Branch Cov. (%)")):
        complete_spec_blocks = [
            [blk["zero-shot"][metric_key], blk["cot"][metric_key], blk["few-shot"][metric_key]]
            for blk in spec_map.values()
            if all(s in blk for s in STRATEGIES)
        ]
        if len(complete_spec_blocks) >= 2:
            fr = friedman_test(complete_spec_blocks)
            friedman_rows.append({"level": "spec", "metric": metric_key, "metric_label": metric_label, **fr})

        raw_ps = []
        temp_rows = []
        for s_a, s_b in pairs:
            matched = [(blk[s_b][metric_key], blk[s_a][metric_key]) for blk in spec_map.values() if s_a in blk and s_b in blk]
            if not matched:
                continue
            vals_b = [m[0] for m in matched]
            vals_a = [m[1] for m in matched]
            w = wilcoxon_signed_rank(vals_b, vals_a)
            delta, mag = cliffs_delta(vals_b, vals_a)
            diff_m, diff_s = mean_std([b - a for b, a in zip(vals_b, vals_a)])
            raw_ps.append(w["p_value"])
            temp_rows.append(
                {
                    "level": "spec",
                    "metric": metric_key,
                    "metric_label": metric_label,
                    "strategy_a": s_a,
                    "strategy_b": s_b,
                    "comparison": f"{STRATEGY_LABELS[s_b]} vs. {STRATEGY_LABELS[s_a]}",
                    "n_pairs": len(matched),
                    "mean_a": round(mean_std(vals_a)[0], 2),
                    "mean_b": round(mean_std(vals_b)[0], 2),
                    "mean_diff_b_minus_a": round(diff_m, 2),
                    "std_diff": round(diff_s, 2),
                    "wilcoxon_stat": w["statistic"],
                    "p_value": w["p_value"],
                    "cliffs_delta": round(delta, 4),
                    "effect_magnitude": mag,
                }
            )
        if temp_rows:
            adj = holm_bonferroni(raw_ps)
            for row, p_adj in zip(temp_rows, adj):
                row["p_holm"] = p_adj
                row["significant_005"] = p_adj < 0.05
                pairwise_rows.append(row)

    return {"friedman": friedman_rows, "pairwise": pairwise_rows}


def summarize_failure_taxonomy(records: Sequence[Dict[str, Any]]) -> List[Dict[str, Any]]:
    grouped: Dict[Tuple[str, str], Counter[str]] = defaultdict(Counter)
    totals: Counter[str] = Counter()
    for r in records:
        key = (r["model"], r["strategy"])
        for cat, cnt in r["failures"].items():
            grouped[key][cat] += cnt
            totals[cat] += cnt

    rows: List[Dict[str, Any]] = []
    for (model, strategy) in sorted(grouped.keys(), key=lambda k: (_model_sort_key(k[0]), _strategy_sort_key(k[1]))):
        c = grouped[(model, strategy)]
        tot = sum(c.values())
        display = MODEL_BY_SLUG[model].display_name if model in MODEL_BY_SLUG else model
        row: Dict[str, Any] = {
            "model": model,
            "model_display": display,
            "strategy": strategy,
            "strategy_label": STRATEGY_LABELS.get(strategy, strategy),
            "total_failures": tot,
        }
        for cat in FAILURE_CATEGORIES:
            row[cat] = c.get(cat, 0)
        rows.append(row)

    grand_total = sum(totals.values())
    overall_row: Dict[str, Any] = {
        "model": "ALL",
        "model_display": "All Evaluated Runs",
        "strategy": "all",
        "strategy_label": "All",
        "total_failures": grand_total,
    }
    for cat in FAILURE_CATEGORIES:
        overall_row[cat] = totals.get(cat, 0)
    rows.append(overall_row)
    return rows


def _fmt_pm(mean_v: float, std_v: float, decimals: int = 2) -> str:
    return f"{mean_v:.{decimals}f} $\\pm$ {std_v:.{decimals}f}"


def _fmt_p(p: float) -> str:
    if p < 0.001:
        return "$<$0.001"
    return f"{p:.3f}"


def _tex_escape(text: str) -> str:
    return text.replace("_", "\\_").replace("%", "\\%").replace("&", "\\&")


def render_oup_latex_tables(
    summary_rows: Sequence[Dict[str, Any]],
    stats: Dict[str, Any],
    failure_rows: Sequence[Dict[str, Any]],
    *,
    floor_bench: Optional[Dict[str, Any]] = None,
    baseline_bench: Optional[Dict[str, Any]] = None,
) -> str:
    """Render ready-to-paste OUP Computer Journal LaTeX tables (plain tabular, solid rules)."""
    lines: List[str] = [
        "% Auto-generated by analyze.py for The Computer Journal (OUP authoring template)",
        "% Uses plain tabular + \\toprule/\\midrule/\\bottomrule (compatible with OUP arydshln).",
        "",
    ]

    # Precompute best branch & exec rate per model for bold highlighting
    best_exec_by_model: Dict[str, float] = {}
    best_br_by_model: Dict[str, float] = {}
    for r in summary_rows:
        m = r["model"]
        best_exec_by_model[m] = max(best_exec_by_model.get(m, -1.0), r["exec_rate_pct_mean"])
        best_br_by_model[m] = max(best_br_by_model.get(m, -1.0), r["cov_branches_pct_mean"])

    # --- Table 1: 4-Level Executability ---
    lines += [
        "\\begin{table*}[t]",
        "\\centering",
        "\\caption{Four-level executability evaluation across models and prompting strategies (mean $\\pm$ SD across repeated runs at $T=0.0$, Cypress 5.4.0 with \\texttt{retries=0}).}",
        "\\label{tab:executability-results}",
        "\\resizebox{\\textwidth}{!}{%",
        "\\begin{tabular}{llcccccc}",
        "\\toprule",
        "\\textbf{Model} & \\textbf{Strategy} & \\textbf{L1 (Specs)} & \\textbf{L2 (Specs)} & \\textbf{Decl. Tests} & \\textbf{Pass (L3/L4)} & \\textbf{Exec. Rate (\\%)} & \\textbf{Ver. Mis.} \\\\",
        "\\midrule",
    ]
    prev_model: Optional[str] = None
    for r in summary_rows:
        if prev_model is not None and r["model"] != prev_model:
            lines.append("\\midrule")
        prev_model = r["model"]
        rate_str = _fmt_pm(r["exec_rate_pct_mean"], r["exec_rate_pct_std"], 2)
        if r["exec_rate_pct_mean"] == best_exec_by_model[r["model"]] and r["exec_rate_pct_mean"] > 0:
            rate_str = f"\\textbf{{{rate_str}}}"
        lines.append(
            f"{_tex_escape(r['model_display'])} & {r['strategy_label']} & "
            f"{r['l1_specs_mean']:.1f}/7 & {r['l2_specs_mean']:.1f}/7 & "
            f"{r['tests_declared_mean']:.1f} & "
            f"{_fmt_pm(r['tests_passed_mean'], r['tests_passed_std'], 1)} & "
            f"{rate_str} & {r['version_mismatch_total']} \\\\"
        )
    if baseline_bench:
        lines += [
            "\\midrule",
            f"\\textit{{Human Baseline (RWA)}} & --- & 7.0/7 & 7.0/7 & {baseline_bench['tests_total']} & "
            f"{baseline_bench['tests_passed']} & {baseline_bench['exec_rate_pct']:.2f} & 0 \\\\",
        ]
    lines += [
        "\\bottomrule",
        "\\end{tabular}%",
        "}",
        "\\end{table*}",
        "",
    ]

    # --- Table 2: Code Coverage ---
    lines += [
        "\\begin{table*}[t]",
        "\\centering",
        "\\caption{Cumulative frontend and backend code coverage (1,182 instrumented lines, \\texttt{nyc}) across models and prompting strategies (mean $\\pm$ SD across repeated runs).}",
        "\\label{tab:coverage-results}",
        "\\resizebox{\\textwidth}{!}{%",
        "\\begin{tabular}{llcccc}",
        "\\toprule",
        "\\textbf{Model} & \\textbf{Strategy} & \\textbf{Statements (\\%)} & \\textbf{Branches (\\%)} & \\textbf{Functions (\\%)} & \\textbf{Lines (\\%)} \\\\",
        "\\midrule",
    ]
    if floor_bench:
        lines += [
            f"\\textit{{Bootstrap Floor (0 tests)}} & --- & "
            f"{floor_bench['cov_statements_pct']:.2f} & {floor_bench['cov_branches_pct']:.2f} & "
            f"{floor_bench['cov_functions_pct']:.2f} & {floor_bench['cov_lines_pct']:.2f} \\\\",
            "\\midrule",
        ]
    prev_model = None
    for r in summary_rows:
        if prev_model is not None and r["model"] != prev_model:
            lines.append("\\midrule")
        prev_model = r["model"]
        br_str = _fmt_pm(r["cov_branches_pct_mean"], r["cov_branches_pct_std"], 2)
        if r["cov_branches_pct_mean"] == best_br_by_model[r["model"]]:
            br_str = f"\\textbf{{{br_str}}}"
        lines.append(
            f"{_tex_escape(r['model_display'])} & {r['strategy_label']} & "
            f"{_fmt_pm(r['cov_statements_pct_mean'], r['cov_statements_pct_std'], 2)} & "
            f"{br_str} & "
            f"{_fmt_pm(r['cov_functions_pct_mean'], r['cov_functions_pct_std'], 2)} & "
            f"{_fmt_pm(r['cov_lines_pct_mean'], r['cov_lines_pct_std'], 2)} \\\\"
        )
    if baseline_bench:
        lines += [
            "\\midrule",
            f"\\textit{{Human Baseline (RWA)}} & --- & "
            f"{baseline_bench['cov_statements_pct']:.2f} & {baseline_bench['cov_branches_pct']:.2f} & "
            f"{baseline_bench['cov_functions_pct']:.2f} & {baseline_bench['cov_lines_pct']:.2f} \\\\",
        ]
    lines += [
        "\\bottomrule",
        "\\end{tabular}%",
        "}",
        "\\end{table*}",
        "",
    ]

    # --- Table 3: Pairwise Statistical Comparisons ---
    suite_pw = [r for r in stats.get("pairwise", []) if r["level"] == "suite"]
    if suite_pw:
        lines += [
            "\\begin{table*}[t]",
            "\\centering",
            "\\caption{Paired non-parametric strategy comparisons (Wilcoxon signed-rank test with Holm--Bonferroni adjustment and Cliff's $\\delta$ effect size at suite level).}",
            "\\label{tab:statistical-comparisons}",
            "\\resizebox{\\textwidth}{!}{%",
            "\\begin{tabular}{llcccccc}",
            "\\toprule",
            "\\textbf{Metric} & \\textbf{Comparison} & $N$ & $\\Delta$ \\textbf{Mean (pp)} & $p$\\textbf{-value} & $p_{\\mathrm{Holm}}$ & \\textbf{Cliff's} $\\delta$ & \\textbf{Effect} \\\\",
            "\\midrule",
        ]
        prev_metric: Optional[str] = None
        for r in suite_pw:
            if prev_metric is not None and r["metric"] != prev_metric:
                lines.append("\\midrule")
            prev_metric = r["metric"]
            sign = "+" if r["mean_diff_b_minus_a"] > 0 else ""
            lines.append(
                f"{_tex_escape(r['metric_label'])} & {r['comparison']} & {r['n_pairs']} & "
                f"{sign}{r['mean_diff_b_minus_a']:.2f} & {_fmt_p(r['p_value'])} & "
                f"{_fmt_p(r['p_holm'])} & {r['cliffs_delta']:+.3f} & {r['effect_magnitude']} \\\\"
            )
        lines += [
            "\\bottomrule",
            "\\end{tabular}%",
            "}",
            "\\end{table*}",
            "",
        ]

    # --- Table 4: Failure-Mode Taxonomy ---
    if failure_rows:
        lines += [
            "\\begin{table*}[t]",
            "\\centering",
            "\\caption{Execution failure taxonomy across evaluated models and prompting strategies (total failed tests across all runs).}",
            "\\label{tab:failure-taxonomy}",
            "\\resizebox{\\textwidth}{!}{%",
            "\\begin{tabular}{llccccccc}",
            "\\toprule",
            "\\textbf{Model} & \\textbf{Strategy} & \\textbf{Total} & "
            + " & ".join(f"\\textbf{{{FAILURE_SHORT_LABELS[c]}}}" for c in FAILURE_CATEGORIES)
            + " \\\\",
            "\\midrule",
        ]
        for r in failure_rows:
            if r["model"] == "ALL":
                lines.append("\\midrule")
            vals = " & ".join(str(r[c]) for c in FAILURE_CATEGORIES)
            label_m = f"\\textbf{{{_tex_escape(r['model_display'])}}}" if r["model"] == "ALL" else _tex_escape(r["model_display"])
            lines.append(f"{label_m} & {r['strategy_label']} & {r['total_failures']} & {vals} \\\\")
        lines += [
            "\\bottomrule",
            "\\end{tabular}%",
            "}",
            "\\end{table*}",
            "",
        ]

    return "\n".join(lines)


def _write_csv(path: Path, rows: Sequence[Dict[str, Any]]) -> None:
    if not rows:
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=list(rows[0].keys()))
        writer.writeheader()
        writer.writerows(rows)


def run_full_analysis(
    *,
    results_dir: Path,
    out_dir: Path,
    benchmarks_dir: Path = BENCHMARKS_DIR,
) -> Dict[str, Any]:
    """Run descriptive, inferential, and failure-taxonomy analysis and write CSV/JSON/LaTeX outputs."""
    records = load_docker_evaluations(results_dir)
    if not records:
        raise FileNotFoundError(f"No eval_docker.json files found under {results_dir}")

    floor_bench = _load_benchmark(benchmarks_dir / "eval_floor.json")
    baseline_bench = _load_benchmark(benchmarks_dir / "eval_baseline.json")

    summary_rows = summarize_by_model_strategy(records)
    stats = compute_strategy_comparisons(records)
    failure_rows = summarize_failure_taxonomy(records)
    latex_tex = render_oup_latex_tables(
        summary_rows,
        stats,
        failure_rows,
        floor_bench=floor_bench,
        baseline_bench=baseline_bench,
    )

    out_dir.mkdir(parents=True, exist_ok=True)
    _write_csv(out_dir / "summary_by_model_strategy.csv", summary_rows)
    _write_csv(out_dir / "pairwise_statistics.csv", stats["pairwise"])
    _write_csv(out_dir / "friedman_statistics.csv", stats["friedman"])
    _write_csv(out_dir / "failure_taxonomy.csv", failure_rows)
    (out_dir / "latex_tables.tex").write_text(latex_tex, encoding="utf-8", newline="\n")

    report = {
        "runs_evaluated": len(records),
        "models_evaluated": sorted({r["model"] for r in records}, key=_model_sort_key),
        "strategies_evaluated": sorted({r["strategy"] for r in records}, key=_strategy_sort_key),
        "benchmarks": {"floor": floor_bench, "baseline": baseline_bench},
        "summary_by_model_strategy": summary_rows,
        "statistics": stats,
        "failure_taxonomy": failure_rows,
    }
    (out_dir / "analysis_report.json").write_text(
        json.dumps(report, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    return report
