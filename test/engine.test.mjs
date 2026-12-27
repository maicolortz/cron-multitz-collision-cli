import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DEMO_JOBS, parseCron, nextRuns, detectCollisions } from "../src/index.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const cliPath = path.resolve(__dirname, "../bin/cli.mjs");
const jobsPath = path.resolve(__dirname, "../examples/jobs.json");

test("parseCron handles steps, ranges, lists, and day-of-week 7->0", () => {
  const p = parseCron("*/15 9-17 1,15 * 7");
  assert.deepEqual([...p.minute], [0, 15, 30, 45]);
  assert.equal(p.hour.size, 9);
  assert.ok(p.dow.has(0));
});

test("parseCron rejects malformed field counts and out-of-range numbers", () => {
  assert.throws(() => parseCron("0 * * *"), /Expected 5 POSIX cron fields/);
  assert.throws(() => parseCron("75 * * * *"), /out of bounds/);
});

test("nextRuns returns 5-timezone matrix for upcoming UTC matches", () => {
  const runs = nextRuns("0 */6 * * *", "2026-12-27T00:00:00Z", 4);
  assert.equal(runs.length, 4);
  assert.equal(runs[0].utcIso, "2026-12-27T00:00:00.000Z");
  assert.equal(runs[1].utcIso, "2026-12-27T06:00:00.000Z");
  assert.ok(runs[0].tzMatrix["America/New_York"]);
  assert.ok(runs[0].tzMatrix["Asia/Tokyo"]);
});

test("detectCollisions accurately counts 24h overlaps in DEMO_JOBS", () => {
  const report = detectCollisions(DEMO_JOBS.jobs, DEMO_JOBS.windowStartIso, DEMO_JOBS.windowHours);
  assert.equal(report.jobRunCounts["db-backup"], 4);
  assert.equal(report.jobRunCounts["etl-sync"], 48);
  assert.equal(report.totalCollisions, 4);
  assert.equal(report.maxOverlap, 3);
});

test("CLI --demo --json and --in fixture execute cleanly", () => {
  const out = execFileSync(process.execPath, [cliPath, "--demo", "--json"], { encoding: "utf8" });
  const parsed = JSON.parse(out);
  assert.equal(parsed.tool, "cron-multitz-collision-cli");
  assert.equal(parsed.totalCollisions, 4);

  const fileOut = execFileSync(process.execPath, [cliPath, "--in", jobsPath, "--json"], { encoding: "utf8" });
  const fileParsed = JSON.parse(fileOut);
  assert.equal(fileParsed.maxOverlap, 3);
});
