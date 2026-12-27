#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { DEMO_JOBS, detectCollisions, nextRuns } from "../src/index.mjs";

function printHelp() {
  console.log(`cron-multitz-collision-cli — Offline POSIX cron 5-TZ matrix & collision auditor

Usage:
  node bin/cli.mjs --demo [--json]
  node bin/cli.mjs --expr "<5-field cron>" [--start <ISO>] [--count <n>] [--json]
  node bin/cli.mjs --in <jobs.json> [--json]
  node bin/cli.mjs --help

Flags:
  --demo              Audit 4 synthetic overlapping UTC jobs over 24 hours
  --expr <cron>       Preview next runs across 5 IANA timezones for one expression
  --start <iso>       UTC ISO anchor timestamp (default: 2026-12-27T00:00:00Z)
  --count <n>         Number of upcoming runs to display with --expr (default: 5)
  --in <path>         Read JSON { windowStartIso, windowHours, jobs } file
  --json              Output structured JSON report
  --help              Show this help message
`);
}

function parseArgs(argv) {
  const args = { demo: false, json: false, help: false, expr: null, start: "2026-12-27T00:00:00Z", count: 5, inPath: null };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--demo") args.demo = true;
    else if (token === "--json") args.json = true;
    else if (token === "--help" || token === "-h") args.help = true;
    else if (token === "--expr" && argv[i + 1]) args.expr = argv[++i];
    else if (token === "--start" && argv[i + 1]) args.start = argv[++i];
    else if (token === "--count" && argv[i + 1]) args.count = Number(argv[++i]);
    else if (token === "--in" && argv[i + 1]) args.inPath = argv[++i];
    else throw new Error(`Unknown flag: ${token}`);
  }
  return args;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || (!args.demo && !args.expr && !args.inPath)) {
    printHelp();
    return;
  }

  if (args.expr) {
    const runs = nextRuns(args.expr, args.start, args.count);
    if (args.json) {
      console.log(JSON.stringify({ expression: args.expr, runs }, null, 2));
      return;
    }
    console.log(`Next ${runs.length} runs for "${args.expr}":`);
    for (const r of runs) {
      console.log(`  UTC: ${r.tzMatrix.UTC} | NY: ${r.tzMatrix["America/New_York"]} | LA: ${r.tzMatrix["America/Los_Angeles"]} | LDN: ${r.tzMatrix["Europe/London"]} | TYO: ${r.tzMatrix["Asia/Tokyo"]}`);
    }
    return;
  }

  const input = args.demo ? DEMO_JOBS : JSON.parse(fs.readFileSync(path.resolve(args.inPath), "utf8"));
  const report = detectCollisions(input.jobs, input.windowStartIso, input.windowHours ?? 24);

  if (args.json) {
    console.log(JSON.stringify(report, null, 2));
    return;
  }

  console.log("cron-multitz-collision-cli — 24h Collision & 5-TZ Report");
  console.log("--------------------------------------------------------");
  console.log(`Window start     : ${report.windowStartIso} (${report.windowHours}h)`);
  console.log(`Jobs analyzed    : ${report.jobsCount}`);
  console.log(`Collision ticks  : ${report.totalCollisions}`);
  console.log(`Max overlap      : ${report.maxOverlap} concurrent jobs`);
  console.log("Job runs (24h)   :", Object.entries(report.jobRunCounts).map(([k, v]) => `${k}=${v}`).join(", "));
  console.log("");
  console.log("Sample collisions:");
  for (const c of report.sampleCollisions) {
    console.log(`  ${c.utcIso} (NY ${c.nyLocal} / TYO ${c.tokyoLocal}) -> [${c.jobs.join(", ")}]`);
  }
  console.log("");
  console.log("Browser companion: https://tools.universomaoai.com/tools/cronscope-mv3/ ($0.00 USD)");
}

try {
  main();
} catch (err) {
  console.error(`Error: ${err.message}`);
  process.exit(1);
}
