#!/usr/bin/env python3
"""Standardized CLI runner for LLM-based Cypress acceptance test generation experiments.

Supports GroqCloud API (active open-weight models) and Google Gemini API with explicit
decoding parameters (temperature=0.0 by default), compact per-feature or full repository
context, repeated runs for variance analysis, symmetric Zero-Shot / isolated
Chain-of-Thought / domain-external Few-Shot prompts, automatic TypeScript test extraction,
full JSON metadata logging, and resumable batch execution.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from experiment.config import (
    CONTEXT_MODES,
    CONTEXTS_DIR,
    DEFAULT_CONTEXT_FILE,
    MODEL_BY_SLUG,
    MODELS,
    PROMPTS_DIR,
    REPO_ROOT,
    RESULTS_DIR,
    SPEC_BY_ID,
    SPECS,
    STRATEGIES,
    ModelSpec,
)
from experiment.context_builder import load_compact_context, materialize_compact_contexts
from experiment.extract import extract_typescript_code
from experiment.prompt_builder import load_prompt, materialize_prompts
from experiment.providers import GeminiProvider, GroqProvider


def load_dotenv_if_available() -> None:
    try:
        from dotenv import load_dotenv

        load_dotenv()
    except ImportError:
        pass


def sha256_text(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def portable_path(path: Path) -> str:
    """Return a repo-relative POSIX path when inside REPO_ROOT to avoid leaking host paths."""
    try:
        return path.resolve().relative_to(REPO_ROOT.resolve()).as_posix()
    except ValueError:
        return path.name


def parse_model_overrides(items: List[str]) -> Dict[str, str]:
    overrides: Dict[str, str] = {}
    for item in items:
        if "=" not in item:
            raise ValueError(f"Invalid --model-override '{item}'. Expected format: slug=api_model_id")
        slug, api_id = item.split("=", 1)
        slug = slug.strip()
        api_id = api_id.strip()
        if slug not in MODEL_BY_SLUG:
            raise ValueError(f"Unknown model slug '{slug}'. Known slugs: {list(MODEL_BY_SLUG)}")
        overrides[slug] = api_id
    return overrides


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Run standardized LLM Cypress acceptance test generation experiments."
    )
    parser.add_argument(
        "--strategies",
        nargs="+",
        choices=STRATEGIES,
        default=list(STRATEGIES),
        help="Prompting strategies to execute (default: all three).",
    )
    parser.add_argument(
        "--models",
        nargs="+",
        choices=[m.slug for m in MODELS],
        default=[m.slug for m in MODELS],
        help="Model slugs to execute (default: all six active models).",
    )
    parser.add_argument(
        "--specs",
        nargs="+",
        choices=[s.spec_id for s in SPECS],
        default=[s.spec_id for s in SPECS],
        help="RWA test spec categories to generate (default: all seven).",
    )
    parser.add_argument(
        "--runs",
        type=int,
        default=3,
        help="Number of repeated executions per (strategy, model, spec) tuple (default: 3).",
    )
    parser.add_argument(
        "--temperature",
        type=float,
        default=0.0,
        help="Sampling temperature passed to both Groq and Gemini APIs (default: 0.0).",
    )
    parser.add_argument(
        "--top-p",
        type=float,
        default=1.0,
        help="Nucleus sampling top_p parameter (default: 1.0).",
    )
    parser.add_argument(
        "--max-tokens",
        type=int,
        default=None,
        help="Override maximum output tokens (default: model-specific).",
    )
    parser.add_argument(
        "--seed",
        type=int,
        default=None,
        help="Optional integer seed passed to the API (omitted by default to observe natural variance at temperature=0).",
    )
    parser.add_argument(
        "--model-override",
        action="append",
        default=[],
        metavar="SLUG=API_ID",
        help="Override the API model ID for a slug (e.g., gemini-3.8-flash=gemini-3.6-flash).",
    )
    parser.add_argument(
        "--context-mode",
        choices=CONTEXT_MODES,
        default="compact",
        help="Repository context mode: 'compact' per-feature context (default, fits 8k TPM) or 'full' contexto.txt.",
    )
    parser.add_argument(
        "--context",
        type=Path,
        default=DEFAULT_CONTEXT_FILE,
        help="Path to the full GitIngest repository context file (default: contexto.txt).",
    )
    parser.add_argument(
        "--contexts-dir",
        type=Path,
        default=CONTEXTS_DIR,
        help="Directory storing compact per-feature contexts (default: experiment/contexts).",
    )
    parser.add_argument(
        "--prompts-dir",
        type=Path,
        default=PROMPTS_DIR,
        help="Directory containing standardized prompt files (default: experiment/prompts).",
    )
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=RESULTS_DIR,
        help="Directory where outputs, extracted .spec.ts files, and metadata are saved (default: experiment/results).",
    )
    parser.add_argument(
        "--delay",
        type=float,
        default=3.0,
        help="Delay in seconds between consecutive API calls to respect rate limits (default: 3.0).",
    )
    parser.add_argument(
        "--max-retries",
        type=int,
        default=4,
        help="Maximum retry attempts with exponential backoff on rate-limit/transient errors (default: 4).",
    )
    parser.add_argument(
        "--resume",
        action="store_true",
        help="Skip (strategy, model, run, spec) jobs that already have a successful meta.json.",
    )
    parser.add_argument(
        "--materialize-prompts",
        action="store_true",
        help="(Re)generate all standardized prompt files under --prompts-dir before running.",
    )
    parser.add_argument(
        "--materialize-contexts",
        action="store_true",
        help="(Re)generate all compact per-feature context files under --contexts-dir before running.",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Validate configuration, contexts, and prompts and print the planned calls without invoking APIs.",
    )
    return parser


def is_already_completed(meta_path: Path) -> bool:
    if not meta_path.exists():
        return False
    try:
        data = json.loads(meta_path.read_text(encoding="utf-8"))
        return data.get("status") == "ok"
    except (json.JSONDecodeError, OSError):
        return False


def append_manifest(manifest_path: Path, record: Dict[str, Any]) -> None:
    manifest_path.parent.mkdir(parents=True, exist_ok=True)
    with manifest_path.open("a", encoding="utf-8", newline="\n") as fh:
        fh.write(json.dumps(record, ensure_ascii=False) + "\n")


def main(argv: Optional[List[str]] = None) -> int:
    load_dotenv_if_available()
    parser = build_parser()
    args = parser.parse_args(argv)

    if args.runs < 1:
        parser.error("--runs must be >= 1")

    if args.materialize_prompts:
        counts = materialize_prompts(args.prompts_dir)
        print(f"Materialized prompts in {args.prompts_dir}: {counts}")

    if not args.context.exists():
        print(f"ERROR: Source context file not found: {args.context}", file=sys.stderr)
        return 1

    if args.context_mode == "compact":
        missing_compact = any(
            not (args.contexts_dir / f"{spec_id}.txt").exists() for spec_id in args.specs
        )
        if args.materialize_contexts or missing_compact:
            sizes = materialize_compact_contexts(args.context, args.contexts_dir)
            print(f"Materialized compact contexts in {args.contexts_dir}:")
            for sid, sz in sizes.items():
                print(f"  - {sid:18s}: {sz:6,d} chars (~{sz // 4:,d} tokens)")

    # Load contexts per spec
    contexts_cache: Dict[str, tuple[str, str, str]] = {}
    if args.context_mode == "full":
        full_ctx = args.context.read_text(encoding="utf-8")
        full_sha = sha256_text(full_ctx)
        for spec_id in args.specs:
            contexts_cache[spec_id] = (full_ctx, portable_path(args.context), full_sha)
    else:
        for spec_id in args.specs:
            ctx_path = args.contexts_dir / f"{spec_id}.txt"
            ctx_text = load_compact_context(spec_id, args.contexts_dir)
            contexts_cache[spec_id] = (ctx_text, portable_path(ctx_path), sha256_text(ctx_text))

    overrides = parse_model_overrides(args.model_override)

    # Validate all required prompt files exist before spending API tokens
    prompts_cache: Dict[tuple[str, str], str] = {}
    for strategy in args.strategies:
        for spec_id in args.specs:
            prompts_cache[(strategy, spec_id)] = load_prompt(strategy, spec_id, args.prompts_dir)

    selected_models: List[ModelSpec] = [MODEL_BY_SLUG[slug] for slug in args.models]
    total_jobs = len(args.strategies) * len(selected_models) * args.runs * len(args.specs)

    print("=== Standardized Experiment Plan ===")
    print(f"Context mode   : {args.context_mode}")
    for spec_id in args.specs:
        c_text, c_path, c_sha = contexts_cache[spec_id]
        print(f"  ctx[{spec_id:17s}]: {len(c_text):6,d} chars (~{len(c_text)//4:5,d} tok, sha256={c_sha[:10]}...)")
    print(f"Strategies     : {', '.join(args.strategies)}")
    print(f"Models         : {', '.join(f'{m.slug} ({overrides.get(m.slug, m.api_model)})' for m in selected_models)}")
    print(f"Specs          : {', '.join(args.specs)}")
    print(f"Runs per pair  : {args.runs}")
    print(f"Decoding       : temperature={args.temperature}, top_p={args.top_p}, seed={args.seed}")
    print(f"Total API calls: {total_jobs}")
    print(f"Output dir     : {args.output_dir}")

    if args.dry_run:
        print("\n[DRY-RUN] Validation succeeded. No API calls were executed.")
        return 0

    needed_providers = {m.provider for m in selected_models}
    providers: Dict[str, Any] = {}
    if "groq" in needed_providers:
        providers["groq"] = GroqProvider()
    if "gemini" in needed_providers:
        providers["gemini"] = GeminiProvider()

    manifest_path = args.output_dir / "run_manifest.jsonl"
    completed = 0
    skipped = 0
    failed = 0
    job_idx = 0

    for strategy in args.strategies:
        for model in selected_models:
            api_model = overrides.get(model.slug, model.api_model)
            max_tokens = args.max_tokens if args.max_tokens is not None else model.default_max_tokens
            provider = providers[model.provider]

            for run_num in range(1, args.runs + 1):
                run_dir = args.output_dir / strategy / model.slug / f"run_{run_num}"
                run_dir.mkdir(parents=True, exist_ok=True)

                for spec_id in args.specs:
                    job_idx += 1
                    spec = SPEC_BY_ID[spec_id]
                    system_context, context_file_str, context_sha256 = contexts_cache[spec_id]
                    user_prompt = prompts_cache[(strategy, spec_id)]
                    prompt_sha256 = sha256_text(user_prompt)

                    raw_path = run_dir / f"{spec_id}.raw.txt"
                    spec_path = run_dir / spec.spec_filename
                    meta_path = run_dir / f"{spec_id}.meta.json"

                    if args.resume and is_already_completed(meta_path):
                        skipped += 1
                        print(f"[{job_idx}/{total_jobs}] SKIP {strategy} | {model.slug} | run_{run_num} | {spec_id}")
                        continue

                    print(f"[{job_idx}/{total_jobs}] RUN  {strategy} | {model.slug} ({api_model}) | run_{run_num} | {spec_id}")
                    base_meta: Dict[str, Any] = {
                        "strategy": strategy,
                        "model_slug": model.slug,
                        "model_display_name": model.display_name,
                        "model_architecture": model.architecture,
                        "provider": model.provider,
                        "api_model_requested": api_model,
                        "spec_id": spec_id,
                        "spec_filename": spec.spec_filename,
                        "run": run_num,
                        "decoding": {
                            "temperature": args.temperature,
                            "top_p": args.top_p,
                            "max_tokens": max_tokens,
                            "seed": args.seed,
                        },
                        "context_mode": args.context_mode,
                        "context_file": context_file_str,
                        "context_chars": len(system_context),
                        "context_sha256": context_sha256,
                        "prompt_sha256": prompt_sha256,
                    }

                    try:
                        result = provider.generate(
                            api_model=api_model,
                            system_context=system_context,
                            user_prompt=user_prompt,
                            temperature=args.temperature,
                            top_p=args.top_p,
                            max_tokens=max_tokens,
                            seed=args.seed,
                            max_retries=args.max_retries,
                        )
                        extraction = extract_typescript_code(result.raw_text)

                        raw_content = result.raw_text
                        if result.reasoning_text:
                            raw_content = (
                                "=== MODEL REASONING ===\n"
                                f"{result.reasoning_text}\n\n"
                                "=== MODEL RESPONSE ===\n"
                                f"{result.raw_text}"
                            )
                        raw_path.write_text(raw_content, encoding="utf-8", newline="\n")
                        spec_path.write_text(extraction.code + "\n", encoding="utf-8", newline="\n")

                        meta = {
                            **base_meta,
                            "status": "ok",
                            "generation": result.to_metadata(),
                            "extraction": extraction.to_diagnostics(),
                            "artifacts": {
                                "raw_file": raw_path.relative_to(args.output_dir).as_posix(),
                                "spec_file": spec_path.relative_to(args.output_dir).as_posix(),
                            },
                        }
                        meta_path.write_text(json.dumps(meta, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
                        append_manifest(manifest_path, meta)
                        completed += 1
                        print(
                            f"    -> OK ({result.latency_seconds:.1f}s, "
                            f"in={result.prompt_tokens}, out={result.completion_tokens}, "
                            f"it={extraction.it_count}, unclosed={extraction.unclosed_fence})"
                        )
                    except Exception as exc:
                        failed += 1
                        err_meta = {
                            **base_meta,
                            "status": "error",
                            "error_type": type(exc).__name__,
                            "error_message": str(exc),
                            "timestamp_utc": datetime.now(timezone.utc).isoformat(),
                        }
                        meta_path.write_text(json.dumps(err_meta, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
                        append_manifest(manifest_path, err_meta)
                        print(f"    -> ERROR ({type(exc).__name__}): {exc}", file=sys.stderr)

                    if args.delay > 0 and job_idx < total_jobs:
                        time.sleep(args.delay)

    print("\n=== Execution Summary ===")
    print(f"Completed: {completed} | Skipped: {skipped} | Failed: {failed} | Total planned: {total_jobs}")
    return 0 if failed == 0 else 2


if __name__ == "__main__":
    raise SystemExit(main())
