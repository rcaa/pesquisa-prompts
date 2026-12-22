#!/usr/bin/env python3
"""CLI for blinded readability pack generation and Cohen's kappa inter-rater agreement."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import List, Optional

from experiment.config import RESULTS_DIR
from experiment.readability import evaluate_agreement, generate_blind_pack


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Blinded readability evaluation pack generator and Cohen's kappa calculator."
    )
    sub = parser.add_subparsers(dest="command", required=True)

    p_gen = sub.add_parser(
        "generate-pack",
        help="Generate randomized blinded .spec.ts copies, blind_key.csv, and empty rater CSV sheets.",
    )
    p_gen.add_argument("--results-dir", type=Path, default=RESULTS_DIR)
    p_gen.add_argument("--output-dir", type=Path, default=Path("experiment/readability/pack"))
    p_gen.add_argument("--seed", type=int, default=42)
    p_gen.add_argument("--strategies", nargs="+", default=None)
    p_gen.add_argument("--models", nargs="+", default=None)
    p_gen.add_argument("--runs", nargs="+", default=None)
    p_gen.add_argument(
        "--baseline-dir",
        type=Path,
        default=None,
        help="Optional directory with human-written baseline .spec.ts files to include blinded.",
    )

    p_score = sub.add_parser(
        "score",
        help="Compute exact agreement, unweighted/linear/quadratic Cohen's kappa, and unblinded summary.",
    )
    p_score.add_argument("--rater1", type=Path, required=True, help="Path to rater1_scores.csv")
    p_score.add_argument("--rater2", type=Path, required=True, help="Path to rater2_scores.csv")
    p_score.add_argument("--key", type=Path, default=None, help="Optional path to blind_key.csv for unblinding.")
    p_score.add_argument(
        "--out-dir",
        type=Path,
        default=Path("experiment/readability/report"),
        help="Directory to write agreement_report.json, disagreements.csv, and summary CSV.",
    )

    return parser


def main(argv: Optional[List[str]] = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)

    if args.command == "generate-pack":
        info = generate_blind_pack(
            results_dir=args.results_dir,
            output_dir=args.output_dir,
            seed=args.seed,
            strategies=args.strategies,
            models=args.models,
            runs=args.runs,
            baseline_dir=args.baseline_dir,
        )
        print(json.dumps(info, indent=2))
        return 0

    report = evaluate_agreement(
        rater1_csv=args.rater1,
        rater2_csv=args.rater2,
        blind_key_csv=args.key,
        out_dir=args.out_dir,
    )
    print(json.dumps(report, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
