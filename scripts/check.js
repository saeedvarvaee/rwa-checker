import { readdir, readFile, access } from "node:fs/promises";
import { resolve, relative, extname, join } from "node:path";
import { spawnSync } from "node:child_process";
import questionDocument from "../assessments/questions.json" with { type: "json" };
import realEstate from "../assessments/real-estate.json" with { type: "json" };
import privateCredit from "../assessments/private-credit.json" with { type: "json" };
import bonds from "../assessments/bonds.json" with { type: "json" };
import commodities from "../assessments/commodities.json" with { type: "json" };
import { validateAssessmentDefinition } from "../js/validation.js";

const root = resolve(import.meta.dirname, "..");
const profiles = [realEstate, privateCredit, bonds, commodities];
let failures = 0;

function fail(message) {
  failures += 1;
  console.error(`FAIL ${message}`);
}

function pass(message) {
  console.log(`PASS ${message}`);
}

for (const profile of profiles) {
  try {
    validateAssessmentDefinition(questionDocument, profile);
    pass(`assessment definition: ${profile.id}`);
  } catch (error) {
    fail(`assessment definition ${profile.id}: ${error.message}`);
  }
}

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await walk(path));
    else files.push(path);
  }
  return files;
}

const files = await walk(root);
const sourceFiles = files.filter((path) => extname(path) === ".js");
for (const file of sourceFiles) {
  const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
  if (result.status !== 0) fail(`JavaScript syntax ${relative(root, file)}: ${(result.stderr || result.stdout).trim()}`);
}
if (sourceFiles.length) pass(`JavaScript syntax checked: ${sourceFiles.length} files`);

// Resolve every relative static import/export specifier in application, test and check modules.
const importPattern = /\b(?:from\s*|import\s*)["'](\.{1,2}\/[^"']+)["']/g;
let importCount = 0;
for (const file of sourceFiles) {
  const code = await readFile(file, "utf8");
  for (const match of code.matchAll(importPattern)) {
    importCount += 1;
    const specifier = match[1];
    const target = resolve(file, "..", specifier);
    try {
      await access(target);
    } catch {
      fail(`unresolved import in ${relative(root, file)}: ${specifier}`);
    }
  }
}
pass(`relative JavaScript imports resolved: ${importCount}`);

const jsonFiles = files.filter((path) => extname(path) === ".json");
for (const file of jsonFiles) {
  try {
    JSON.parse(await readFile(file, "utf8"));
    pass(`valid JSON: ${relative(root, file)}`);
  } catch (error) {
    fail(`invalid JSON ${relative(root, file)}: ${error.message}`);
  }
}

const html = await readFile(join(root, "index.html"), "utf8");
const localReferences = [];
for (const match of html.matchAll(/(?:src|href)=["']([^"']+)["']/g)) {
  const path = match[1];
  if (/^(?:https?:|mailto:|tel:|#|data:|javascript:)/i.test(path)) continue;
  localReferences.push(path.split("#")[0].split("?")[0]);
}
for (const reference of localReferences) {
  if (!reference) continue;
  try {
    await access(resolve(root, reference));
  } catch {
    fail(`broken local HTML reference: ${reference}`);
  }
}
pass(`local HTML references checked: ${localReferences.length}`);

const applicationSources = await Promise.all(
  sourceFiles.filter((file) => relative(root, file).startsWith(`js${process.platform === "win32" ? "\\" : "/"}`)).map((file) => readFile(file, "utf8"))
);
const applicationSource = applicationSources.join("\n");
const unsafePatterns = [
  [/(^|\W)eval\s*\(/, "eval()"],
  [/new\s+Function\s*\(/, "Function constructor"],
  [/\.(?:innerHTML|outerHTML)\s*=/, "dynamic HTML assignment"],
  [/insertAdjacentHTML\s*\(/, "insertAdjacentHTML()"],
  [/document\.write\s*\(/, "document.write()"]
];
for (const [pattern, name] of unsafePatterns) {
  if (pattern.test(applicationSource)) fail(`unsafe DOM/code pattern found in application modules: ${name}`);
}
pass("application modules do not use flagged dynamic-code or HTML-injection APIs");

const packageJson = JSON.parse(await readFile(join(root, "package.json"), "utf8"));
if (packageJson.dependencies || packageJson.devDependencies) fail("unexpected third-party dependency declared");
else pass("core app has no third-party package dependency");

if (failures) {
  console.error(`\n${failures} validation failure(s).`);
  process.exitCode = 1;
} else {
  console.log("\nAll repository static checks passed.");
}
