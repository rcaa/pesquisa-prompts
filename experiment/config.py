"""Centralized configuration for the standardized Cypress LLM test generation experiment."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Dict, List, Optional

REPO_ROOT = Path(__file__).resolve().parent.parent
EXPERIMENT_DIR = REPO_ROOT / "experiment"
PROMPTS_DIR = EXPERIMENT_DIR / "prompts"
CONTEXTS_DIR = EXPERIMENT_DIR / "contexts"
RESULTS_DIR = EXPERIMENT_DIR / "results"
DEFAULT_CONTEXT_FILE = REPO_ROOT / "contexto.txt"

STRATEGIES: List[str] = ["zero-shot", "cot", "few-shot"]
CONTEXT_MODES: List[str] = ["compact", "full"]


@dataclass(frozen=True)
class SpecTarget:
    spec_id: str
    spec_filename: str
    feature_title: str
    scope_summary: str


SPECS: List[SpecTarget] = [
    SpecTarget(
        spec_id="auth",
        spec_filename="auth.spec.ts",
        feature_title="Authentication",
        scope_summary="user sign-up, sign-in, session persistence/redirection, sign-out, and authentication form validation/errors",
    ),
    SpecTarget(
        spec_id="bankaccounts",
        spec_filename="bankaccounts.spec.ts",
        feature_title="Bank Accounts",
        scope_summary="listing bank accounts, creating a new bank account, form validation, deleting (soft-deleting) a bank account, and empty/onboarding states",
    ),
    SpecTarget(
        spec_id="new-transaction",
        spec_filename="new-transaction.spec.ts",
        feature_title="New Transaction",
        scope_summary="searching and selecting a contact, submitting payment and request transactions, form validation, and verifying updated balances/transactions",
    ),
    SpecTarget(
        spec_id="notifications",
        spec_filename="notifications.spec.ts",
        feature_title="Notifications",
        scope_summary="viewing unread notifications and badge counts, triggering notifications from user actions (likes, comments, payments), and dismissing notifications",
    ),
    SpecTarget(
        spec_id="transaction-feeds",
        spec_filename="transaction-feeds.spec.ts",
        feature_title="Transaction Feeds",
        scope_summary="browsing public, contacts, and personal transaction feeds, pagination, navigation drawer behavior, and filtering transactions by date range and amount range",
    ),
    SpecTarget(
        spec_id="transaction-view",
        spec_filename="transaction-view.spec.ts",
        feature_title="Transaction View",
        scope_summary="viewing transaction details, liking a transaction, commenting on a transaction, and accepting or rejecting payment requests",
    ),
    SpecTarget(
        spec_id="user-settings",
        spec_filename="user-settings.spec.ts",
        feature_title="User Settings",
        scope_summary="rendering user profile settings, validating profile form fields, and updating user profile details",
    ),
]

SPEC_BY_ID: Dict[str, SpecTarget] = {s.spec_id: s for s in SPECS}


@dataclass(frozen=True)
class ModelSpec:
    slug: str
    display_name: str
    provider: str  # "groq" or "gemini"
    api_model: str
    architecture: str
    default_max_tokens: int = 4096
    reasoning_effort: Optional[str] = None


# Active models verified live against GroqCloud API and Google Gemini API
MODELS: List[ModelSpec] = [
    ModelSpec(
        slug="gemini-3.1-flash-lite",
        display_name="Gemini 3.1 Flash Lite",
        provider="gemini",
        api_model="gemini-3.1-flash-lite",
        architecture="Proprietary (lightweight Flash, gen 3.1)",
        default_max_tokens=8192,
    ),
    ModelSpec(
        slug="gemini-3.8-flash",
        display_name="Gemini 3.8 Flash",
        provider="gemini",
        api_model="gemini-3.8-flash",
        architecture="Proprietary (flagship Flash / reasoning)",
        default_max_tokens=32768,
    ),
    ModelSpec(
        slug="gemini-3.6-flash",
        display_name="Gemini 3.6 Flash",
        provider="gemini",
        api_model="gemini-3.6-flash",
        architecture="Proprietary (standard Flash)",
        default_max_tokens=16384,
    ),
    ModelSpec(
        slug="gemini-3.5-flash-lite",
        display_name="Gemini 3.5 Flash Lite",
        provider="gemini",
        api_model="gemini-3.5-flash-lite",
        architecture="Proprietary (lightweight Flash)",
        default_max_tokens=8192,
    ),
    ModelSpec(
        slug="gpt-oss-120b",
        display_name="GPT-OSS-120B",
        provider="groq",
        api_model="openai/gpt-oss-120b",
        architecture="MoE, 120B total (open-weight reasoning)",
        default_max_tokens=4096,
    ),
    ModelSpec(
        slug="gpt-oss-20b",
        display_name="GPT-OSS-20B",
        provider="groq",
        api_model="openai/gpt-oss-20b",
        architecture="MoE, 20B total (open-weight reasoning)",
        default_max_tokens=3072,
        reasoning_effort="low",
    ),
]

MODEL_BY_SLUG: Dict[str, ModelSpec] = {m.slug: m for m in MODELS}
