import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export type SwitchTarget = "acp" | "agy" | "ide" | "classic";

export interface TargetSwitchOutcome {
  target: SwitchTarget;
  ok: boolean;
  message: string;
}

export type ExecCliFn = (
  cliPath: string,
  args: string[],
) => Promise<{ stdout: string; stderr: string }>;

export function defaultAntigravityCliPath(): string {
  const override = process.env.AGY_ROTATOR_CLI_PATH?.trim();
  if (override) return override;
  const localAppData =
    process.env.LOCALAPPDATA?.trim() ||
    path.join(os.homedir(), "AppData", "Local");
  return path.join(localAppData, "Antigravity Tools", "antigravity-tools.exe");
}

async function defaultExecCli(
  cliPath: string,
  args: string[],
): Promise<{ stdout: string; stderr: string }> {
  return execFileAsync(cliPath, args, {
    timeout: 15_000,
    windowsHide: true,
  });
}

export async function switchAccountTargets(
  email: string,
  options: {
    cliPath?: string;
    execCli?: ExecCliFn;
  } = {},
): Promise<TargetSwitchOutcome[]> {
  const cliPath = options.cliPath ?? defaultAntigravityCliPath();
  const execCli = options.execCli ?? defaultExecCli;

  if (!options.execCli) {
    try {
      await fs.access(cliPath);
    } catch {
      return [
        {
          target: "agy",
          ok: false,
          message: `CLI не найден: ${cliPath}`,
        },
      ];
    }
  }

  const targets: { target: SwitchTarget; args: string[] }[] = [
    { target: "acp", args: ["switch", email, "--target", "acp"] },
    { target: "agy", args: ["switch", email, "--target", "agy"] },
    { target: "ide", args: ["switch", email, "--target", "ide"] },
    { target: "classic", args: ["switch", email, "--target", "classic"] },
  ];

  const results: TargetSwitchOutcome[] = [];
  for (const item of targets) {
    try {
      const { stdout, stderr } = await execCli(cliPath, item.args);
      const output = [stdout, stderr].filter(Boolean).join("\n").trim();
      results.push({
        target: item.target,
        ok: true,
        message: output || "Switched",
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : String(error);
      results.push({
        target: item.target,
        ok: false,
        message,
      });
    }
  }

  return results;
}
