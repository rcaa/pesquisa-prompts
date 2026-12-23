"""Unit tests for statistical analysis, effect sizes, failure taxonomy, and OUP LaTeX export."""

from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path

import analyze as analyze_cli
from experiment.analysis import (
    cliffs_delta,
    friedman_test,
    holm_bonferroni,
    wilcoxon_signed_rank,
)


def _make_eval_json(
    *,
    tests_declared: int,
    tests_passed: int,
    branches_pct: float,
    lines_pct: float,
    timeout_errs: int = 2,
    runtime_errs: int = 1,
) -> dict:
    return {
        "mode": "suite",
        "specsCount": 1,
        "specs": [
            {
                "specFile": "auth.spec.ts",
                "level1_syntactic": {"passed": True, "errorCount": 0, "errors": []},
                "level2_compilation": {"passed": True, "unresolvedImports": []},
                "level3_execution": {
                    "executed": True,
                    "testsDeclared": tests_declared,
                    "testsTotal": tests_declared,
                    "testsPassed": tests_passed,
                    "testsFailed": tests_declared - tests_passed,
                    "versionMismatchFailures": 0,
                    "genuineFailures": tests_declared - tests_passed,
                    "failureBreakdown": {
                        "timeout_or_selector_not_found": timeout_errs,
                        "runtime_type_or_api_error": runtime_errs,
                    },
                },
                "level4_logical": {
                    "testsLogicallyValidHeuristic": tests_passed,
                    "trivialPassingTests": 0,
                },
                "specCoverage": {
                    "statements": {"pct": lines_pct},
                    "branches": {"pct": branches_pct},
                    "functions": {"pct": branches_pct},
                    "lines": {"pct": lines_pct},
                },
            }
        ],
        "suiteCoverage": {
            "statements": {"pct": lines_pct},
            "branches": {"pct": branches_pct},
            "functions": {"pct": branches_pct},
            "lines": {"pct": lines_pct},
        },
    }


class TestNonParametricStatistics(unittest.TestCase):
    def test_cliffs_delta_bounds_and_magnitude(self) -> None:
        d_pos, mag_pos = cliffs_delta([10, 20, 30], [1, 2, 3])
        self.assertAlmostEqual(d_pos, 1.0)
        self.assertEqual(mag_pos, "large")

        d_neg, mag_neg = cliffs_delta([1, 2, 3], [10, 20, 30])
        self.assertAlmostEqual(d_neg, -1.0)
        self.assertEqual(mag_neg, "large")

        d_zero, mag_zero = cliffs_delta([5, 5, 5], [5, 5, 5])
        self.assertAlmostEqual(d_zero, 0.0)
        self.assertEqual(mag_zero, "negligible")

    def test_wilcoxon_exact_and_normal_approx(self) -> None:
        # 6 strictly positive pairs => exact two-sided p = 2 / 2^6 = 1/32 = 0.03125
        res_exact = wilcoxon_signed_rank([10, 20, 30, 40, 50, 60], [1, 2, 3, 4, 5, 6])
        self.assertEqual(res_exact["method"], "exact")
        self.assertEqual(res_exact["statistic"], 0.0)
        self.assertAlmostEqual(res_exact["p_value"], 2.0 / 64.0, places=5)

        # Identical vectors => p = 1.0
        res_eq = wilcoxon_signed_rank([5, 5, 5], [5, 5, 5])
        self.assertEqual(res_eq["p_value"], 1.0)

        # Large sample (n=25 > 18) triggers normal approximation and detects strong shift
        x = [float(i + 10) for i in range(25)]
        y = [float(i) for i in range(25)]
        res_norm = wilcoxon_signed_rank(x, y)
        self.assertEqual(res_norm["method"], "normal_approx")
        self.assertLess(res_norm["p_value"], 0.001)

    def test_holm_bonferroni_adjustment(self) -> None:
        adj = holm_bonferroni([0.01, 0.04, 0.03])
        # Sorted: 0.01 (*3 = 0.03), 0.03 (*2 = 0.06), 0.04 (*1 = 0.04 -> monotonic max = 0.06)
        self.assertEqual(adj, [0.03, 0.06, 0.06])

    def test_friedman_test_consistent_ranking(self) -> None:
        # 6 blocks with consistent ordering treatment 0 < treatment 1 < treatment 2
        blocks = [[10.0, 20.0, 30.0] for _ in range(6)]
        fr = friedman_test(blocks)
        self.assertAlmostEqual(fr["chi2"], 12.0, places=4)
        self.assertAlmostEqual(fr["kendalls_w"], 1.0, places=4)
        self.assertLess(fr["p_value"], 0.005)


class TestAnalysisCliEndToEnd(unittest.TestCase):
    def test_analyze_cli_generates_csv_json_and_oup_latex(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            res_dir = root / "results"
            out_dir = root / "analysis"

            # Populate 2 models x 3 strategies x 3 runs = 18 synthetic Docker evals
            offsets = {"zero-shot": 0.0, "cot": 12.0, "few-shot": 5.0}
            for model, base in (("gemini-3.1-flash-lite", 50.0), ("gemini-3.5-flash-lite", 35.0)):
                for strat, off in offsets.items():
                    for run in (1, 2, 3):
                        rdir = res_dir / strat / model / f"run_{run}"
                        rdir.mkdir(parents=True)
                        br = base + off + run * 0.5
                        ln = br + 10.0
                        passed = 6 if strat == "cot" else 3
                        (rdir / "eval_docker.json").write_text(
                            json.dumps(
                                _make_eval_json(
                                    tests_declared=10,
                                    tests_passed=passed,
                                    branches_pct=br,
                                    lines_pct=ln,
                                )
                            ),
                            encoding="utf-8",
                        )

            rc = analyze_cli.main(["--results-dir", str(res_dir), "--out-dir", str(out_dir)])
            self.assertEqual(rc, 0)

            for fname in (
                "summary_by_model_strategy.csv",
                "pairwise_statistics.csv",
                "friedman_statistics.csv",
                "failure_taxonomy.csv",
                "latex_tables.tex",
                "analysis_report.json",
            ):
                self.assertTrue((out_dir / fname).exists(), f"Missing output file {fname}")

            tex = (out_dir / "latex_tables.tex").read_text(encoding="utf-8")
            self.assertIn("\\begin{tabular}", tex)
            self.assertIn("\\toprule", tex)
            self.assertIn("\\midrule", tex)
            self.assertIn("\\bottomrule", tex)
            self.assertIn("tab:executability-results", tex)
            self.assertIn("tab:coverage-results", tex)
            self.assertIn("tab:statistical-comparisons", tex)
            self.assertIn("tab:failure-taxonomy", tex)
            # Ensure OUP-safe plain tabular (no tabularx / booktabs dependency)
            self.assertNotIn("tabularx", tex)


if __name__ == "__main__":
    unittest.main()
