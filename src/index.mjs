/**
 * Offline 5-field POSIX cron parser, 5-timezone matrix formatter,
 * and 24-hour collision detector. Zero external dependencies.
 */

const DEFAULT_TIMEZONES = [
  "UTC",
  "America/New_York",
  "America/Los_Angeles",
  "Europe/London",
  "Asia/Tokyo",
];

function parseField(field, min, max, isDow = false) {
  const values = new Set();
  const parts = String(field).split(",");
  for (const part of parts) {
    const trimmed = part.trim();
    if (!trimmed) throw new Error(`Empty cron segment in "${field}"`);
    const [rangeRaw, stepRaw] = trimmed.split("/");
    const step = stepRaw === undefined ? 1 : Number(stepRaw);
    if (!Number.isInteger(step) || step <= 0) {
      throw new Error(`Invalid cron step "${stepRaw}" in "${field}"`);
    }

    let start = min;
    let end = max;
    if (rangeRaw === "*") {
      start = min;
      end = max;
    } else if (rangeRaw.includes("-")) {
      const [lo, hi] = rangeRaw.split("-").map(Number);
      if (!Number.isInteger(lo) || !Number.isInteger(hi) || lo > hi) {
        throw new Error(`Invalid cron range "${rangeRaw}" in "${field}"`);
      }
      start = lo;
      end = hi;
    } else {
      const single = Number(rangeRaw);
      if (!Number.isInteger(single)) {
        throw new Error(`Invalid cron value "${rangeRaw}" in "${field}"`);
      }
      start = single;
      end = stepRaw === undefined ? single : max;
    }

    if (start < min || end > (isDow ? 7 : max)) {
      throw new Error(`Cron value out of bounds [${min}-${isDow ? 7 : max}] in "${field}"`);
    }

    for (let v = start; v <= end; v += step) {
      values.add(isDow && v === 7 ? 0 : v);
    }
  }
  return values;
}

export function parseCron(expr) {
  const fields = String(expr ?? "").trim().split(/\s+/);
  if (fields.length !== 5) {
    throw new Error(`Expected 5 POSIX cron fields, got ${fields.length}: "${expr}"`);
  }
  return {
    expression: fields.join(" "),
    minute: parseField(fields[0], 0, 59),
    hour: parseField(fields[1], 0, 23),
    dom: parseField(fields[2], 1, 31),
    month: parseField(fields[3], 1, 12),
    dow: parseField(fields[4], 0, 6, true),
    domWild: fields[2] === "*",
    dowWild: fields[4] === "*",
  };
}

export function matchesUtcMinute(parsed, date) {
  if (!parsed.minute.has(date.getUTCMinutes())) return false;
  if (!parsed.hour.has(date.getUTCHours())) return false;
  if (!parsed.month.has(date.getUTCMonth() + 1)) return false;

  const domMatch = parsed.dom.has(date.getUTCDate());
  const dowMatch = parsed.dow.has(date.getUTCDay());
  if (!parsed.domWild && !parsed.dowWild) return domMatch || dowMatch;
  return domMatch && dowMatch;
}

function formatInTz(date, timeZone) {
  const dtf = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = Object.fromEntries(dtf.formatToParts(date).map((p) => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
}

export function nextRuns(expr, startIso, count = 5, timeZones = DEFAULT_TIMEZONES) {
  const parsed = parseCron(expr);
  const startMs = Date.parse(startIso);
  if (!Number.isFinite(startMs)) throw new Error(`Invalid startIso: "${startIso}"`);

  // Begin at next exact minute boundary
  const cursor = new Date(Math.ceil(startMs / 60000) * 60000);
  const runs = [];
  const maxMinutes = 60 * 24 * 32;

  for (let step = 0; step < maxMinutes && runs.length < count; step += 1) {
    if (matchesUtcMinute(parsed, cursor)) {
      const tzMatrix = {};
      for (const tz of timeZones) tzMatrix[tz] = formatInTz(cursor, tz);
      runs.push({ utcIso: cursor.toISOString(), tzMatrix });
    }
    cursor.setUTCMinutes(cursor.getUTCMinutes() + 1);
  }
  return runs;
}

export function detectCollisions(jobs, windowStartIso, windowHours = 24, timeZones = DEFAULT_TIMEZONES) {
  const startMs = Date.parse(windowStartIso);
  if (!Number.isFinite(startMs)) throw new Error(`Invalid windowStartIso: "${windowStartIso}"`);
  const parsedJobs = jobs.map((j) => ({
    name: String(j.name),
    expression: String(j.expression),
    parsed: parseCron(j.expression),
  }));

  const startMin = Math.ceil(startMs / 60000) * 60000;
  const totalMinutes = Math.max(1, Math.round(windowHours * 60));
  const collisions = [];
  const jobRunCounts = Object.fromEntries(parsedJobs.map((j) => [j.name, 0]));

  for (let m = 0; m < totalMinutes; m += 1) {
    const dt = new Date(startMin + m * 60000);
    const active = [];
    for (const j of parsedJobs) {
      if (matchesUtcMinute(j.parsed, dt)) {
        jobRunCounts[j.name] += 1;
        active.push(j.name);
      }
    }
    if (active.length >= 2) {
      collisions.push({
        utcIso: dt.toISOString(),
        jobs: active,
        overlapCount: active.length,
        nyLocal: formatInTz(dt, "America/New_York"),
        tokyoLocal: formatInTz(dt, "Asia/Tokyo"),
      });
    }
  }

  const firstJobPreview = parsedJobs.length > 0
    ? nextRuns(parsedJobs[0].expression, windowStartIso, 3, timeZones)
    : [];

  return {
    tool: "cron-multitz-collision-cli",
    version: "1.0.0",
    windowStartIso: new Date(startMin).toISOString(),
    windowHours,
    jobsCount: parsedJobs.length,
    timeZones,
    jobRunCounts,
    totalCollisions: collisions.length,
    maxOverlap: collisions.reduce((mx, c) => Math.max(mx, c.overlapCount), 0),
    sampleCollisions: collisions.slice(0, 8),
    firstJobPreview,
  };
}

export const DEMO_JOBS = {
  windowStartIso: "2026-12-27T00:00:00Z",
  windowHours: 24,
  jobs: [
    { name: "db-backup", expression: "0 */6 * * *" },
    { name: "billing-rollup", expression: "0 0,12 * * *" },
    { name: "etl-sync", expression: "*/30 * * * *" },
    { name: "cache-warm", expression: "0 6,18 * * *" },
  ],
};
