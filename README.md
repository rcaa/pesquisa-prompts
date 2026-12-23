# LLM-Based Acceptance Test Generation with Cypress — Replication Package

This repository contains the experimental pipeline, prompts, contexts, containerized evaluation harness, blinded readability protocol, and benchmark artifacts for our empirical study evaluating Large Language Models (LLMs) on acceptance test generation for the **Cypress Real World App (RWA, Cypress 5.4.0)** across **Zero-Shot**, isolated **Chain-of-Thought (CoT)**, and domain-external **Few-Shot** prompting strategies.

---

## Repository Structure

```text
.
├── main.py                         # Standardized multi-provider test generation CLI (Groq + Gemini)
├── evaluate.py                     # 4-level executability + nyc coverage evaluation CLI
├── readability.py                  # Blinded readability pack generator & Cohen's kappa CLI
├── requirements.txt                # Python SDK dependencies
├── .env.example                    # Environment variable template (API keys)
├── contexto.txt                    # Full GitIngest RWA snapshot (human UI specs excluded)
├── docker/
│   ├── Dockerfile.rwa              # Reproducible Cypress 5.4.0 + Node 12 + Packt RWA container
│   └── run_eval.js                 # In-container 4-level Cypress & cumulative nyc evaluator
├── experiment/
│   ├── config.py                   # Active models, 7 RWA feature specs, and experiment constants
│   ├── prompt_builder.py           # Symmetric English Zero-Shot / CoT / Few-Shot prompt builder
│   ├── context_builder.py          # Deterministic leak-free compact per-feature context slicer
│   ├── extract.py                  # TypeScript code-block extractor & static anti-pattern diagnostics
│   ├── providers.py                # GroqCloud & Google Gemini API clients (temperature=0.0, retries)
│   ├── evaluator.py                # Host-side static checker, Docker runner, and CSV aggregator
│   ├── readability.py              # Blinded pack generator & unweighted/weighted Cohen's kappa
│   ├── prompts/                    # Materialized 21 English prompts (zero-shot, cot, few-shot)
│   ├── contexts/                   # Materialized 7 compact per-feature contexts
│   ├── benchmarks/                 # Verified Docker floor & human baseline reference JSONs
│   └── readability/PROTOCOL.md     # 1–5 Likert rubric, blinding, and adjudication protocol
├── tests/                          # Unit test suite (pipeline, evaluator, readability/kappa)
├── PROMPTS/                        # Archived exploratory v1 prompts (Portuguese)
└── RESULTADOS/                     # Archived exploratory v1 raw LLM outputs
```

> **Note on Legacy Artifacts:** `PROMPTS/` and `RESULTADOS/` preserve the original exploratory study outputs for historical traceability (with personal paths/names sanitized). All standardized replication scripts and protocols live in the root CLIs and `experiment/` + `docker/`.

---

## Evaluated Models & Decoding Controls

All API calls enforce **`temperature=0.0`** and **`top_p=1.0`**, record resolved model IDs, token usage, latency, SHA-256 hashes of prompts/contexts, and support repeated executions (`--runs 3` by default) to quantify residual stochastic variance.

| Slug | Provider | API Model ID | Family / Architecture |
| :--- | :--- | :--- | :--- |
| `gemini-3.1-flash-lite` | Google Gemini API | `gemini-3.1-flash-lite` | Proprietary (lightweight Flash, gen 3.1) |
| `gemini-3.8-flash` | Google Gemini API | `gemini-3.8-flash` | Proprietary (flagship Flash reasoning) |
| `gemini-3.6-flash` | Google Gemini API | `gemini-3.6-flash` | Proprietary (standard Flash) |
| `gemini-3.5-flash-lite` | Google Gemini API | `gemini-3.5-flash-lite` | Proprietary (lightweight Flash) |
| `gpt-oss-120b` | GroqCloud API | `openai/gpt-oss-120b` | Open-weight MoE (120B reasoning) |
| `gpt-oss-20b` | GroqCloud API | `openai/gpt-oss-20b` | Open-weight MoE (20B reasoning, `reasoning_effort=low`) |

---

## Quickstart

### 1. Install Dependencies & Configure API Keys

```bash
pip install -r requirements.txt
cp .env.example .env
# Edit .env and set GROQ_API_KEY and GEMINI_API_KEY
```

### 2. Validate Setup & Run Unit Tests

```bash
python -m unittest discover -s tests -v
python main.py --dry-run
```

### 3. Generate Cypress Acceptance Tests (`main.py`)

```bash
# Recommended rate-safe full experiment (378 calls):
# Sets groq=70s, gemini=15s per-model cooldowns, round-robin model interleaving,
# Retry-After parsing (up to 8 retries), automatic daily-quota deferral, and --resume.
python main.py --rate-safe --context-mode compact --runs 3

# Extra-conservative provider-level cooldown (or run providers separately)
python main.py --rate-safe --cooldown-scope provider --runs 3
python main.py --models gemini-3.8-flash gemini-3.6-flash gemini-3.5-flash-lite gemini-3.1-flash-lite --gemini-delay 15 --interleave-models --runs 3 --resume
python main.py --models gpt-oss-120b gpt-oss-20b --groq-delay 70 --interleave-models --runs 3 --resume
```

Outputs are written per run under `experiment/results/<strategy>/<model>/run_<k>/` (`*.raw.txt`, `*.spec.ts`, `*.meta.json`) alongside a consolidated `run_manifest.jsonl`.

### 4. Evaluate Executability (4 Levels) & `nyc` Coverage (`evaluate.py`)

Requires Docker Desktop (or Docker Engine). First build the reproducible Cypress 5.4.0 + Packt RWA image:

```bash
docker build -f docker/Dockerfile.rwa -t rwa-cypress-eval:5.4.0 .
```

Run reference benchmarks and evaluate generated suites:

```bash
# Offline static L1/L2/L4 pre-check (no Docker required)
python evaluate.py --results-dir experiment/results --mode static

# Verified bootstrap floor (0 real tests) and human baseline (53 tests, retries=0)
python evaluate.py --results-dir experiment/results --mode floor
python evaluate.py --results-dir experiment/results --mode baseline

# Full Docker Cypress 5.4.0 execution + cumulative nyc coverage
python evaluate.py --results-dir experiment/results --mode docker --resume
```

#### Verified Docker Reference Benchmarks (`experiment/benchmarks/`)

The Packt RWA `yarn start:ci` test environment instruments **both frontend (574 lines) and backend (608 lines)** for a total of **1,182 lines** (1,277 statements, 395 functions, 460 branches):

| Benchmark | Passing Tests (`retries=0`) | Statements | Branches | Functions | Lines |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Bootstrap Floor** (`eval_floor.json`) | 1/1 trivial (`cy.visit("/")`, L4=0) | 35.32% | 5.87% | 5.57% | 37.65% |
| **Human Baseline** (`eval_baseline.json`) | **53/53** (all 7 UI specs) | **93.97%** | **90.65%** | **91.14%** | **94.75%** |

### 5. Statistical Analysis & LaTeX Tables (`analyze.py`)

Compute mean $\pm$ SD across repeated runs, paired Wilcoxon signed-rank tests with Holm–Bonferroni correction, Cliff's $\delta$ effect sizes, Friedman tests + Kendall's $W$, failure-mode taxonomy, and export ready-to-paste OUP *The Computer Journal* LaTeX tables:

```bash
python analyze.py --results-dir experiment/results --out-dir experiment/analysis
```

Outputs `summary_by_model_strategy.csv`, `pairwise_statistics.csv`, `friedman_statistics.csv`, `failure_taxonomy.csv`, `analysis_report.json`, and `latex_tables.tex`.

### 6. Blinded Readability Evaluation & Cohen's $\kappa$ (`readability.py`)

See [experiment/readability/PROTOCOL.md](experiment/readability/PROTOCOL.md) for the full 1–5 rubric and adjudication workflow:

```bash
# 1. Generate randomized anonymized specs + independent rater CSVs
python readability.py generate-pack \
  --results-dir experiment/results \
  --output-dir experiment/readability/pack \
  --seed 42

# 2. Compute exact/within-1 agreement, unweighted/linear/quadratic Cohen's kappa, and unblinded summary
python readability.py score \
  --rater1 experiment/readability/pack/rater1_scores.csv \
  --rater2 experiment/readability/pack/rater2_scores.csv \
  --key experiment/readability/pack/blind_key.csv \
  --out-dir experiment/readability/report
```
