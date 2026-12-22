"""Host-side evaluator orchestrating static pre-checks, Docker Cypress 5.4.0 execution, and aggregation."""

from __future__ import annotations

import csv
import json
import math
import re
import subprocess
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from .config import DEFAULT_CONTEXT_FILE, REPO_ROOT
from .context_builder import parse_gitingest_context
from .extract import extract_typescript_code

DOCKER_IMAGE = "rwa-cypress-eval:5.4.0"


@dataclass
class StaticSpecCheck:
    spec_file: str
    it_count: int
    describe_count: int
    level1_syntactic_ok: bool
    syntactic_issues: List[str]
    level2_imports_ok: bool
    unresolved_imports: List[Dict[str, str]]
    has_cy_intercept: bool
    cy_intercept_count: int
    cy_server_route_count: int
    has_async_await: bool
    has_assertions: bool
    has_interactions: bool
    level4_logical_heuristic_ok: bool


def _load_rwa_catalog(context_file: Path = DEFAULT_CONTEXT_FILE) -> Tuple[set[str], set[str]]:
    """Extract installed npm packages and project file paths from contexto.txt."""
    parsed = parse_gitingest_context(context_file)
    pkg = json.loads(parsed["package.json"])
    installed = (
        set(pkg.get("dependencies", {}).keys())
        | set(pkg.get("devDependencies", {}).keys())
        | {"path", "fs", "url", "util", "crypto", "events", "stream"}
    )
    return installed, set(parsed.keys())


def static_check_spec(
    spec_path: Path,
    installed_pkgs: set[str],
    project_files: set[str],
) -> StaticSpecCheck:
    """Offline static pre-check for Levels 1, 2, version-bias detection, and Level 4 heuristics."""
    code = spec_path.read_text(encoding="utf-8", errors="replace")
    ext = extract_typescript_code(code)

    syntactic_issues: List[str] = []
    if not code.strip():
        syntactic_issues.append("empty_file")
    # Basic structural balance check (ignoring strings/comments roughly via token counts)
    stripped = re.sub(r"//.*", "", code)
    stripped = re.sub(r"/\*[\s\S]*?\*/", "", stripped)
    stripped = re.sub(r"'(?:\\.|[^'\\])*'|\"(?:\\.|[^\"\\])*\"|`(?:\\.|[^`\\])*`", "''", stripped)
    if stripped.count("{") != stripped.count("}"):
        syntactic_issues.append(f"unbalanced_braces({stripped.count('{')} vs {stripped.count('}')})")
    if stripped.count("(") != stripped.count(")"):
        syntactic_issues.append(f"unbalanced_parens({stripped.count('(')} vs {stripped.count(')')})")
    if ext.unclosed_fence:
        syntactic_issues.append("unclosed_markdown_fence")

    # Resolve imports relative to cypress/tests/ui/<spec_file>
    unresolved: List[Dict[str, str]] = []
    spec_virtual_dir = Path("cypress/tests/ui")
    for imp in ext.imports:
        if imp.startswith("."):
            norm = Path(spec_virtual_dir, imp).as_posix()
            # Collapse .. segments
            parts: List[str] = []
            for p in norm.split("/"):
                if p == "..":
                    if parts:
                        parts.pop()
                elif p and p != ".":
                    parts.append(p)
            rel = "/".join(parts)
            candidates = [
                rel,
                f"{rel}.ts",
                f"{rel}.tsx",
                f"{rel}.js",
                f"{rel}.jsx",
                f"{rel}.json",
                f"{rel}/index.ts",
                f"{rel}/index.tsx",
                f"{rel}/index.js",
            ]
            if not any(c in project_files for c in candidates):
                unresolved.append({"import": imp, "reason": "missing_relative_module"})
        else:
            pkg_name = "/".join(imp.split("/")[:2]) if imp.startswith("@") else imp.split("/")[0]
            if pkg_name not in installed_pkgs:
                unresolved.append({"import": imp, "reason": "uninstalled_package"})

    has_assertions = bool(re.search(r"\.(?:should|and)\s*\(|\bexpect\s*\(|\bassert\b", code))
    has_interactions = bool(
        re.search(
            r"\bcy\.(?:visit|get|getBySel|getBySelLike|request|login|loginByApi|loginByXstate|contains|click|type)\b",
            code,
        )
    )

    return StaticSpecCheck(
        spec_file=spec_path.name,
        it_count=ext.it_count,
        describe_count=ext.describe_count,
        level1_syntactic_ok=len(syntactic_issues) == 0,
        syntactic_issues=syntactic_issues,
        level2_imports_ok=len(unresolved) == 0,
        unresolved_imports=unresolved,
        has_cy_intercept=ext.cy_intercept_count > 0,
        cy_intercept_count=ext.cy_intercept_count,
        cy_server_route_count=ext.cy_server_route_count,
        has_async_await=ext.async_await_count > 0,
        has_assertions=has_assertions,
        has_interactions=has_interactions,
        level4_logical_heuristic_ok=has_assertions and has_interactions and ext.it_count > 0,
    )


def evaluate_suite_static(
    run_dir: Path,
    context_file: Path = DEFAULT_CONTEXT_FILE,
) -> Dict[str, Any]:
    installed, project_files = _load_rwa_catalog(context_file)
    spec_files = sorted(run_dir.glob("*.spec.ts"))
    checks = [asdict(static_check_spec(p, installed, project_files)) for p in spec_files]
    total_specs = len(checks)
    l1_pass = sum(1 for c in checks if c["level1_syntactic_ok"])
    l2_pass = sum(1 for c in checks if c["level1_syntactic_ok"] and c["level2_imports_ok"])
    return {
        "mode": "static",
        "run_dir": str(run_dir),
        "specs_count": total_specs,
        "total_it_blocks": sum(c["it_count"] for c in checks),
        "level1_syntactic_pass_specs": l1_pass,
        "level2_imports_pass_specs": l2_pass,
        "specs_with_cy_intercept": sum(1 for c in checks if c["has_cy_intercept"]),
        "specs_with_async_await": sum(1 for c in checks if c["has_async_await"]),
        "specs_logical_heuristic_ok": sum(1 for c in checks if c["level4_logical_heuristic_ok"]),
        "specs": checks,
    }


def docker_is_ready() -> Tuple[bool, str]:
    try:
        res = subprocess.run(
            ["docker", "info", "--format", "{{.ServerVersion}}"],
            capture_output=True,
            text=True,
            timeout=15,
        )
        if res.returncode == 0:
            return True, res.stdout.strip()
        return False, (res.stderr or res.stdout).strip()
    except Exception as exc:
        return False, str(exc)


def build_docker_image(repo_root: Path = REPO_ROOT, image: str = DOCKER_IMAGE) -> None:
    dockerfile = repo_root / "docker" / "Dockerfile.rwa"
    cmd = ["docker", "build", "-f", str(dockerfile), "-t", image, str(repo_root)]
    subprocess.run(cmd, check=True)


def run_docker_eval(
    *,
    mode: str,
    output_file: Path,
    input_dir: Optional[Path] = None,
    keep_retries: bool = False,
    image: str = DOCKER_IMAGE,
) -> Dict[str, Any]:
    output_file.parent.mkdir(parents=True, exist_ok=True)
    cmd = ["docker", "run", "--rm"]
    if input_dir is not None:
        cmd += ["-v", f"{input_dir.resolve()}:/eval/input:ro"]
    cmd += ["-v", f"{output_file.parent.resolve()}:/eval/output"]
    cmd += [image, "--mode", mode, "--output-file", f"/eval/output/{output_file.name}"]
    if keep_retries:
        cmd.append("--keep-retries")
    subprocess.run(cmd, check=True)
    return json.loads(output_file.read_text(encoding="utf-8"))


def mean_std(values: List[float]) -> Tuple[float, float]:
    if not values:
        return 0.0, 0.0
    m = sum(values) / len(values)
    if len(values) < 2:
        return m, 0.0
    var = sum((v - m) ** 2 for v in values) / (len(values) - 1)
    return m, math.sqrt(var)


def aggregate_evaluations(eval_files: List[Path], out_csv: Path) -> List[Dict[str, Any]]:
    """Aggregate per-run eval JSONs into a clean CSV summary with 4-level and coverage metrics."""
    rows: List[Dict[str, Any]] = []
    for ef in sorted(eval_files):
        data = json.loads(ef.read_text(encoding="utf-8"))
        # Expect path: .../<strategy>/<model_slug>/run_<k>/eval.json
        parts = ef.parts
        run_label = parts[-2] if len(parts) >= 2 else ""
        model_slug = parts[-3] if len(parts) >= 3 else ""
        strategy = parts[-4] if len(parts) >= 4 else ""

        if data.get("mode") == "static":
            rows.append(
                {
                    "strategy": strategy,
                    "model": model_slug,
                    "run": run_label,
                    "eval_mode": "static",
                    "specs_count": data["specs_count"],
                    "tests_declared": data["total_it_blocks"],
                    "tests_attempted": "",
                    "l1_syntactic_specs": data["level1_syntactic_pass_specs"],
                    "l2_compilation_specs": data["level2_imports_pass_specs"],
                    "l3_tests_passed": "",
                    "l3_exec_rate_pct": "",
                    "l3_version_mismatch_failures": data["specs_with_cy_intercept"],
                    "l3_genuine_failures": "",
                    "l4_logical_valid_tests": "",
                    "cov_statements_pct": "",
                    "cov_branches_pct": "",
                    "cov_functions_pct": "",
                    "cov_lines_pct": "",
                }
            )
            continue

        specs = data.get("specs", [])
        l1 = sum(1 for s in specs if s["level1_syntactic"]["passed"])
        l2 = sum(1 for s in specs if s["level1_syntactic"]["passed"] and s["level2_compilation"]["passed"])
        t_decl = sum(s["level3_execution"].get("testsDeclared", s["level3_execution"]["testsTotal"]) for s in specs)
        t_att = sum(s["level3_execution"]["testsTotal"] for s in specs)
        t_pass = sum(s["level3_execution"]["testsPassed"] for s in specs)
        v_mis = sum(s["level3_execution"]["versionMismatchFailures"] for s in specs)
        gen_f = sum(s["level3_execution"]["genuineFailures"] for s in specs)
        l4_ok = sum(s["level4_logical"]["testsLogicallyValidHeuristic"] for s in specs)
        cov = data.get("suiteCoverage") or {}
        denom = t_decl if t_decl > 0 else t_att
        rows.append(
            {
                "strategy": strategy,
                "model": model_slug,
                "run": run_label,
                "eval_mode": "docker",
                "specs_count": len(specs),
                "tests_declared": t_decl,
                "tests_attempted": t_att,
                "l1_syntactic_specs": l1,
                "l2_compilation_specs": l2,
                "l3_tests_passed": t_pass,
                "l3_exec_rate_pct": round(100.0 * t_pass / denom, 2) if denom else 0.0,
                "l3_version_mismatch_failures": v_mis,
                "l3_genuine_failures": gen_f,
                "l4_logical_valid_tests": l4_ok,
                "cov_statements_pct": (cov.get("statements") or {}).get("pct", ""),
                "cov_branches_pct": (cov.get("branches") or {}).get("pct", ""),
                "cov_functions_pct": (cov.get("functions") or {}).get("pct", ""),
                "cov_lines_pct": (cov.get("lines") or {}).get("pct", ""),
            }
        )

    out_csv.parent.mkdir(parents=True, exist_ok=True)
    if rows:
        with out_csv.open("w", newline="", encoding="utf-8") as fh:
            writer = csv.DictWriter(fh, fieldnames=list(rows[0].keys()))
            writer.writeheader()
            writer.writerows(rows)
    return rows
