import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { join, resolve } from "node:path";
import { readFileSync } from "node:fs";

const run = promisify(execFile);
const subset = fileURLToPath(new URL("./plants.csv", import.meta.url));
const project = fileURLToPath(new URL("../../../../", import.meta.url));
const runtime = join(project, ".model-runtime");
const commonPlants = fileURLToPath(new URL("./common-plants.txt", import.meta.url));

export async function identify(photo) {
  let bundledPython;
  try {
    bundledPython = readFileSync(join(runtime, "python-path.txt"), "utf8").trim();
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const python = process.env.BIOCLIP_PYTHON || (!process.env.BIOCLIP_BIN && bundledPython);
  const executable = python || process.env.BIOCLIP_BIN || "bioclip";
  const entry = python ? ["-m", "bioclip"] : [];
  const labels = process.env.BIOCLIP_GLOBAL === "1" ? ["--subset", subset]
    : ["--cls", readFileSync(commonPlants, "utf8").replace(/^\uFEFF/, "").trim().split(/\r?\n/).join(",")];
  const { stdout } = await run(executable, [
    ...entry,
    "predict", ...labels, "--k", "5", resolve(photo)
  ], { encoding: "buffer", timeout: 1_200_000, maxBuffer: 2_000_000,
    env: { HF_HOME: join(project, ".model-cache"), HF_HUB_DISABLE_XET: "1", OMP_NUM_THREADS: "4",
      ...(bundledPython && process.env.BIOCLIP_GLOBAL !== "1" ? { HF_HUB_OFFLINE: "1" } : {}),
      ...process.env,
      ...(bundledPython && !process.env.BIOCLIP_PYTHON && python ? { PYTHONPATH: runtime } : {}),
      PYTHONIOENCODING: "utf-8" } });
  const lines = stdout.toString("utf8").trim().split(/\r?\n/);
  const fields = line => line.trim().split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/)
    .map(field => field.replace(/^"(.*)"$/, "$1").replaceAll('""', '"'));
  const header = lines.findIndex(line => {
    const columns = fields(line);
    return columns.includes("score") && (columns.includes("species") || columns.includes("classification"));
  });
  if (header < 0) throw new Error("unexpected_model_output");
  const columns = fields(lines[header]);
  const matches = [];
  for (const line of lines.slice(header + 1)) {
    const row = Object.fromEntries(fields(line).map((value, index) => [columns[index], value]));
    const score = Number(row.score);
    const scientific = row.species || row.classification;
    if (!scientific || !row.score || !Number.isFinite(score)) continue;
    matches.push({ scientific, name: row.common_name || scientific, family: row.family || "", score });
  }
  return matches;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (!process.argv[2]) throw new Error("Provide a local photo path.");
    console.log(JSON.stringify({ matches: await identify(process.argv[2]) }, null, 2));
  } catch (error) {
    console.error(error.code === "ENOENT" ? "BioCLIP CLI missing. Install pybioclip or set BIOCLIP_BIN." : error.stderr?.toString() || error.message);
    process.exitCode = 1;
  }
}
