"""Standardized prompt generator for Zero-Shot, isolated Chain-of-Thought, and domain-external Few-Shot."""

from __future__ import annotations

from pathlib import Path
from typing import Dict

from .config import PROMPTS_DIR, SPECS, STRATEGIES, SpecTarget

FEW_SHOT_EXAMPLES = """## Reference Examples (Unrelated Task Manager Web Application)

The two examples below illustrate idiomatic Cypress 5.4.0 TypeScript acceptance tests from an unrelated Task Manager application. Follow these general testing practices (explicit state setup, legacy cy.server()/cy.route() network stubbing when needed, semantic data-test selectors, and clear assertions) while adapting completely to the Cypress Real World App codebase in the system context.

### Example 1: Creating and Completing a Task
```typescript
/// <reference types="cypress" />

describe("Task Management", () => {
  beforeEach(() => {
    cy.task("db:reset");
    cy.server();
    cy.route("POST", "/api/tasks").as("createTask");
    cy.route("PATCH", "/api/tasks/*").as("updateTask");
    cy.visit("/tasks");
  });

  it("creates a new task and marks it as completed", () => {
    cy.get("[data-test=task-title-input]").type("Prepare release notes");
    cy.get("[data-test=task-submit-btn]").click();

    cy.wait("@createTask").its("status").should("equal", 201);
    cy.get("[data-test=task-list-item]")
      .should("contain", "Prepare release notes")
      .first()
      .find("[data-test=task-complete-checkbox]")
      .click();

    cy.wait("@updateTask").its("status").should("equal", 200);
    cy.get("[data-test=task-list-item]")
      .first()
      .should("have.attr", "data-completed", "true");
  });
});
```

### Example 2: Form Validation Error Handling
```typescript
/// <reference types="cypress" />

describe("Project Settings Validation", () => {
  beforeEach(() => {
    cy.task("db:reset");
    cy.visit("/settings");
  });

  it("displays validation feedback and disables submission when required fields are empty", () => {
    cy.get("[data-test=project-name-input]").clear().blur();
    cy.get("[data-test=project-name-error]")
      .should("be.visible")
      .and("contain", "Project name is required");
    cy.get("[data-test=settings-save-btn]").should("be.disabled");
  });
});
```
"""


def build_base_task(spec: SpecTarget) -> str:
    return (
        f"# CYPRESS ACCEPTANCE TEST GENERATION - {spec.feature_title.upper()}\n\n"
        f"## Task\n"
        f"Generate a complete, executable Cypress acceptance test suite in TypeScript for the "
        f"{spec.feature_title} feature (target file: `cypress/tests/ui/{spec.spec_filename}`) "
        f"of the Cypress Real World App provided in the system context.\n\n"
        f"## Scope\n"
        f"Cover the core end-user workflows and key validation or error behaviors related to "
        f"{spec.scope_summary}.\n\n"
        f"## Requirements\n"
        f"- Inspect the application source code, backend routes, Cypress configuration (`cypress.json`), "
        f"plugins, and custom support commands (`cypress/support/commands.ts`) in the system context "
        f"to ensure compatibility with the project's exact Cypress version, selectors, and helpers.\n"
        f"- Include all required setup hooks (e.g., database seeding and authentication when needed) "
        f"and meaningful assertions validating visible UI behavior and state changes.\n"
        f"- Do not import external packages that are not installed in `package.json`, and do not leave "
        f"placeholders, TODOs, or omitted code sections.\n"
    )


def render_prompt(strategy: str, spec: SpecTarget) -> str:
    if strategy not in STRATEGIES:
        raise ValueError(f"Unsupported strategy: {strategy}. Expected one of {STRATEGIES}")

    base = build_base_task(spec)

    if strategy == "zero-shot":
        return (
            f"{base}\n"
            f"## Output Format\n"
            f"Provide only the complete TypeScript test file inside a single fenced ```typescript code block.\n"
        )

    if strategy == "cot":
        return (
            f"{base}\n"
            f"## Approach (Chain-of-Thought)\n"
            f"Before writing the test code, think through the task step by step. "
            f"Explicitly reason about the relevant routes, Cypress version APIs, setup hooks, "
            f"selectors, custom commands, and user scenarios from the project context. "
            f"After your reasoning, provide the final complete TypeScript test file inside a single "
            f"fenced ```typescript code block.\n"
        )

    if strategy == "few-shot":
        return (
            f"{FEW_SHOT_EXAMPLES}\n"
            f"{base}\n"
            f"## Output Format\n"
            f"Following the general style of the reference examples above while matching the exact "
            f"architecture and APIs of the Cypress Real World App, provide only the complete "
            f"TypeScript test file inside a single fenced ```typescript code block.\n"
        )

    raise AssertionError(f"Unhandled strategy: {strategy}")


def materialize_prompts(output_dir: Path = PROMPTS_DIR) -> Dict[str, int]:
    counts: Dict[str, int] = {}
    for strategy in STRATEGIES:
        strat_dir = output_dir / strategy
        strat_dir.mkdir(parents=True, exist_ok=True)
        for spec in SPECS:
            prompt_text = render_prompt(strategy, spec)
            (strat_dir / f"{spec.spec_id}.txt").write_text(prompt_text, encoding="utf-8", newline="\n")
        counts[strategy] = len(SPECS)
    return counts


def load_prompt(strategy: str, spec_id: str, prompts_dir: Path = PROMPTS_DIR) -> str:
    prompt_path = prompts_dir / strategy / f"{spec_id}.txt"
    if not prompt_path.exists():
        raise FileNotFoundError(
            f"Prompt file not found: {prompt_path}. Run with --materialize-prompts or check experiment/prompts/."
        )
    return prompt_path.read_text(encoding="utf-8")
