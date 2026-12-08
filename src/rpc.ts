import { defineRpcContract, type PluginRpcHandlers } from "@get-bb/plugin-sdk";
import { z } from "zod";
import {
  accountsStateSchema,
  reloadResultSchema,
  switchInputSchema,
  switchResultSchema,
  type AccountsState,
  type ReloadResult,
  type SwitchResult,
} from "./contracts.js";

export const AGY_ROTATOR_CHANGED = "agy-rotator:accounts-changed";

export const agyRotatorRpcContract = defineRpcContract({
  "accounts.list": {
    input: z.null(),
    output: accountsStateSchema,
  },
  "accounts.refresh": {
    input: z.null(),
    output: accountsStateSchema,
  },
  "accounts.switch": {
    input: switchInputSchema,
    output: switchResultSchema,
  },
  "accounts.next": {
    input: z.null(),
    output: switchResultSchema,
  },
  "provider.reload": {
    input: z.null(),
    output: reloadResultSchema,
  },
});

export interface AgyRotatorService {
  listAccounts: () => Promise<AccountsState>;
  switchAccount: (email: string) => Promise<SwitchResult>;
  switchNext: () => Promise<SwitchResult>;
  reloadProvider: () => Promise<ReloadResult>;
}

export function createRpcHandlers(
  service: AgyRotatorService,
): PluginRpcHandlers<typeof agyRotatorRpcContract> {
  return {
    "accounts.list": () => service.listAccounts(),
    "accounts.refresh": () => service.listAccounts(),
    "accounts.switch": ({ email }) => service.switchAccount(email),
    "accounts.next": () => service.switchNext(),
    "provider.reload": () => service.reloadProvider(),
  };
}
