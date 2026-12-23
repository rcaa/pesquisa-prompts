#!/usr/bin/env python3
"""CLI for statistical analysis, failure taxonomy, and OUP Computer Journal LaTeX table export."""

from __future__ import annotations

import argparse
from pathlib import Path
from typing import List, Optional

from experiment.analysis import BENCHMARKS_DIR, run_full_analysis
from experiment.config import RESULTS_DIR


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Compute descriptive/inferential statistics and export OUP LaTeX tables from Docker eval JSONs."
    )
    parser.add_argument(
        "--results-dir",
        type=Path,
        default=RESULTS_DIR,
        help="Root directory containing <strategy>/<model>/run_<k>/eval_docker.json (default: experiment/results).",
    )
    parser.add_argument(
        "--out-dir",
        type=Path,
        default=Path("experiment/analysis"),
        help="Directory to write CSVs, analysis_report.json, and latex_tables.tex (default: experiment/analysis).",
    )
    parser.add_argument(
        "--benchmarks-dir",
        type=Path,
        default=BENCHMARKS_DIR,
        help="Directory containing eval_floor.json and eval_baseline.json (default: experiment/benchmarks).",
    )
    return parser


def main(argv: Optional[List[str]] = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    report = run_full_analysis(
        results_dir=args.results_dir,
        out_dir=args.out_dir,
        benchmarks_dir=args.benchmarks_dir,
    )
    print(
        f"Analyzed {report['runs_evaluated']} Docker-evaluated run(s) across "
        f"{len(report['models_evaluated'])} model(s) and {len(report['strategies_evaluated'])} strategy(ies)."
    )
    print(f"Outputs written to: {args.out_dir}")
    for fname in (
        "summary_by_model_strategy.csv",
        "pairwise_statistics.csv",
        "friedman_statistics.csv",
        "failure_taxonomy.csv",
        "latex_tables.tex",
        "analysis_report.json",
    ):
        fpath = args.out_dir / fname
        if fpath.exists():
            print(f"  - {fpath}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
