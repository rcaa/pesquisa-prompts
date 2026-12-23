#!/usr/bin/env python3
"""CLI for 4-level executability and nyc coverage evaluation of generated Cypress suites."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import List, Optional

from experiment.config import DEFAULT_CONTEXT_FILE, RESULTS_DIR
from experiment.evaluator import (
    DOCKER_IMAGE,
    aggregate_evaluations,
    build_docker_image,
    docker_is_ready,
    evaluate_suite_static,
    run_docker_eval,
)


def discover_run_dirs(
    results_dir: Path,
    *,
    strategies: Optional[List[str]] = None,
    models: Optional[List[str]] = None,
) -> List[Path]:
    """Find all <strategy>/<model>/run_<k> directories containing at least one .spec.ts file."""
    run_dirs: List[Path] = []
    for p in sorted(results_dir.glob("*/*/run_*")):
        if not (p.is_dir() and any(p.glob("*.spec.ts"))):
            continue
        rel_parts = p.relative_to(results_dir).parts
        if len(rel_parts) >= 3:
            strat, model = rel_parts[0], rel_parts[1]
            if strategies and strat not in strategies:
                continue
            if models and model not in models:
                continue
        run_dirs.append(p)
    return run_dirs


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Evaluate generated Cypress acceptance test suites (4 levels + nyc coverage)."
    )
    parser.add_argument(
        "--results-dir",
        type=Path,
        default=RESULTS_DIR,
        help="Root directory containing <strategy>/<model>/run_<k>/*.spec.ts (default: experiment/results).",
    )
    parser.add_argument(
        "--mode",
        choices=["static", "docker", "baseline", "floor"],
        default="docker",
        help="Evaluation mode: 'static' (offline L1/L2/L4 pre-check), 'docker' (full Cypress 5.4.0 + nyc), 'baseline' (human RWA suite), or 'floor' (0-test bootstrap coverage).",
    )
    parser.add_argument(
        "--build-image",
        action="store_true",
        help="Build the Docker image (rwa-cypress-eval:5.4.0) before running docker/baseline/floor evaluation.",
    )
    parser.add_argument(
        "--image",
        default=DOCKER_IMAGE,
        help=f"Docker image tag to use (default: {DOCKER_IMAGE}).",
    )
    parser.add_argument(
        "--keep-retries",
        action="store_true",
        help="Keep RWA's default retries=2 instead of disabling retries (default disables retries to expose flakiness).",
    )
    parser.add_argument(
        "--context",
        type=Path,
        default=DEFAULT_CONTEXT_FILE,
        help="Path to contexto.txt used for offline package/file catalog in static mode.",
    )
    parser.add_argument(
        "--strategies",
        nargs="+",
        default=None,
        help="Optional strategy filter (e.g., zero-shot cot few-shot).",
    )
    parser.add_argument(
        "--models",
        nargs="+",
        default=None,
        help="Optional model slug filter (e.g., gemini-3.5-flash-lite).",
    )
    parser.add_argument(
        "--resume",
        action="store_true",
        help="Skip run directories that already have an eval_<mode>.json file.",
    )
    parser.add_argument(
        "--aggregate-only",
        action="store_true",
        help="Skip evaluation and only re-aggregate all existing eval_<mode>.json files into the summary CSV.",
    )
    return parser


def main(argv: Optional[List[str]] = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)

    if args.mode in ("docker", "baseline", "floor") and not args.aggregate_only:
        ok, info = docker_is_ready()
        if not ok:
            print(
                f"ERROR: Docker daemon is not running ({info}).\n"
                "Start Docker Desktop and retry, or run with '--mode static' for offline L1/L2/L4 diagnostics.",
                file=sys.stderr,
            )
            return 1
        if args.build_image:
            print(f"Building Docker image {args.image}...")
            build_docker_image(image=args.image)

    if args.mode in ("baseline", "floor"):
        out_file = args.results_dir / f"eval_{args.mode}.json"
        print(f"Running Docker evaluation in '{args.mode}' mode -> {out_file}")
        data = run_docker_eval(
            mode=args.mode,
            output_file=out_file,
            keep_retries=args.keep_retries,
            image=args.image,
        )
        print(json.dumps(data.get("suiteCoverage"), indent=2))
        return 0

    eval_filename = f"eval_{args.mode}.json"
    if not args.aggregate_only:
        run_dirs = discover_run_dirs(
            args.results_dir,
            strategies=args.strategies,
            models=args.models,
        )
        if not run_dirs:
            print(f"No run directories with *.spec.ts found under {args.results_dir}", file=sys.stderr)
            return 1

        for idx, rdir in enumerate(run_dirs, 1):
            out_file = rdir / eval_filename
            rel = rdir.relative_to(args.results_dir)
            if args.resume and out_file.exists():
                print(f"[{idx}/{len(run_dirs)}] SKIP {rel}")
                continue

            print(f"[{idx}/{len(run_dirs)}] EVAL ({args.mode}) {rel}")
            if args.mode == "static":
                res = evaluate_suite_static(rdir, context_file=args.context)
                out_file.write_text(json.dumps(res, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
                print(
                    f"    -> specs={res['specs_count']}, it={res['total_it_blocks']}, "
                    f"L1={res['level1_syntactic_pass_specs']}/{res['specs_count']}, "
                    f"L2={res['level2_imports_pass_specs']}/{res['specs_count']}, "
                    f"cy.intercept_specs={res['specs_with_cy_intercept']}"
                )
            else:
                res = run_docker_eval(
                    mode="suite",
                    input_dir=rdir,
                    output_file=out_file,
                    keep_retries=args.keep_retries,
                    image=args.image,
                )
                cov = res.get("suiteCoverage") or {}
                print(
                    f"    -> specs={res['specsCount']}, "
                    f"branches={(cov.get('branches') or {}).get('pct')}%, "
                    f"lines={(cov.get('lines') or {}).get('pct')}%"
                )

    # Always aggregate ALL available eval_<mode>.json files under results_dir so subset runs never wipe prior rows
    all_eval_files = sorted(args.results_dir.glob(f"*/*/run_*/{eval_filename}"))
    if not all_eval_files:
        print(f"No {eval_filename} files found under {args.results_dir}", file=sys.stderr)
        return 1

    csv_path = args.results_dir / f"eval_summary_{args.mode}.csv"
    rows = aggregate_evaluations(all_eval_files, csv_path)
    print(f"\nAggregated {len(rows)} run(s) into {csv_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
