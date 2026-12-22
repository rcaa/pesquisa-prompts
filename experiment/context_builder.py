"""Deterministic, leak-free compact per-feature context builder sliced from contexto.txt.

Keeps 100% of functional testing context (Cypress 5.4.0 config, plugins, custom commands,
backend routes, TypeScript models, React components with data-test selectors and form
validations) while removing decorative Material-UI makeStyles blocks and unrelated files,
so every feature context fits comfortably within 8,000 TPM provider limits.
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Dict, List

from .config import CONTEXTS_DIR, DEFAULT_CONTEXT_FILE, SPECS

FILE_SPLIT_RE = re.compile(r"\n={10,}\nFILE: ([^\n]+)\n={10,}\n")

# Files shared across all 7 feature specs
SHARED_CORE_FILES: List[str] = [
    "package.json",
    "cypress.json",
    "cypress/plugins/index.ts",
    "cypress/support/commands.ts",
    "cypress/support/utils.ts",
    "backend/testdata-routes.ts",
]

BACKEND_MOUNT_SUMMARY = (
    "Express API mount paths (backend/app.ts, apiUrl=http://localhost:3001):\n"
    "  /login, /logout, /checkAuth (backend/auth.ts)\n"
    "  /users (backend/user-routes.ts), /bankAccounts (backend/bankaccount-routes.ts)\n"
    "  /transactions (backend/transaction-routes.ts), /likes (backend/like-routes.ts)\n"
    "  /comments (backend/comment-routes.ts), /notifications (backend/notification-routes.ts)\n"
    "  /testData (backend/testdata-routes.ts)\n"
)

# Feature-specific source files mapped to each RWA UI spec
FEATURE_FILES: Dict[str, List[str]] = {
    "auth": [
        "backend/auth.ts",
        "backend/user-routes.ts",
        "src/components/SignInForm.tsx",
        "src/components/SignUpForm.tsx",
        "src/containers/UserOnboardingContainer.tsx",
    ],
    "bankaccounts": [
        "backend/bankaccount-routes.ts",
        "src/containers/BankAccountsContainer.tsx",
        "src/components/BankAccountForm.tsx",
        "src/components/BankAccountList.tsx",
        "src/components/BankAccountItem.tsx",
        "src/components/EmptyList.tsx",
    ],
    "new-transaction": [
        "backend/transaction-routes.ts",
        "src/containers/TransactionCreateContainer.tsx",
        "src/components/TransactionCreateStepOne.tsx",
        "src/components/TransactionCreateStepTwo.tsx",
        "src/components/TransactionCreateStepThree.tsx",
        "src/components/UserListSearchForm.tsx",
        "src/components/UserListItem.tsx",
    ],
    "notifications": [
        "backend/notification-routes.ts",
        "src/containers/NotificationsContainer.tsx",
        "src/components/NotificationList.tsx",
        "src/components/NotificationListItem.tsx",
        "src/components/NavBar.tsx",
    ],
    "transaction-feeds": [
        "backend/transaction-routes.ts",
        "src/containers/TransactionsContainer.tsx",
        "src/components/TransactionNavTabs.tsx",
        "src/components/TransactionDateRangeFilter.tsx",
        "src/components/TransactionListAmountRangeFilter.tsx",
        "src/components/TransactionItem.tsx",
    ],
    "transaction-view": [
        "backend/transaction-routes.ts",
        "backend/like-routes.ts",
        "backend/comment-routes.ts",
        "src/containers/TransactionDetailContainer.tsx",
        "src/components/TransactionDetail.tsx",
        "src/components/CommentForm.tsx",
        "src/components/CommentListItem.tsx",
    ],
    "user-settings": [
        "backend/user-routes.ts",
        "src/containers/UserSettingsContainer.tsx",
        "src/components/UserSettingsForm.tsx",
    ],
}


def parse_gitingest_context(context_file: Path = DEFAULT_CONTEXT_FILE) -> Dict[str, str]:
    """Parse GitIngest contexto.txt into a mapping of relative path -> file body."""
    raw = context_file.read_text(encoding="utf-8", errors="replace")
    parts = FILE_SPLIT_RE.split(raw)
    files: Dict[str, str] = {}
    for i in range(1, len(parts) - 1, 2):
        rel = parts[i].strip().removeprefix("cypress-realworld-app/")
        files[rel] = parts[i + 1].strip()
    return files


def _trim_package_json(body: str) -> str:
    try:
        pkg = json.loads(body)
    except json.JSONDecodeError:
        return body
    keep_deps = {
        "axios",
        "bluebird",
        "dinero.js",
        "faker",
        "formik",
        "lodash",
        "react",
        "react-router-dom",
        "xstate",
        "yup",
    }
    keep_dev = {
        "@cypress/code-coverage",
        "@cypress/instrument-cra",
        "cypress",
        "nyc",
        "typescript",
    }
    deps = {k: v for k, v in pkg.get("dependencies", {}).items() if k in keep_deps}
    dev = {k: v for k, v in pkg.get("devDependencies", {}).items() if k in keep_dev}
    compact = {
        "name": pkg.get("name"),
        "version": pkg.get("version"),
        "dependencies": deps,
        "devDependencies": dev,
    }
    return json.dumps(compact, indent=2)


def _strip_make_styles(code: str) -> str:
    """Remove decorative Material-UI makeStyles(...) blocks, UI imports, and className props."""
    out_lines: List[str] = []
    lines = code.splitlines()
    i = 0
    while i < len(lines):
        line = lines[i]
        # Skip multi-line or single-line @material-ui imports (pure styling/layout components)
        if re.match(r"^\s*import\s+", line):
            stmt = line
            j = i
            while j + 1 < len(lines) and not re.search(r"""from\s+['"][^'"]+['"]\s*;?\s*$""", stmt):
                j += 1
                stmt += "\n" + lines[j]
            if "@material-ui/" in stmt:
                i = j + 1
                continue
        if re.match(r"^\s*const\s+useStyles\s*=\s*makeStyles\s*\(", line):
            depth = line.count("(") - line.count(")")
            i += 1
            while i < len(lines) and depth > 0:
                depth += lines[i].count("(") - lines[i].count(")")
                i += 1
            continue
        if re.match(r"^\s*const\s+classes\s*=\s*useStyles\s*\(\s*\)\s*;?\s*$", line):
            i += 1
            continue
        # Remove className={classes.foo} attributes (pure styling)
        line = re.sub(r"\s*className=\{classes\.[a-zA-Z0-9_]+\}", "", line)
        out_lines.append(line)
        i += 1
    cleaned = re.sub(r"\n{2,}", "\n", "\n".join(out_lines))
    return cleaned.strip()


def _compact_whitespace_and_comments(code: str) -> str:
    """Strip /* ... */ block comments, pure // comment lines, and excess indentation."""
    code = re.sub(r"/\*[\s\S]*?\*/", "", code)
    lines: List[str] = []
    for line in code.splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("//"):
            continue
        lines.append(stripped)
    return "\n".join(lines).strip()


def build_compact_context(spec_id: str, parsed_files: Dict[str, str]) -> str:
    if spec_id not in FEATURE_FILES:
        raise ValueError(f"Unknown spec_id '{spec_id}'. Expected one of {list(FEATURE_FILES)}")

    selected_paths = SHARED_CORE_FILES + FEATURE_FILES[spec_id]
    sections: List[str] = [
        f"# COMPACT CONTEXT: {spec_id} (cypress-realworld-app, Cypress 5.4.0, ground-truth UI specs excluded)\n"
        f"{BACKEND_MOUNT_SUMMARY}"
    ]

    for rel in selected_paths:
        if rel not in parsed_files:
            raise FileNotFoundError(f"Expected file '{rel}' not found inside contexto.txt")
        body = parsed_files[rel]
        if rel == "package.json":
            body = _trim_package_json(body)
        elif rel.endswith(".tsx"):
            body = _compact_whitespace_and_comments(_strip_make_styles(body))
        elif rel.endswith(".ts"):
            body = _compact_whitespace_and_comments(body)
        else:
            body = body.strip()

        sections.append(f"--- FILE: {rel} ---\n{body}\n")

    return "\n".join(sections)


def materialize_compact_contexts(
    context_file: Path = DEFAULT_CONTEXT_FILE,
    output_dir: Path = CONTEXTS_DIR,
) -> Dict[str, int]:
    """Generate compact per-feature context files and return char counts per spec."""
    parsed = parse_gitingest_context(context_file)
    output_dir.mkdir(parents=True, exist_ok=True)
    sizes: Dict[str, int] = {}
    for spec in SPECS:
        text = build_compact_context(spec.spec_id, parsed)
        out_path = output_dir / f"{spec.spec_id}.txt"
        out_path.write_text(text, encoding="utf-8", newline="\n")
        sizes[spec.spec_id] = len(text)
    return sizes


def load_compact_context(spec_id: str, contexts_dir: Path = CONTEXTS_DIR) -> str:
    path = contexts_dir / f"{spec_id}.txt"
    if not path.exists():
        raise FileNotFoundError(
            f"Compact context not found: {path}. Run with --materialize-contexts first."
        )
    return path.read_text(encoding="utf-8")
