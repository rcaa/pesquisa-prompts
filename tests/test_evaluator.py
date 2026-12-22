"""Unit tests for the 4-level static/Docker Cypress RWA evaluator and CSV aggregator."""

from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path

import evaluate as eval_cli
from experiment.evaluator import aggregate_evaluations, evaluate_suite_static, mean_std


class TestEvaluator(unittest.TestCase):
    def test_static_evaluator_detects_valid_and_broken_specs(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            run_dir = Path(tmp) / "zero-shot" / "gpt-oss-20b" / "run_1"
            run_dir.mkdir(parents=True)

            # Valid spec with real relative import and assertions
            (run_dir / "auth.spec.ts").write_text(
                'import { User } from "../../../src/models";\n'
                'describe("Auth", () => {\n'
                '  it("logs in", () => {\n'
                '    cy.visit("/signin");\n'
                '    cy.getBySel("signin-submit").should("be.disabled");\n'
                '  });\n'
                '});\n',
                encoding="utf-8",
            )

            # Broken spec with hallucinated package + cy.intercept + async
            (run_dir / "bankaccounts.spec.ts").write_text(
                'import "@4tw/cypress-drag-drop";\n'
                'import { Fake } from "../nope/missing";\n'
                'describe("Bank", () => {\n'
                '  it("fails", async () => {\n'
                '    cy.intercept("GET", "/bankAccounts");\n'
                '  });\n'
                '});\n',
                encoding="utf-8",
            )

            res = evaluate_suite_static(run_dir)
            self.assertEqual(res["specs_count"], 2)
            self.assertEqual(res["total_it_blocks"], 2)
            self.assertEqual(res["level1_syntactic_pass_specs"], 2)
            self.assertEqual(res["level2_imports_pass_specs"], 1)
            self.assertEqual(res["specs_with_cy_intercept"], 1)
            self.assertEqual(res["specs_with_async_await"], 1)
            self.assertEqual(res["specs_logical_heuristic_ok"], 1)

    def test_cli_static_mode_and_csv_aggregation(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            rdir = Path(tmp) / "cot" / "gemini-3.5-flash-lite" / "run_1"
            rdir.mkdir(parents=True)
            (rdir / "auth.spec.ts").write_text(
                'describe("Auth", () => { it("ok", () => { cy.visit("/signin"); cy.url().should("include", "signin"); }); });\n',
                encoding="utf-8",
            )
            rc = eval_cli.main(["--results-dir", tmp, "--mode", "static"])
            self.assertEqual(rc, 0)
            csv_path = Path(tmp) / "eval_summary_static.csv"
            self.assertTrue(csv_path.exists())
            content = csv_path.read_text(encoding="utf-8")
            self.assertIn("gemini-3.5-flash-lite", content)

    def test_aggregate_docker_eval_json_separates_version_mismatch(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            ef = Path(tmp) / "zero-shot" / "gemini-3.8-flash" / "run_1" / "eval_docker.json"
            ef.parent.mkdir(parents=True)
            ef.write_text(
                json.dumps(
                    {
                        "mode": "suite",
                        "specs": [
                            {
                                "specFile": "auth.spec.ts",
                                "level1_syntactic": {"passed": True},
                                "level2_compilation": {"passed": True},
                                "level3_execution": {
                                    "testsTotal": 10,
                                    "testsPassed": 6,
                                    "testsFailed": 4,
                                    "versionMismatchFailures": 3,
                                    "genuineFailures": 1,
                                },
                                "level4_logical": {"testsLogicallyValidHeuristic": 5, "trivialPassingTests": 1},
                            }
                        ],
                        "suiteCoverage": {
                            "statements": {"pct": 78.5},
                            "branches": {"pct": 54.2},
                            "functions": {"pct": 61.0},
                            "lines": {"pct": 77.9},
                        },
                    }
                ),
                encoding="utf-8",
            )
            rows = aggregate_evaluations([ef], Path(tmp) / "summary.csv")
            self.assertEqual(len(rows), 1)
            self.assertEqual(rows[0]["l3_exec_rate_pct"], 60.0)
            self.assertEqual(rows[0]["l3_version_mismatch_failures"], 3)
            self.assertEqual(rows[0]["l3_genuine_failures"], 1)
            self.assertEqual(rows[0]["l4_logical_valid_tests"], 5)
            self.assertEqual(rows[0]["cov_branches_pct"], 54.2)

    def test_mean_std(self) -> None:
        m, s = mean_std([10.0, 20.0, 30.0])
        self.assertAlmostEqual(m, 20.0)
        self.assertAlmostEqual(s, 10.0)


if __name__ == "__main__":
    unittest.main()
