import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { ReloadResult } from "./contracts.js";

const execFileAsync = promisify(execFile);

export type ExecBbFn = (args: string[]) => Promise<{ stdout: string; stderr: string }>;

async function defaultExecBb(
  args: string[],
): Promise<{ stdout: string; stderr: string }> {
  return execFileAsync("bb", args, {
    timeout: 15_000,
    windowsHide: true,
    shell: process.platform === "win32",
  });
}

async function stopAgyAcpProcesses(): Promise<void> {
  if (process.platform !== "win32") return;
  try {
    await execFileAsync("taskkill", ["/F", "/IM", "agy_acp_server.exe"], {
      timeout: 10_000,
      windowsHide: true,
    });
  } catch {
    // Ignore if no agy_acp_server.exe process is currently running.
  }
}

export async function reloadAcpProvider(
  execBb: ExecBbFn = defaultExecBb,
): Promise<ReloadResult> {
  try {
    if (execBb === defaultExecBb) {
      await stopAgyAcpProcesses();
    }
    const { stdout, stderr } = await execBb([
      "plugin",
      "reload",
      "provider-acp",
    ]);
    const text = [stdout, stderr].filter(Boolean).join(" ").trim();
    return {
      ok: true,
      message: text || "agy_acp_server перезапущен, provider-acp перезагружен",
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      ok: false,
      message: `Не удалось перезагрузить provider-acp: ${message}`,
    };
  }
}
