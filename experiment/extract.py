"""Deterministic extraction of TypeScript test code and static diagnostics from LLM responses."""

from __future__ import annotations

import re
from dataclasses import asdict, dataclass
from typing import Any, Dict, List

FENCE_OPEN_RE = re.compile(r"```([a-zA-Z0-9_-]*)\s*\n")
CODE_BLOCK_RE = re.compile(r"```([a-zA-Z0-9_-]*)\s*\n(.*?)(?:```|\Z)", re.DOTALL)
IMPORT_RE = re.compile(r"""^\s*import\s+(?:.*?from\s+)?['"]([^'"]+)['"]""", re.MULTILINE)
IT_BLOCK_RE = re.compile(r"""\bit(?:\.only|\.skip)?\s*\(\s*['"`]""")
DESCRIBE_BLOCK_RE = re.compile(r"""\b(?:describe|context)\s*\(\s*['"`]""")


@dataclass
class ExtractionResult:
    code: str
    had_code_fence: bool
    unclosed_fence: bool
    code_block_count: int
    it_count: int
    describe_count: int
    cy_intercept_count: int
    cy_server_route_count: int
    async_await_count: int
    imports: List[str]

    def to_diagnostics(self) -> Dict[str, Any]:
        d = asdict(self)
        d.pop("code", None)
        d["code_chars"] = len(self.code)
        d["code_lines"] = len(self.code.splitlines()) if self.code else 0
        return d


def extract_typescript_code(raw_text: str) -> ExtractionResult:
    """Extract the final TypeScript/JavaScript code block from a model response."""
    text = raw_text or ""
    fence_count = text.count("```")
    unclosed_fence = (fence_count % 2) == 1

    matches = list(CODE_BLOCK_RE.finditer(text))
    ts_langs = {"ts", "typescript", "js", "javascript", "tsx", "jsx", ""}

    code = ""
    had_fence = len(matches) > 0
    if matches:
        # Prefer the last code block tagged as TypeScript/JavaScript (or untagged)
        ts_blocks = [m.group(2) for m in matches if m.group(1).strip().lower() in ts_langs]
        if ts_blocks:
            code = ts_blocks[-1].strip()
        else:
            code = matches[-1].group(2).strip()
    else:
        code = text.strip()

    imports = sorted(set(IMPORT_RE.findall(code)))
    return ExtractionResult(
        code=code,
        had_code_fence=had_fence,
        unclosed_fence=unclosed_fence,
        code_block_count=len(matches),
        it_count=len(IT_BLOCK_RE.findall(code)),
        describe_count=len(DESCRIBE_BLOCK_RE.findall(code)),
        cy_intercept_count=len(re.findall(r"\bcy\.intercept\s*\(", code)),
        cy_server_route_count=len(re.findall(r"\bcy\.(?:server|route)\s*\(", code)),
        async_await_count=len(re.findall(r"\b(?:async|await)\b", code)),
        imports=imports,
    )
