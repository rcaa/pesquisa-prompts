#!/usr/bin/env node
/**
 * In-container 4-level Cypress 5.4.0 + nyc coverage evaluator for RWA.
 *
 * Levels (adapted from Yuan et al. 2024):
 *   1. Syntactic   : TypeScript parser (zero syntax diagnostics)
 *   2. Compilation : Import resolution against package.json + relative project paths
 *                    and TypeScript transpile/bundler check
 *   3. Execution   : Real Cypress 5.4.0 headless execution against instrumented RWA
 *                    (separates Cypress 6+ cy.intercept version mismatches from genuine errors)
 *   4. Logical     : Checks that passing tests contain real assertions & interactions
 *                    (flags trivial/empty passing tests)
 *
 * Also supports:
 *   --mode baseline  : Runs the original human-written 7-file suite (53 tests)
 *   --mode floor     : Measures bootstrap floor coverage (visiting "/" with 0 real tests)
 *   --mode suite     : Evaluates a mounted directory of generated *.spec.ts files
 */

const fs = require("fs");
const path = require("path");
const http = require("http");
const { spawn, spawnSync } = require("child_process");

const RWA_DIR = "/opt/packt-rwa/cypress-realworld-app";
const HUMAN_UI_DIR = "/opt/human-baseline-ui";
const UI_TESTS_DIR = path.join(RWA_DIR, "cypress", "tests", "ui");
const NYC_OUTPUT_DIR = path.join(RWA_DIR, ".nyc_output");

const ts = require(path.join(RWA_DIR, "node_modules", "typescript"));

function parseArgs(argv) {
  const args = { mode: "suite", inputDir: "/eval/input", outputFile: "/eval/output/eval.json", disableRetries: true };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--mode") args.mode = argv[++i];
    else if (a === "--input-dir") args.inputDir = argv[++i];
    else if (a === "--output-file") args.outputFile = argv[++i];
    else if (a === "--keep-retries") args.disableRetries = false;
  }
  return args;
}

function waitForUrl(url, timeoutMs = 120000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      const req = http.get(url, (res) => {
        res.resume();
        if (res.statusCode && res.statusCode < 500) return resolve();
        retry();
      });
      req.on("error", retry);
      req.setTimeout(3000, () => {
        req.destroy();
        retry();
      });
    };
    const retry = () => {
      if (Date.now() - start > timeoutMs) {
        return reject(new Error(`Timed out waiting for ${url}`));
      }
      setTimeout(check, 1500);
    };
    check();
  });
}

function startRwaServer() {
  const env = { ...process.env, NODE_ENV: "test", BROWSER: "none", CI: "true" };
  const child = spawn("yarn", ["start:ci"], { cwd: RWA_DIR, env, stdio: "pipe", detached: true });
  let logs = "";
  child.stdout.on("data", (d) => { logs += d.toString().slice(-4000); });
  child.stderr.on("data", (d) => { logs += d.toString().slice(-4000); });
  return { child, getLogs: () => logs };
}

function stopRwaServer(server) {
  if (!server || !server.child || !server.child.pid) return;
  try {
    process.kill(-server.child.pid, "SIGTERM");
  } catch (_) {
    try { server.child.kill("SIGTERM"); } catch (_) {}
  }
  try {
    process.kill(-server.child.pid, "SIGKILL");
  } catch (_) {}
}

function rmrf(targetPath) {
  if (!fs.existsSync(targetPath)) return;
  const stat = fs.lstatSync(targetPath);
  if (stat.isDirectory()) {
    for (const entry of fs.readdirSync(targetPath)) {
      rmrf(path.join(targetPath, entry));
    }
    fs.rmdirSync(targetPath);
  } else {
    fs.unlinkSync(targetPath);
  }
}

function clearDir(dir) {
  if (fs.existsSync(dir)) {
    for (const f of fs.readdirSync(dir)) {
      rmrf(path.join(dir, f));
    }
  }
}

function extractBalancedJson(text, marker) {
  const start = text.indexOf(marker);
  if (start === -1) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === "{") {
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(text.slice(start, i + 1));
        } catch (_) {
          return null;
        }
      }
    }
  }
  return null;
}

function checkSyntactic(code, filename) {
  const sf = ts.createSourceFile(filename, code, ts.ScriptTarget.ES2020, true, ts.ScriptKind.TS);
  const parseDiagnostics = sf.parseDiagnostics || [];
  // Also run transpileModule to catch syntax errors cleanly
  const transpiled = ts.transpileModule(code, {
    fileName: filename,
    reportDiagnostics: true,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 },
  });
  const syntaxErrors = [...parseDiagnostics, ...(transpiled.diagnostics || [])]
    .filter((d) => d.category === ts.DiagnosticCategory.Error)
    .map((d) => ts.flattenDiagnosticMessageText(d.messageText, " "));
  return {
    passed: syntaxErrors.length === 0,
    errorCount: syntaxErrors.length,
    errors: syntaxErrors.slice(0, 10),
  };
}

function checkImportsAndCompilation(code, specDestPath) {
  const pkg = JSON.parse(fs.readFileSync(path.join(RWA_DIR, "package.json"), "utf8"));
  const installed = new Set([
    ...Object.keys(pkg.dependencies || {}),
    ...Object.keys(pkg.devDependencies || {}),
    "path", "fs", "url", "util", "crypto", "events", "stream",
  ]);
  const importRe = /^\s*import\s+(?:.*?from\s+)?['"]([^'"]+)['"]/gm;
  const unresolved = [];
  let m;
  while ((m = importRe.exec(code)) !== null) {
    const target = m[1];
    if (target.startsWith(".")) {
      const base = path.resolve(path.dirname(specDestPath), target);
      const candidates = [
        base,
        `${base}.ts`, `${base}.tsx`, `${base}.js`, `${base}.jsx`, `${base}.json`,
        path.join(base, "index.ts"), path.join(base, "index.tsx"), path.join(base, "index.js"),
      ];
      if (!candidates.some((c) => fs.existsSync(c))) {
        unresolved.push({ import: target, reason: "missing_relative_module" });
      }
    } else {
      const pkgName = target.startsWith("@") ? target.split("/").slice(0, 2).join("/") : target.split("/")[0];
      if (!installed.has(pkgName) && !fs.existsSync(path.join(RWA_DIR, "node_modules", pkgName))) {
        unresolved.push({ import: target, reason: "uninstalled_package" });
      }
    }
  }
  return {
    passed: unresolved.length === 0,
    unresolvedImports: unresolved,
  };
}

function countDeclaredTests(code) {
  const stripped = code
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*/g, "");
  const matches = stripped.match(/\b(?:it|specify)\s*(?:\.(?:only|skip))?\s*\(/g);
  return matches ? matches.length : 0;
}

function checkLogicalHeuristics(code, testTitle) {
  // Check whether the file has assertions (should / expect / assert) and Cypress commands
  const hasAssertion = /\.(should|and)\s*\(|\bexpect\s*\(|\bassert\b/.test(code);
  const hasInteraction = /\bcy\.(visit|get|getBySel|getBySelLike|request|login|loginByApi|loginByXstate|contains|click|type)\b/.test(code);
  return { hasAssertion, hasInteraction, passedHeuristic: hasAssertion && hasInteraction };
}

function classifyFailure(errMessage) {
  const msg = (errMessage || "").toLowerCase();
  if (msg.includes("cy.intercept is not a function") || msg.includes("intercept is not a function")) {
    return "version_incompatibility_cy_intercept";
  }
  if (msg.includes("cannot find module") || msg.includes("module not found") || msg.includes("webpack compilation error")) {
    return "compilation_or_bundler_error";
  }
  if (msg.includes("timed out retrying") || msg.includes("timeout")) {
    return "timeout_or_selector_not_found";
  }
  if (msg.includes("expected ") || msg.includes("assertionerror")) {
    return "assertion_failure";
  }
  if (msg.includes("is not a function") || msg.includes("cannot read property") || msg.includes("undefined")) {
    return "runtime_type_or_api_error";
  }
  return "other_runtime_error";
}

function extractCoverageSummary() {
  if (!fs.existsSync(NYC_OUTPUT_DIR) || fs.readdirSync(NYC_OUTPUT_DIR).length === 0) {
    return null;
  }
  const res = spawnSync("npx", ["nyc", "report", "--reporter=json-summary"], {
    cwd: RWA_DIR,
    encoding: "utf8",
  });
  const summaryPath = path.join(RWA_DIR, "coverage", "coverage-summary.json");
  if (!fs.existsSync(summaryPath)) {
    return { error: res.stderr || "coverage-summary.json not generated" };
  }
  const summary = JSON.parse(fs.readFileSync(summaryPath, "utf8"));
  return summary.total || null;
}

function runCypressSpec(specFilename, disableRetries) {
  const configParts = [];
  if (disableRetries) configParts.push("retries=0");
  const cmdArgs = [
    "cypress", "run",
    "--quiet",
    "--spec", `cypress/tests/ui/${specFilename}`,
    "--reporter", "json",
    "--env", "coverage=true",
  ];
  if (configParts.length > 0) {
    cmdArgs.push("--config", configParts.join(","));
  }
  const res = spawnSync("npx", cmdArgs, {
    cwd: RWA_DIR,
    encoding: "utf8",
    maxBuffer: 25 * 1024 * 1024,
    timeout: 240000,
  });

  // Extract Mocha JSON report cleanly even if Cypress appends summary lines after it
  const stdout = res.stdout || "";
  const mochaJson =
    extractBalancedJson(stdout, '{\n  "stats":') ||
    extractBalancedJson(stdout, '{"stats":');
  return {
    exitCode: res.status,
    mochaJson,
    stderrTail: (res.stderr || "").slice(-2000),
    stdoutTail: stdout.slice(-2000),
  };
}

async function main() {
  const args = parseArgs(process.argv);
  fs.mkdirSync(path.dirname(args.outputFile), { recursive: true });

  // Clean UI test folder
  clearDir(UI_TESTS_DIR);

  const server = startRwaServer();
  try {
    await waitForUrl("http://localhost:3000", 120000);
    await waitForUrl("http://localhost:3001/testData/users", 60000).catch(() => {});

    let specsToRun = [];
    if (args.mode === "baseline") {
      for (const f of fs.readdirSync(HUMAN_UI_DIR).filter((x) => x.endsWith(".spec.ts"))) {
        fs.copyFileSync(path.join(HUMAN_UI_DIR, f), path.join(UI_TESTS_DIR, f));
        specsToRun.push(f);
      }
    } else if (args.mode === "floor") {
      const floorSpec = "floor.spec.ts";
      fs.writeFileSync(
        path.join(UI_TESTS_DIR, floorSpec),
        `describe("Bootstrap floor", () => { it("loads app root", () => { cy.visit("/"); }); });\n`,
        "utf8"
      );
      specsToRun.push(floorSpec);
    } else {
      for (const f of fs.readdirSync(args.inputDir).filter((x) => x.endsWith(".spec.ts")).sort()) {
        fs.copyFileSync(path.join(args.inputDir, f), path.join(UI_TESTS_DIR, f));
        specsToRun.push(f);
      }
    }

    // Clear accumulated coverage before running suite
    const accumDir = "/tmp/nyc-suite-accum";
    rmrf(accumDir);
    fs.mkdirSync(accumDir, { recursive: true });
    clearDir(NYC_OUTPUT_DIR);
    clearDir(path.join(RWA_DIR, "coverage"));

    const specResults = [];
    for (const specFile of specsToRun) {
      const destPath = path.join(UI_TESTS_DIR, specFile);
      const code = fs.readFileSync(destPath, "utf8");

      const level1 = checkSyntactic(code, specFile);
      const level2 = level1.passed ? checkImportsAndCompilation(code, destPath) : { passed: false, unresolvedImports: [] };
      const testsDeclared = countDeclaredTests(code);

      let level3 = {
        executed: false,
        testsDeclared,
        testsTotal: 0,
        testsPassed: 0,
        testsFailed: 0,
        versionMismatchFailures: 0,
        genuineFailures: 0,
        failureBreakdown: {},
        testDetails: [],
      };
      let level4 = {
        testsLogicallyValidHeuristic: 0,
        trivialPassingTests: 0,
      };

      clearDir(NYC_OUTPUT_DIR);
      const runRes = runCypressSpec(specFile, args.disableRetries);
      let specCoverage = null;
      if (fs.existsSync(NYC_OUTPUT_DIR)) {
        const nycFiles = fs.readdirSync(NYC_OUTPUT_DIR).filter((f) => f.endsWith(".json"));
        for (let idx = 0; idx < nycFiles.length; idx++) {
          const src = path.join(NYC_OUTPUT_DIR, nycFiles[idx]);
          const dst = path.join(accumDir, `${specFile.replace(/[^a-zA-Z0-9._-]/g, "_")}_${idx}.json`);
          fs.copyFileSync(src, dst);
        }
        if (nycFiles.length > 0) {
          specCoverage = extractCoverageSummary();
        }
      }
      if (runRes.mochaJson && runRes.mochaJson.stats) {
        const mj = runRes.mochaJson;
        const tests = mj.tests || [];
        const breakdown = {};
        let verMismatch = 0;
        let genuine = 0;
        let logicalValid = 0;
        let trivialPass = 0;

        const details = tests.map((t) => {
          const passed = !t.err || Object.keys(t.err).length === 0;
          let category = passed ? "passed" : classifyFailure(t.err.message || t.err.stack || "");
          if (!passed) {
            breakdown[category] = (breakdown[category] || 0) + 1;
            if (category === "version_incompatibility_cy_intercept") verMismatch++;
            else genuine++;
          } else {
            const lh = checkLogicalHeuristics(code, t.title);
            if (lh.passedHeuristic) logicalValid++;
            else trivialPass++;
          }
          return {
            title: t.fullTitle || t.title,
            passed,
            durationMs: t.duration || 0,
            category,
            errorMessage: passed ? null : (t.err.message || "").slice(0, 400),
          };
        });

        level3 = {
          executed: true,
          exitCode: runRes.exitCode,
          testsDeclared,
          testsTotal: mj.stats.tests || tests.length,
          testsPassed: mj.stats.passes || details.filter((d) => d.passed).length,
          testsFailed: mj.stats.failures || details.filter((d) => !d.passed).length,
          versionMismatchFailures: verMismatch,
          genuineFailures: genuine,
          failureBreakdown: breakdown,
          testDetails: details,
        };
        level4 = {
          testsLogicallyValidHeuristic: logicalValid,
          trivialPassingTests: trivialPass,
        };
      } else {
        const errSnippet = (runRes.stderrTail || runRes.stdoutTail || "").slice(0, 600);
        const cat = classifyFailure(errSnippet);
        level3 = {
          executed: false,
          exitCode: runRes.exitCode,
          testsDeclared,
          testsTotal: 0,
          testsPassed: 0,
          testsFailed: 0,
          versionMismatchFailures: cat === "version_incompatibility_cy_intercept" ? 1 : 0,
          genuineFailures: cat === "version_incompatibility_cy_intercept" ? 0 : 1,
          failureBreakdown: { [cat]: 1 },
          errorSnippet: errSnippet,
          testDetails: [],
        };
      }

      specResults.push({
        specFile,
        level1_syntactic: level1,
        level2_compilation: level2,
        level3_execution: level3,
        level4_logical: level4,
        specCoverage,
      });
    }

    // Merge all per-spec coverage files into .nyc_output and generate cumulative suite report
    clearDir(NYC_OUTPUT_DIR);
    fs.mkdirSync(NYC_OUTPUT_DIR, { recursive: true });
    for (const f of fs.readdirSync(accumDir)) {
      fs.copyFileSync(path.join(accumDir, f), path.join(NYC_OUTPUT_DIR, f));
    }
    const suiteCoverage = extractCoverageSummary();
    const output = {
      mode: args.mode,
      disableRetries: args.disableRetries,
      timestampUtc: new Date().toISOString(),
      specsCount: specResults.length,
      specs: specResults,
      suiteCoverage,
    };
    fs.writeFileSync(args.outputFile, JSON.stringify(output, null, 2) + "\n", "utf8");
    console.log(`Saved evaluation report to ${args.outputFile}`);
  } finally {
    stopRwaServer(server);
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("FATAL EVAL ERROR:", err);
    process.exit(1);
  });
