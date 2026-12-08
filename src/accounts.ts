import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { Account, AccountQuota, AccountsState, QuotaBucket } from "./contracts.js";

interface RawAccount {
  id?: unknown;
  email?: unknown;
  name?: unknown;
  disabled?: unknown;
  last_used?: unknown;
}

interface RawQuotaModel {
  name?: unknown;
  percentage?: unknown;
  reset_time?: unknown;
}

interface RawAccountDetailFile {
  quota?: {
    models?: unknown;
  } | null;
}

interface RawAccountsFile {
  accounts?: unknown;
  current_agy_account_id?: unknown;
  current_ide_account_id?: unknown;
  current_classic_account_id?: unknown;
  current_account_id?: unknown;
}

export function defaultAccountsFilePath(): string {
  const override = process.env.AGY_ROTATOR_ACCOUNTS_PATH?.trim();
  if (override) return override;
  return path.join(os.homedir(), ".antigravity_tools", "accounts.json");
}

function asStringOrNull(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

function toQuotaBucket(model: RawQuotaModel | undefined): QuotaBucket | null {
  if (!model || typeof model.percentage !== "number" || !Number.isFinite(model.percentage)) {
    return null;
  }
  const percentage = Math.max(0, Math.min(100, Math.round(model.percentage)));
  const resetTime = asStringOrNull(model.reset_time);
  return { percentage, resetTime };
}

function extractQuota(raw: RawAccountDetailFile): AccountQuota | null {
  const models = Array.isArray(raw.quota?.models)
    ? (raw.quota?.models as RawQuotaModel[])
    : [];
  if (models.length === 0) return null;

  const findByPattern = (pattern: RegExp) =>
    models.find((m) => typeof m.name === "string" && pattern.test(m.name));

  const geminiModel =
    findByPattern(/^gemini-4-hydrogen/i) ??
    findByPattern(/^gemini-/i);
  const claudeModel =
    findByPattern(/^claude-opus/i) ??
    findByPattern(/^claude-/i) ??
    findByPattern(/^gpt-/i);

  const gemini = toQuotaBucket(geminiModel);
  const claude = toQuotaBucket(claudeModel);
  if (!gemini && !claude) return null;
  return { gemini, claude };
}

async function readAccountQuota(accountsDir: string, id: string): Promise<AccountQuota | null> {
  try {
    const raw = await fs.readFile(path.join(accountsDir, `${id}.json`), "utf-8");
    return extractQuota(JSON.parse(raw) as RawAccountDetailFile);
  } catch {
    return null;
  }
}

function normalizeAccount(raw: RawAccount): Omit<Account, "quota"> | null {
  if (typeof raw.id !== "string" || raw.id.trim().length === 0) return null;
  if (typeof raw.email !== "string" || !raw.email.includes("@")) return null;
  return {
    id: raw.id,
    email: raw.email.trim(),
    name: typeof raw.name === "string" ? raw.name : raw.email.trim(),
    disabled: raw.disabled === true,
    lastUsed: typeof raw.last_used === "number" && Number.isFinite(raw.last_used) ? raw.last_used : null,
  };
}

export async function readAccountsState(
  filePath: string = defaultAccountsFilePath(),
): Promise<AccountsState> {
  let content: string;
  try {
    content = await fs.readFile(filePath, "utf-8");
  } catch (error) {
    const code = (error as NodeJS.ErrnoException | null)?.code;
    if (code === "ENOENT") {
      return {
        accounts: [],
        currentAgyId: null,
        currentIdeId: null,
        currentClassicId: null,
        accountsFilePath: filePath,
      };
    }
    throw error;
  }

  const parsed = JSON.parse(content) as RawAccountsFile;
  const rawList = Array.isArray(parsed.accounts) ? (parsed.accounts as RawAccount[]) : [];
  const baseAccounts = rawList
    .map(normalizeAccount)
    .filter((item): item is Omit<Account, "quota"> => item !== null);

  const accountsDir = path.join(path.dirname(filePath), "accounts");
  const accounts: Account[] = await Promise.all(
    baseAccounts.map(async (acc) => ({
      ...acc,
      quota: await readAccountQuota(accountsDir, acc.id),
    })),
  );

  return {
    accounts,
    currentAgyId:
      asStringOrNull(parsed.current_agy_account_id) ??
      asStringOrNull(parsed.current_account_id),
    currentIdeId: asStringOrNull(parsed.current_ide_account_id),
    currentClassicId: asStringOrNull(parsed.current_classic_account_id),
    accountsFilePath: filePath,
  };
}

export function pickNextAccount(state: AccountsState): Account | null {
  const enabled = state.accounts.filter((a) => !a.disabled);
  if (enabled.length === 0) return null;
  if (enabled.length === 1) return enabled[0];

  const currentIdx = enabled.findIndex((a) => a.id === state.currentAgyId);
  if (currentIdx === -1) return enabled[0];
  return enabled[(currentIdx + 1) % enabled.length];
}
