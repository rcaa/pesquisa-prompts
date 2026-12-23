"""Unit and integration tests for standardized prompts, compact contexts, extraction, and CLI."""

from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

import main as runner_main
from experiment.config import DEFAULT_CONTEXT_FILE, SPECS, STRATEGIES
from experiment.context_builder import materialize_compact_contexts
from experiment.extract import extract_typescript_code
from experiment.prompt_builder import build_base_task, materialize_prompts, render_prompt
from experiment.providers import (
    DailyQuotaExhaustedError,
    GeminiProvider,
    GenerationResult,
    GroqProvider,
    _with_retries,
    parse_retry_after_seconds,
)


class TestPromptStandardization(unittest.TestCase):
    def test_all_strategies_share_exact_base_task(self) -> None:
        for spec in SPECS:
            base = build_base_task(spec)
            for strategy in STRATEGIES:
                prompt = render_prompt(strategy, spec)
                self.assertIn(base, prompt, f"Base task mismatch in {strategy}/{spec.spec_id}")

    def test_no_legacy_leakage_or_vague_directives(self) -> None:
        forbidden = [
            "BE THOROUGH",
            "SEJA MINUCIOSO",
            "CENÁRIOS OBRIGATÓRIOS",
            "Lista dos 6 testes",
            "Dinero",
            "Template literals",
            "Sushi dinner",
        ]
        for spec in SPECS:
            for strategy in STRATEGIES:
                prompt = render_prompt(strategy, spec)
                for token in forbidden:
                    self.assertNotIn(token, prompt, f"Forbidden token '{token}' found in {strategy}/{spec.spec_id}")

    def test_few_shot_examples_are_domain_external(self) -> None:
        from experiment.prompt_builder import FEW_SHOT_EXAMPLES

        rwa_terms = ["bankaccounts", "getBySel", "loginByXstate", "loginByApi", "transaction-item", "Sushi dinner"]
        for term in rwa_terms:
            self.assertNotIn(term, FEW_SHOT_EXAMPLES)
        self.assertIn("cy.server()", FEW_SHOT_EXAMPLES)
        self.assertIn("cy.route(", FEW_SHOT_EXAMPLES)

    def test_materialize_prompts_creates_21_files(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            counts = materialize_prompts(Path(tmp))
            self.assertEqual(counts, {"zero-shot": 7, "cot": 7, "few-shot": 7})
            files = list(Path(tmp).rglob("*.txt"))
            self.assertEqual(len(files), 21)


class TestCompactContextBuilder(unittest.TestCase):
    def test_compact_contexts_fit_budget_and_preserve_cypress_core(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            sizes = materialize_compact_contexts(DEFAULT_CONTEXT_FILE, Path(tmp))
            self.assertEqual(len(sizes), 7)
            for spec_id, char_count in sizes.items():
                # Must stay comfortably below Groq 8,000 TPM limit (~32k chars ceiling)
                self.assertLess(char_count, 29000, f"Compact context too large for {spec_id}: {char_count} chars")
                text = (Path(tmp) / f"{spec_id}.txt").read_text(encoding="utf-8")
                self.assertIn('"cypress": "5.4.0"', text)
                self.assertIn("cypress/support/commands.ts", text)
                self.assertNotIn("Sushi dinner", text)


class TestExtraction(unittest.TestCase):
    def test_extracts_final_typescript_block_after_cot_reasoning(self) -> None:
        raw = (
            "Step 1: Inspect commands.ts.\n"
            "```bash\nyarn test\n```\n"
            "Step 2: Final test file:\n"
            "```typescript\n"
            "import 'fake-pkg';\n"
            "describe('Auth', () => {\n"
            "  it('logs in', () => {\n"
            "    cy.server();\n"
            "    cy.route('POST', '/login').as('login');\n"
            "  });\n"
            "  it('logs out', () => {});\n"
            "});\n"
            "```\n"
        )
        res = extract_typescript_code(raw)
        self.assertTrue(res.had_code_fence)
        self.assertFalse(res.unclosed_fence)
        self.assertEqual(res.it_count, 2)
        self.assertEqual(res.describe_count, 1)
        self.assertEqual(res.cy_intercept_count, 0)
        self.assertEqual(res.cy_server_route_count, 2)
        self.assertEqual(res.imports, ["fake-pkg"])
        self.assertTrue(res.code.startswith("import 'fake-pkg';"))

    def test_detects_unclosed_fence_and_intercept(self) -> None:
        raw = "```ts\ndescribe('X', () => {\n  it('a', async () => {\n    cy.intercept('GET', '/u');\n"
        res = extract_typescript_code(raw)
        self.assertTrue(res.unclosed_fence)
        self.assertEqual(res.cy_intercept_count, 1)
        self.assertEqual(res.async_await_count, 1)


class TestCliDryRun(unittest.TestCase):
    def test_cli_dry_run_compact_succeeds(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            pdir = Path(tmp) / "prompts"
            cdir = Path(tmp) / "contexts"
            odir = Path(tmp) / "results"
            rc = runner_main.main(
                [
                    "--materialize-prompts",
                    "--materialize-contexts",
                    "--context-mode",
                    "compact",
                    "--prompts-dir",
                    str(pdir),
                    "--contexts-dir",
                    str(cdir),
                    "--output-dir",
                    str(odir),
                    "--runs",
                    "3",
                    "--dry-run",
                ]
            )
            self.assertEqual(rc, 0)


class TestEndToEndMockedPipeline(unittest.TestCase):
    def _fake_result(self, provider: str, model: str, code_body: str) -> GenerationResult:
        return GenerationResult(
            raw_text=f"Reasoning...\n```typescript\n{code_body}\n```\n",
            reasoning_text="Internal thought trace" if provider == "groq" else None,
            provider=provider,
            api_model_requested=model,
            api_model_resolved=f"{model}-2026-12",
            system_fingerprint="fp_test_123" if provider == "groq" else None,
            finish_reason="stop",
            prompt_tokens=4800,
            completion_tokens=420,
            reasoning_tokens=100 if provider == "gemini" else None,
            total_tokens=5220,
            latency_seconds=1.23,
            timestamp_utc="2026-12-22T20:00:00+00:00",
            sdk_version="test-sdk",
        )

    def test_full_batch_writes_artifacts_manifest_and_resumes(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            pdir = Path(tmp) / "prompts"
            cdir = Path(tmp) / "contexts"
            odir = Path(tmp) / "results"
            materialize_prompts(pdir)
            materialize_compact_contexts(DEFAULT_CONTEXT_FILE, cdir)

            fake_groq = MagicMock()
            fake_groq.generate.side_effect = lambda **kw: self._fake_result(
                "groq",
                kw["api_model"],
                "describe('Auth', () => { it('signs in', () => { cy.server(); }); });",
            )
            fake_gemini = MagicMock()
            fake_gemini.generate.side_effect = lambda **kw: self._fake_result(
                "gemini",
                kw["api_model"],
                "describe('Auth', () => { it('signs up', () => { cy.route('POST', '/users'); }); });",
            )

            with patch.object(runner_main, "GroqProvider", return_value=fake_groq), patch.object(
                runner_main, "GeminiProvider", return_value=fake_gemini
            ):
                rc1 = runner_main.main(
                    [
                        "--strategies",
                        "zero-shot",
                        "cot",
                        "--models",
                        "gpt-oss-20b",
                        "gemini-3.6-flash",
                        "--specs",
                        "auth",
                        "--runs",
                        "2",
                        "--temperature",
                        "0.0",
                        "--delay",
                        "0",
                        "--context-mode",
                        "compact",
                        "--prompts-dir",
                        str(pdir),
                        "--contexts-dir",
                        str(cdir),
                        "--output-dir",
                        str(odir),
                    ]
                )
                self.assertEqual(rc1, 0)
                self.assertEqual(fake_groq.generate.call_count, 4)
                self.assertEqual(fake_gemini.generate.call_count, 4)

                meta_path = odir / "cot" / "gpt-oss-20b" / "run_1" / "auth.meta.json"
                meta = json.loads(meta_path.read_text(encoding="utf-8"))
                self.assertEqual(meta["status"], "ok")
                self.assertEqual(meta["context_mode"], "compact")
                self.assertEqual(meta["decoding"]["temperature"], 0.0)

                rc2 = runner_main.main(
                    [
                        "--strategies",
                        "zero-shot",
                        "cot",
                        "--models",
                        "gpt-oss-20b",
                        "gemini-3.6-flash",
                        "--specs",
                        "auth",
                        "--runs",
                        "2",
                        "--delay",
                        "0",
                        "--resume",
                        "--context-mode",
                        "compact",
                        "--prompts-dir",
                        str(pdir),
                        "--contexts-dir",
                        str(cdir),
                        "--output-dir",
                        str(odir),
                    ]
                )
                self.assertEqual(rc2, 0)
                self.assertEqual(fake_groq.generate.call_count, 4)
                self.assertEqual(fake_gemini.generate.call_count, 4)

    def test_provider_sdks_pass_temperature_zero(self) -> None:
        with patch("groq.Groq") as mock_groq_cls:
            mock_client = MagicMock()
            mock_groq_cls.return_value = mock_client
            mock_client.chat.completions.create.return_value = SimpleNamespace(
                model="openai/gpt-oss-20b",
                system_fingerprint="fp_1",
                choices=[
                    SimpleNamespace(
                        message=SimpleNamespace(content="```ts\nit('ok', () => {});\n```", reasoning=None),
                        finish_reason="stop",
                    )
                ],
                usage=SimpleNamespace(prompt_tokens=10, completion_tokens=5, total_tokens=15),
            )
            prov = GroqProvider(api_key="test-key")
            res = prov.generate(
                api_model="openai/gpt-oss-20b",
                system_context="CTX",
                user_prompt="PROMPT",
                temperature=0.0,
            )
            self.assertEqual(res.api_model_resolved, "openai/gpt-oss-20b")
            _, kwargs = mock_client.chat.completions.create.call_args
            self.assertEqual(kwargs["temperature"], 0.0)

        with patch("google.genai.Client") as mock_gem_cls:
            mock_client = MagicMock()
            mock_gem_cls.return_value = mock_client
            mock_client.models.generate_content.return_value = SimpleNamespace(
                text="```ts\nit('ok', () => {});\n```",
                model_version="gemini-3.6-flash",
                candidates=[SimpleNamespace(finish_reason="STOP")],
                usage_metadata=SimpleNamespace(
                    prompt_token_count=10,
                    candidates_token_count=5,
                    thoughts_token_count=2,
                    total_token_count=17,
                ),
            )
            prov = GeminiProvider(api_key="test-key")
            res = prov.generate(
                api_model="gemini-3.6-flash",
                system_context="CTX",
                user_prompt="PROMPT",
                temperature=0.0,
            )
            self.assertEqual(res.api_model_resolved, "gemini-3.6-flash")
            _, kwargs = mock_client.models.generate_content.call_args
            self.assertEqual(kwargs["config"].temperature, 0.0)


class TestRateLimitingAndPacing(unittest.TestCase):
    def test_parse_retry_after_from_groq_gemini_and_headers(self) -> None:
        self.assertAlmostEqual(
            parse_retry_after_seconds(RuntimeError("Rate limit reached. Please try again in 47.2s.")),
            47.2,
        )
        self.assertAlmostEqual(
            parse_retry_after_seconds(RuntimeError("Please try again in 2m15.5s")),
            135.5,
        )
        self.assertAlmostEqual(
            parse_retry_after_seconds(RuntimeError("Please try again in 850ms")),
            0.85,
        )
        self.assertAlmostEqual(
            parse_retry_after_seconds(RuntimeError("RESOURCE_EXHAUSTED: Please retry in 32.4s.")),
            32.4,
        )
        header_exc = RuntimeError("429 Too Many Requests")
        header_exc.response = SimpleNamespace(headers={"Retry-After": "60"})
        self.assertAlmostEqual(parse_retry_after_seconds(header_exc), 60.0)
        self.assertIsNone(parse_retry_after_seconds(RuntimeError("Unknown syntax error")))

    def test_with_retries_uses_retry_after_and_flags_daily_quota(self) -> None:
        sleeps = []
        calls = {"n": 0}

        def flaky() -> str:
            calls["n"] += 1
            if calls["n"] == 1:
                raise RuntimeError("429 Rate limit reached. Please try again in 12.5s.")
            return "ok"

        with patch("experiment.providers.time.sleep", side_effect=sleeps.append):
            out = _with_retries(flaky, max_retries=3, max_retry_wait=120.0, retry_margin=2.0)
        self.assertEqual(out, "ok")
        self.assertEqual(sleeps, [14.5])

        # Daily quota (TPD) or excessive wait raises DailyQuotaExhaustedError immediately without sleeping
        sleeps.clear()
        with patch("experiment.providers.time.sleep", side_effect=sleeps.append):
            with self.assertRaises(DailyQuotaExhaustedError):
                _with_retries(
                    lambda: (_ for _ in ()).throw(
                        RuntimeError("429 Limit reached for tokens per day (TPD). Please try again in 2h10m.")
                    ),
                    max_retries=5,
                    max_retry_wait=300.0,
                )
        self.assertEqual(sleeps, [])

        # Depleted prepay credits (HTTP 402) must also fail fast without retrying
        sleeps.clear()
        with patch("experiment.providers.time.sleep", side_effect=sleeps.append):
            with self.assertRaises(DailyQuotaExhaustedError):
                _with_retries(
                    lambda: (_ for _ in ()).throw(
                        RuntimeError("402 RESOURCE_EXHAUSTED: Your prepayment credits are depleted.")
                    ),
                    max_retries=5,
                    max_retry_wait=300.0,
                )
        self.assertEqual(sleeps, [])

    def test_rate_limiter_per_model_and_per_provider(self) -> None:
        now = {"t": 100.0}
        sleeps = []

        def fake_clock() -> float:
            return now["t"]

        def fake_sleep(sec: float) -> None:
            sleeps.append(round(sec, 2))
            now["t"] += sec

        limiter = runner_main.RateLimiter(
            {"groq": 70.0, "gemini": 15.0},
            scope="model",
            clock_fn=fake_clock,
            sleep_fn=fake_sleep,
        )
        # First call per model does not sleep
        self.assertEqual(limiter.wait_if_needed("groq", "gpt-oss-20b"), 0.0)
        limiter.mark_done("groq", "gpt-oss-20b")
        # Different Groq model in 'model' scope does not sleep
        self.assertEqual(limiter.wait_if_needed("groq", "gpt-oss-120b"), 0.0)
        limiter.mark_done("groq", "gpt-oss-120b")
        # 20s later, same model sleeps remaining 50s
        now["t"] += 20.0
        waited = limiter.wait_if_needed("groq", "gpt-oss-20b")
        self.assertAlmostEqual(waited, 50.0)
        self.assertEqual(sleeps, [50.0])

        # Provider scope blocks across models of the same provider
        sleeps.clear()
        prov_limiter = runner_main.RateLimiter(
            {"groq": 70.0},
            scope="provider",
            clock_fn=fake_clock,
            sleep_fn=fake_sleep,
        )
        prov_limiter.mark_done("groq", "gpt-oss-20b")
        now["t"] += 10.0
        waited2 = prov_limiter.wait_if_needed("groq", "gpt-oss-120b")
        self.assertAlmostEqual(waited2, 60.0)

    def test_interleaved_job_schedule_rotates_models(self) -> None:
        models = [runner_main.MODEL_BY_SLUG["gemini-3.6-flash"], runner_main.MODEL_BY_SLUG["gpt-oss-20b"]]
        jobs = runner_main.build_job_schedule(
            ["zero-shot"],
            models,
            runs=1,
            specs=["auth", "bankaccounts"],
            interleave_models=True,
        )
        slugs = [m.slug for _, m, _, _ in jobs]
        self.assertEqual(slugs, ["gemini-3.6-flash", "gpt-oss-20b", "gemini-3.6-flash", "gpt-oss-20b"])

    def test_rate_safe_defers_quota_exhausted_model_and_continues_others(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            pdir = Path(tmp) / "prompts"
            cdir = Path(tmp) / "contexts"
            odir = Path(tmp) / "results"
            materialize_prompts(pdir)
            materialize_compact_contexts(DEFAULT_CONTEXT_FILE, cdir)

            fake_groq = MagicMock()
            fake_groq.generate.side_effect = DailyQuotaExhaustedError("TPD exhausted", retry_after_seconds=3600.0)

            fake_gemini = MagicMock()
            fake_gemini.generate.side_effect = lambda **kw: TestEndToEndMockedPipeline()._fake_result(
                "gemini",
                kw["api_model"],
                "describe('Suite', () => { it('ok', () => { cy.visit('/'); }); });",
            )

            with patch.object(runner_main, "GroqProvider", return_value=fake_groq), patch.object(
                runner_main, "GeminiProvider", return_value=fake_gemini
            ), patch("main.time.sleep"):
                rc = runner_main.main(
                    [
                        "--rate-safe",
                        "--strategies",
                        "zero-shot",
                        "--models",
                        "gpt-oss-20b",
                        "gemini-3.6-flash",
                        "--specs",
                        "auth",
                        "bankaccounts",
                        "--runs",
                        "1",
                        "--prompts-dir",
                        str(pdir),
                        "--contexts-dir",
                        str(cdir),
                        "--output-dir",
                        str(odir),
                    ]
                )
                # Exit code 2 signals deferred/incomplete jobs; Gemini completed both specs, Groq stopped after first quota error
                self.assertEqual(rc, 2)
                self.assertEqual(fake_groq.generate.call_count, 1)
                self.assertEqual(fake_gemini.generate.call_count, 2)

                groq_meta = json.loads((odir / "zero-shot" / "gpt-oss-20b" / "run_1" / "auth.meta.json").read_text(encoding="utf-8"))
                self.assertEqual(groq_meta["status"], "quota_exhausted")
                self.assertFalse(runner_main.is_already_completed(odir / "zero-shot" / "gpt-oss-20b" / "run_1" / "auth.meta.json"))


if __name__ == "__main__":
    unittest.main()
