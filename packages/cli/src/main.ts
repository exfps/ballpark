import { readFile, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { evaluate, readModelText, workbookFileName, type Controls, type Method, type Model } from "@ballpark/engine";
import { buildWorkbook, workbookBytes } from "@ballpark/excel";
import { renderReport, summary } from "./report";

export const VERSION = "0.0.0";

export const HELP = `ballpark: DCF and comparable-company valuation from a model file

Usage
  ballpark validate <model.json>
  ballpark value    <model.json> [--method gordon|exit] [--rate 0.09] [--json]
  ballpark export   <model.json> [--method gordon|exit] [--rate 0.09] [-o out.xlsx]

Commands
  validate   Check a model file and list every problem with its field path.
  value      Print the valuation: key figures, cash flows, sensitivity, value ranges.
  export     Write an Excel workbook with live formulas.

Options
  --method   Terminal value method: gordon (perpetual growth, default) or exit.
  --rate     Discount rate as a decimal (0.09 for 9%). Default: the WACC in the model.
  --json     value only: print the main figures as JSON instead of a report.
  -o, --out  export only: output file. Default: named after the company and date.
  -h, --help, --version

The model format is described in docs/model-format.md.
Research tool, not investment advice.`;

export type Io = {
  out: (text: string) => void;
  err: (text: string) => void;
  readText: (path: string) => Promise<string>;
  writeBytes: (path: string, bytes: Uint8Array) => Promise<void>;
  today: () => string;
};

export const nodeIo: Io = {
  out: (t) => process.stdout.write(`${t}\n`),
  err: (t) => process.stderr.write(`${t}\n`),
  readText: (p) => readFile(p, "utf8"),
  writeBytes: (p, b) => writeFile(p, b),
  today: () => new Date().toISOString().slice(0, 10),
};

type Parsed = { command: string; file: string; controls: Controls; json: boolean; out: string | null };

function parse(argv: string[]): Parsed | { error: string } | "help" | "version" {
  let values;
  let positionals;
  try {
    ({ values, positionals } = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        method: { type: "string" },
        rate: { type: "string" },
        json: { type: "boolean", default: false },
        out: { type: "string", short: "o" },
        help: { type: "boolean", short: "h", default: false },
        version: { type: "boolean", default: false },
      },
    }));
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not read the options." };
  }
  if (values.help) return "help";
  if (values.version) return "version";
  const [command, file, ...extra] = positionals;
  if (!command) return "help";
  if (!["validate", "value", "export"].includes(command)) return { error: `Unknown command "${command}". Use validate, value or export.` };
  if (!file) return { error: `The ${command} command needs a model file.` };
  if (extra.length > 0) return { error: `Unexpected extra argument "${extra[0]}".` };

  const methodText = values.method ?? "gordon";
  if (methodText !== "gordon" && methodText !== "exit") return { error: `--method must be "gordon" or "exit", not "${methodText}".` };
  let rateOverride: number | null = null;
  if (values.rate !== undefined) {
    const r = Number(values.rate);
    if (values.rate.trim() === "" || !Number.isFinite(r) || r <= 0 || r >= 1) {
      return { error: `--rate must be a decimal between 0 and 1, such as 0.09 for 9%. Got "${values.rate}".` };
    }
    rateOverride = r;
  }
  if (values.json && command !== "value") return { error: "--json only applies to the value command." };
  if (values.out !== undefined && command !== "export") return { error: "--out only applies to the export command." };
  return { command, file, controls: { method: methodText as Method, rateOverride }, json: values.json ?? false, out: values.out ?? null };
}

/** Runs the tool and returns the process exit code: 0 on success, 1 on any problem with the input. */
export async function run(argv: string[], io: Io = nodeIo): Promise<number> {
  const p = parse(argv);
  if (p === "help") {
    io.out(HELP);
    return 0;
  }
  if (p === "version") {
    io.out(VERSION);
    return 0;
  }
  if ("error" in p) {
    io.err(`ballpark: ${p.error}`);
    io.err('Run "ballpark --help" for usage.');
    return 1;
  }

  let text: string;
  try {
    text = await io.readText(p.file);
  } catch {
    io.err(`ballpark: cannot read "${p.file}".`);
    return 1;
  }
  const loaded = readModelText(text);
  if (!loaded.ok) {
    io.err(`${p.file} is not a valid model:`);
    for (const problem of loaded.problems) io.err(`  ${problem}`);
    return 1;
  }
  const model: Model = loaded.model;

  if (p.command === "validate") {
    io.out(`${p.file} is a valid model: ${model.meta.name}, valuation date ${model.meta.valuationDate}.`);
    return 0;
  }

  const result = evaluate(model, p.controls);
  if (!result.ok) {
    io.err(`Cannot value this model: ${result.message} (${result.code})`);
    return 1;
  }

  if (p.command === "value") {
    io.out(p.json ? JSON.stringify(summary(model, result.value, p.controls.method), null, 2) : renderReport(model, result.value, p.controls.method));
    return 0;
  }

  const built = await buildWorkbook(model, p.controls, { generatedOn: io.today() });
  if (!built.ok) {
    io.err(`Cannot export this model: ${built.message}`);
    return 1;
  }
  const target = p.out ?? workbookFileName(model);
  try {
    await io.writeBytes(target, await workbookBytes(built.workbook));
  } catch {
    io.err(`ballpark: cannot write "${target}".`);
    return 1;
  }
  io.out(`Wrote ${target}`);
  return 0;
}

// Run when executed directly, not when imported by the tests.
const entry = process.argv[1] ?? "";
if (entry.endsWith("ballpark.mjs") || entry.endsWith("main.ts")) {
  run(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (e) => {
      process.stderr.write(`ballpark: unexpected error: ${e instanceof Error ? e.message : String(e)}\n`);
      process.exit(2);
    },
  );
}
