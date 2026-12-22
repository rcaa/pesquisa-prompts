"""Blinded readability evaluation pack generator and inter-rater agreement (Cohen's kappa) calculator."""

from __future__ import annotations

import csv
import json
import math
import random
import re
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Tuple

SCORE_COLUMNS: Tuple[str, ...] = (
    "d1_naming",
    "d2_structure",
    "d3_maintainability",
    "d4_assertions",
    "overall_score",
)

SHEET_COLUMNS: Tuple[str, ...] = (
    "item_id",
    "spec_category",
    *SCORE_COLUMNS,
    "notes",
)

LIKERT_CATEGORIES: Tuple[int, ...] = (1, 2, 3, 4, 5)


def _anonymize_spec_header(code: str) -> str:
    """Remove leading comments that could leak model names or prompting strategy."""
    lines = code.splitlines()
    out: List[str] = []
    leak_re = re.compile(r"\b(zero[- ]?shot|chain[- ]?of[- ]?thought|few[- ]?shot|gemini|llama|qwen|gpt-oss)\b", re.I)
    for idx, line in enumerate(lines):
        if idx < 5 and line.strip().startswith("//") and leak_re.search(line):
            continue
        out.append(line)
    return "\n".join(out).strip() + "\n"


def generate_blind_pack(
    *,
    results_dir: Path,
    output_dir: Path,
    seed: int = 42,
    strategies: Optional[Sequence[str]] = None,
    models: Optional[Sequence[str]] = None,
    runs: Optional[Sequence[str]] = None,
    baseline_dir: Optional[Path] = None,
) -> Dict[str, Any]:
    """Create randomized blinded .spec.ts copies, blind_key.csv, and empty rater sheets."""
    items: List[Dict[str, Any]] = []

    for spec_path in sorted(results_dir.glob("*/*/run_*/*.spec.ts")):
        rel_parts = spec_path.relative_to(results_dir).parts
        if len(rel_parts) != 4:
            continue
        strategy, model, run_label, spec_file = rel_parts
        if strategies and strategy not in strategies:
            continue
        if models and model not in models:
            continue
        if runs and run_label not in runs:
            continue
        items.append(
            {
                "strategy": strategy,
                "model": model,
                "run": run_label,
                "spec_file": spec_file,
                "spec_category": spec_file.removesuffix(".spec.ts"),
                "source_path": spec_path,
            }
        )

    if baseline_dir is not None and baseline_dir.exists():
        for spec_path in sorted(baseline_dir.glob("*.spec.ts")):
            items.append(
                {
                    "strategy": "human-baseline",
                    "model": "human-baseline",
                    "run": "run_1",
                    "spec_file": spec_path.name,
                    "spec_category": spec_path.name.removesuffix(".spec.ts"),
                    "source_path": spec_path,
                }
            )

    if not items:
        raise FileNotFoundError(f"No .spec.ts files found under {results_dir}")

    rng = random.Random(seed)
    rng.shuffle(items)

    blinded_dir = output_dir / "blinded_specs"
    blinded_dir.mkdir(parents=True, exist_ok=True)

    key_rows: List[Dict[str, Any]] = []
    sheet_rows: List[Dict[str, Any]] = []

    for idx, item in enumerate(items, 1):
        item_id = f"ITEM-{idx:03d}"
        raw_code = item["source_path"].read_text(encoding="utf-8", errors="replace")
        clean_code = _anonymize_spec_header(raw_code)
        dest_file = blinded_dir / f"{item_id}.spec.ts"
        dest_file.write_text(clean_code, encoding="utf-8", newline="\n")

        key_rows.append(
            {
                "item_id": item_id,
                "strategy": item["strategy"],
                "model": item["model"],
                "run": item["run"],
                "spec_file": item["spec_file"],
                "spec_category": item["spec_category"],
                "blinded_file": f"blinded_specs/{item_id}.spec.ts",
            }
        )
        sheet_rows.append(
            {
                "item_id": item_id,
                "spec_category": item["spec_category"],
                "d1_naming": "",
                "d2_structure": "",
                "d3_maintainability": "",
                "d4_assertions": "",
                "overall_score": "",
                "notes": "",
            }
        )

    key_path = output_dir / "blind_key.csv"
    with key_path.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=list(key_rows[0].keys()))
        writer.writeheader()
        writer.writerows(key_rows)

    for rater_name in ("rater1_scores.csv", "rater2_scores.csv"):
        sheet_path = output_dir / rater_name
        with sheet_path.open("w", newline="", encoding="utf-8") as fh:
            writer = csv.DictWriter(fh, fieldnames=list(SHEET_COLUMNS))
            writer.writeheader()
            writer.writerows(sheet_rows)

    return {
        "items_count": len(items),
        "seed": seed,
        "output_dir": str(output_dir),
        "blind_key": str(key_path),
        "rater1_sheet": str(output_dir / "rater1_scores.csv"),
        "rater2_sheet": str(output_dir / "rater2_scores.csv"),
    }


def cohens_kappa(
    y1: Sequence[int],
    y2: Sequence[int],
    *,
    categories: Sequence[int] = LIKERT_CATEGORIES,
    weights: Optional[str] = None,
) -> float:
    """Compute unweighted, linear-weighted, or quadratic-weighted Cohen's kappa.

    Args:
        y1: Scores from rater 1.
        y2: Scores from rater 2 (same length as y1).
        categories: Ordered discrete categories (default: 1..5).
        weights: None (unweighted), 'linear', or 'quadratic'.
    """
    if len(y1) != len(y2):
        raise ValueError(f"Rater score lists must have equal length ({len(y1)} vs {len(y2)})")
    n = len(y1)
    if n == 0:
        raise ValueError("Cannot compute Cohen's kappa on empty sequences")
    if weights not in (None, "linear", "quadratic"):
        raise ValueError(f"Unsupported weights='{weights}'. Use None, 'linear', or 'quadratic'.")

    cats = list(categories)
    k = len(cats)
    idx_map = {c: i for i, c in enumerate(cats)}

    # Build observed confusion matrix O[i][j]
    obs = [[0] * k for _ in range(k)]
    for a, b in zip(y1, y2):
        if a not in idx_map or b not in idx_map:
            raise ValueError(f"Score pair ({a}, {b}) outside allowed categories {cats}")
        obs[idx_map[a]][idx_map[b]] += 1

    row_sums = [sum(obs[i]) for i in range(k)]
    col_sums = [sum(obs[i][j] for i in range(k)) for j in range(k)]

    # Disagreement weight matrix W[i][j] in [0, 1]
    denom_span = max(k - 1, 1)
    w_mat = [[0.0] * k for _ in range(k)]
    for i in range(k):
        for j in range(k):
            if weights is None:
                w_mat[i][j] = 0.0 if i == j else 1.0
            elif weights == "linear":
                w_mat[i][j] = abs(i - j) / denom_span
            else:  # quadratic
                w_mat[i][j] = ((i - j) / denom_span) ** 2

    obs_disagreement = 0.0
    exp_disagreement = 0.0
    for i in range(k):
        for j in range(k):
            p_obs = obs[i][j] / n
            p_exp = (row_sums[i] / n) * (col_sums[j] / n)
            obs_disagreement += w_mat[i][j] * p_obs
            exp_disagreement += w_mat[i][j] * p_exp

    if exp_disagreement == 0.0:
        # Both raters assigned the exact same constant category to every item
        return 1.0 if obs_disagreement == 0.0 else 0.0
    return 1.0 - (obs_disagreement / exp_disagreement)


def interpret_kappa(kappa: float) -> str:
    """Landis & Koch (1977) qualitative agreement benchmark."""
    if kappa < 0.0:
        return "Poor"
    if kappa <= 0.20:
        return "Slight"
    if kappa <= 0.40:
        return "Fair"
    if kappa <= 0.60:
        return "Moderate"
    if kappa <= 0.80:
        return "Substantial"
    return "Almost perfect"


def _load_rater_csv(path: Path) -> Dict[str, Dict[str, str]]:
    rows: Dict[str, Dict[str, str]] = {}
    with path.open("r", newline="", encoding="utf-8") as fh:
        reader = csv.DictReader(fh)
        for row in reader:
            item_id = (row.get("item_id") or "").strip()
            if not item_id:
                continue
            rows[item_id] = row
    return rows


def _mean_std(values: Sequence[float]) -> Tuple[float, float]:
    if not values:
        return 0.0, 0.0
    m = sum(values) / len(values)
    if len(values) < 2:
        return m, 0.0
    var = sum((v - m) ** 2 for v in values) / (len(values) - 1)
    return m, math.sqrt(var)


def evaluate_agreement(
    *,
    rater1_csv: Path,
    rater2_csv: Path,
    blind_key_csv: Optional[Path] = None,
    out_dir: Optional[Path] = None,
) -> Dict[str, Any]:
    """Compute inter-rater agreement across all scored dimensions and optionally unblind results."""
    r1 = _load_rater_csv(rater1_csv)
    r2 = _load_rater_csv(rater2_csv)

    common_ids = sorted(set(r1.keys()) & set(r2.keys()))
    if not common_ids:
        raise ValueError("No overlapping item_id rows found between rater1 and rater2 CSVs")

    missing_in_r2 = sorted(set(r1.keys()) - set(r2.keys()))
    missing_in_r1 = sorted(set(r2.keys()) - set(r1.keys()))

    metrics_by_dim: Dict[str, Dict[str, Any]] = {}
    disagreements: List[Dict[str, Any]] = []

    for col in SCORE_COLUMNS:
        pairs: List[Tuple[str, int, int]] = []
        for item_id in common_ids:
            v1_raw = (r1[item_id].get(col) or "").strip()
            v2_raw = (r2[item_id].get(col) or "").strip()
            if not v1_raw or not v2_raw:
                continue
            s1, s2 = int(v1_raw), int(v2_raw)
            pairs.append((item_id, s1, s2))

        if not pairs:
            continue

        y1 = [p[1] for p in pairs]
        y2 = [p[2] for p in pairs]
        n = len(pairs)
        exact = sum(1 for a, b in zip(y1, y2) if a == b)
        within_one = sum(1 for a, b in zip(y1, y2) if abs(a - b) <= 1)
        mad = sum(abs(a - b) for a, b in zip(y1, y2)) / n

        k_unw = cohens_kappa(y1, y2, weights=None)
        k_lin = cohens_kappa(y1, y2, weights="linear")
        k_quad = cohens_kappa(y1, y2, weights="quadratic")

        metrics_by_dim[col] = {
            "n_items": n,
            "exact_agreement_pct": round(100.0 * exact / n, 2),
            "within_one_agreement_pct": round(100.0 * within_one / n, 2),
            "mean_abs_diff": round(mad, 3),
            "rater1_mean": round(sum(y1) / n, 3),
            "rater2_mean": round(sum(y2) / n, 3),
            "cohens_kappa_unweighted": round(k_unw, 4),
            "cohens_kappa_unweighted_label": interpret_kappa(k_unw),
            "cohens_kappa_linear": round(k_lin, 4),
            "cohens_kappa_linear_label": interpret_kappa(k_lin),
            "cohens_kappa_quadratic": round(k_quad, 4),
            "cohens_kappa_quadratic_label": interpret_kappa(k_quad),
        }

        if col == "overall_score":
            for item_id, s1, s2 in pairs:
                diff = abs(s1 - s2)
                if diff >= 1:
                    disagreements.append(
                        {
                            "item_id": item_id,
                            "spec_category": r1[item_id].get("spec_category", ""),
                            "rater1_overall": s1,
                            "rater2_overall": s2,
                            "abs_diff": diff,
                            "severity": "major" if diff >= 2 else "minor",
                            "rater1_notes": r1[item_id].get("notes", ""),
                            "rater2_notes": r2[item_id].get("notes", ""),
                            "adjudicated_score": "",
                        }
                    )

    if not metrics_by_dim:
        raise ValueError("No scored numeric pairs found in rater sheets")

    group_summary: List[Dict[str, Any]] = []
    if blind_key_csv is not None and blind_key_csv.exists():
        key_rows = _load_rater_csv(blind_key_csv)
        grouped: Dict[Tuple[str, str], List[float]] = {}
        for item_id in common_ids:
            if item_id not in key_rows:
                continue
            v1_raw = (r1[item_id].get("overall_score") or "").strip()
            v2_raw = (r2[item_id].get("overall_score") or "").strip()
            if not v1_raw or not v2_raw:
                continue
            avg_score = (int(v1_raw) + int(v2_raw)) / 2.0
            k_row = key_rows[item_id]
            grp = (k_row["strategy"], k_row["model"])
            grouped.setdefault(grp, []).append(avg_score)

        for (strategy, model), vals in sorted(grouped.items()):
            mean_v, std_v = _mean_std(vals)
            group_summary.append(
                {
                    "strategy": strategy,
                    "model": model,
                    "n_specs": len(vals),
                    "overall_mean": round(mean_v, 3),
                    "overall_std": round(std_v, 3),
                }
            )

    report: Dict[str, Any] = {
        "common_items": len(common_ids),
        "missing_in_rater1": missing_in_r1,
        "missing_in_rater2": missing_in_r2,
        "agreement_by_dimension": metrics_by_dim,
        "disagreements_count": len(disagreements),
        "major_disagreements_count": sum(1 for d in disagreements if d["severity"] == "major"),
        "by_strategy_model": group_summary,
    }

    if out_dir is not None:
        out_dir.mkdir(parents=True, exist_ok=True)
        (out_dir / "agreement_report.json").write_text(
            json.dumps(report, indent=2, ensure_ascii=False) + "\n",
            encoding="utf-8",
        )
        if disagreements:
            with (out_dir / "disagreements.csv").open("w", newline="", encoding="utf-8") as fh:
                writer = csv.DictWriter(fh, fieldnames=list(disagreements[0].keys()))
                writer.writeheader()
                writer.writerows(disagreements)
        if group_summary:
            with (out_dir / "readability_by_model_strategy.csv").open("w", newline="", encoding="utf-8") as fh:
                writer = csv.DictWriter(fh, fieldnames=list(group_summary[0].keys()))
                writer.writeheader()
                writer.writerows(group_summary)

    return report
