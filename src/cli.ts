#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createKnowledgeReport, renderReport } from "./report";
import { assertValidSeed, validateSeed } from "./validation";

const DEFAULT_SEED_PATH = "data/seed.json";

export function main(argv: string[] = process.argv.slice(2)): number {
  const [command = "demo", inputPath = DEFAULT_SEED_PATH] = argv;

  if (command === "help" || command === "--help" || command === "-h") {
    printHelp();
    return 0;
  }

  if (command !== "demo" && command !== "validate") {
    console.error(`Unknown command '${command}'.`);
    printHelp();
    return 1;
  }

  let parsed: unknown;
  try {
    parsed = loadJson(inputPath);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return 1;
  }

  const validation = validateSeed(parsed);
  if (!validation.ok) {
    console.error("Seed validation failed:");
    validation.errors.forEach((error) => console.error(`- ${error}`));
    return 1;
  }

  if (command === "validate") {
    console.log(`Seed data is valid: ${resolve(inputPath)}`);
    return 0;
  }

  assertValidSeed(parsed);
  console.log(renderReport(createKnowledgeReport(parsed)));
  return 0;
}

function loadJson(inputPath: string): unknown {
  const resolvedPath = resolve(inputPath);
  try {
    return JSON.parse(readFileSync(resolvedPath, "utf8"));
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error(`Invalid JSON in ${resolvedPath}: ${error.message}`);
    }
    throw new Error(`Unable to read ${resolvedPath}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

function printHelp(): void {
  console.log(`Cascade Public CLI

Usage:
  cascade-public demo [seed.json]      Validate seed data and print a cited knowledge report
  cascade-public validate [seed.json]  Validate seed data only

Default seed path: ${DEFAULT_SEED_PATH}`);
}

if (require.main === module) {
  process.exitCode = main();
}
