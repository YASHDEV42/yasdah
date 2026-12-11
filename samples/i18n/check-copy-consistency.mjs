// Source (private repo): frontend/scripts/check-copy-consistency.mjs (core, trimmed)
// What: fails the build when the English, Arabic and Turkish catalogs drift apart.
// Why it's interesting: compares key shapes and parses ICU messages so placeholders match in all three.

import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { parse } from "@formatjs/icu-messageformat-parser";

// …
const locales = ["en", "ar", "tr"];
// …
const report = { base, changed: {}, keySets: {}, variables: {}, retained: {}, keyChanges: {}, legalArrayLengths: {}, errors: [] };
const rootDir = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
const catalogs = Object.fromEntries(locales.map(locale => [locale, JSON.parse(fs.readFileSync(join(rootDir, `frontend/app/messages/${locale}.json`), "utf8"))]));
// …

function flatten(value, prefix = "", result = {}) {
  if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) flatten(item, prefix ? `${prefix}.${key}` : key, result);
  } else result[prefix] = value;
  return result;
}
// Arrays are translated paragraphs/items, not JSON object keys. Normalize their
// indices for schema parity; retain indexed paths for exact before/after checks.
function keySet(value, prefix = "", result = new Set()) {
  if (Array.isArray(value)) value.forEach(item => keySet(item, `${prefix}[]`, result));
  else if (value && typeof value === "object") for (const [key, item] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key;
    result.add(path);
    keySet(item, path, result);
  }
  return [...result].sort();
}
function variables(value) {
  const names = new Set();
  function walk(nodes) {
    for (const node of nodes) {
      if ([1, 2, 3, 4, 5, 6].includes(node.type)) names.add(node.value);
      if (node.options) Object.values(node.options).forEach(option => walk(option.value));
      if (node.children) walk(node.children);
    }
  }
  walk(parse(value, { ignoreTag: true }));
  return [...names].sort();
}
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// …

const englishKeys = keySet(catalogs.en);
const normalizedVars = {};
const indexedVars = {};
for (const locale of locales) {
  const current = flatten(catalogs[locale]);
  // …
  report.keySets[locale] = equal(keySet(catalogs[locale]), englishKeys);
  if (!report.keySets[locale]) report.errors.push(`${locale}: object-key schema differs`);
  // …
  normalizedVars[locale] = {};
  indexedVars[locale] = {};
  report.variables[locale] = true;
  for (const [key, value] of Object.entries(current)) {
    if (typeof value !== "string") continue;
    // …
    try {
      const vars = variables(value);
      indexedVars[locale][key] = vars;
      const normalized = key.replace(/\.\d+(?=\.|$)/g, "[]");
      const merged = new Set([...(normalizedVars[locale][normalized] ?? []), ...vars]);
      normalizedVars[locale][normalized] = [...merged].sort();
    } catch (error) {
      report.variables[locale] = false;
      report.errors.push(`${locale}:${key}: ${error.message}`);
    }
    // …
  }
  // …
}
for (const locale of ["ar", "tr"]) for (const [key, vars] of Object.entries(normalizedVars.en)) {
  if (!equal(vars, normalizedVars[locale][key])) report.errors.push(`${locale}:${key}: ICU variables differ from English`);
}
// …
if (report.errors.length) process.exitCode = 1;
