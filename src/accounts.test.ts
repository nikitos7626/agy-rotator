import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { pickNextAccount, readAccountsState } from "./accounts.js";
import { reloadAcpProvider } from "./provider-reload.js";
import { switchAccountTargets } from "./switcher.js";

const tempDirs: string[] = [];

async function makeTempAccountsFile(data: unknown): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "agy-rotator-test-"));
  tempDirs.push(dir);
  const filePath = path.join(dir, "accounts.json");
  await fs.writeFile(filePath, JSON.stringify(data), "utf-8");
  return filePath;
}

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => fs.rm(dir, { recursive: true, force: true })),
  );
});

describe("readAccountsState", () => {
  it("returns empty state when file is missing", async () => {
    const missing = path.join(os.tmpdir(), "nonexistent-agy-accounts.json");
    const state = await readAccountsState(missing);
    expect(state.accounts).toEqual([]);
    expect(state.currentAgyId).toBeNull();
  });

  it("parses accounts without leaking token fields", async () => {
    const file = await makeTempAccountsFile({
      accounts: [
        {
          id: "acc-1",
          email: "one@example.com",
          name: "First",
          disabled: false,
          last_used: 1700000000,
          refresh_token: "secret-refresh",
          access_token: "secret-access",
        },
        {
          id: "acc-2",
          email: "two@example.com",
          name: "Second",
          disabled: true,
        },
      ],
      current_agy_account_id: "acc-1",
      current_ide_account_id: "acc-2",
      current_classic_account_id: "acc-1",
    });

    const state = await readAccountsState(file);
    expect(state.accounts).toHaveLength(2);
    expect(state.currentAgyId).toBe("acc-1");
    expect(state.currentIdeId).toBe("acc-2");
    expect(state.currentClassicId).toBe("acc-1");
    expect(JSON.stringify(state)).not.toContain("secret-refresh");
    expect(JSON.stringify(state)).not.toContain("secret-access");
  });
});

describe("pickNextAccount", () => {
  it("rotates round-robin skipping disabled accounts", () => {
    const state = {
      accounts: [
        { id: "1", email: "a@example.com", name: "A", disabled: false, lastUsed: null, quota: null },
        { id: "2", email: "b@example.com", name: "B", disabled: true, lastUsed: null, quota: null },
        { id: "3", email: "c@example.com", name: "C", disabled: false, lastUsed: null, quota: null },
      ],
      currentAgyId: "1",
      currentIdeId: "1",
      currentClassicId: "1",
      accountsFilePath: "accounts.json",
    };

    expect(pickNextAccount(state)?.email).toBe("c@example.com");
    expect(pickNextAccount({ ...state, currentAgyId: "3" })?.email).toBe("a@example.com");
  });
});

describe("switchAccountTargets", () => {
  it("switches acp, agy, ide, and classic targets", async () => {
    const execCli = vi.fn().mockResolvedValue({ stdout: "OK", stderr: "" });
    const results = await switchAccountTargets("user@example.com", {
      cliPath: "C:/mock/antigravity-tools.exe",
      execCli,
    });

    expect(results).toHaveLength(4);
    expect(results.every((r) => r.ok)).toBe(true);
    expect(execCli).toHaveBeenNthCalledWith(1, "C:/mock/antigravity-tools.exe", [
      "switch",
      "user@example.com",
      "--target",
      "acp",
    ]);
    expect(execCli).toHaveBeenNthCalledWith(2, "C:/mock/antigravity-tools.exe", [
      "switch",
      "user@example.com",
      "--target",
      "agy",
    ]);
    expect(execCli).toHaveBeenNthCalledWith(3, "C:/mock/antigravity-tools.exe", [
      "switch",
      "user@example.com",
      "--target",
      "ide",
    ]);
    expect(execCli).toHaveBeenNthCalledWith(4, "C:/mock/antigravity-tools.exe", [
      "switch",
      "user@example.com",
      "--target",
      "classic",
    ]);
  });
});

describe("reloadAcpProvider", () => {
  it("calls bb plugin reload provider-acp", async () => {
    const execBb = vi.fn().mockResolvedValue({ stdout: "running", stderr: "" });
    const res = await reloadAcpProvider(execBb);
    expect(res.ok).toBe(true);
    expect(execBb).toHaveBeenCalledWith(["plugin", "reload", "provider-acp"]);
  });

  it("returns ok=false on error", async () => {
    const execBb = vi.fn().mockRejectedValue(new Error("bb not running"));
    const res = await reloadAcpProvider(execBb);
    expect(res.ok).toBe(false);
    expect(res.message).toContain("bb not running");
  });
});
