import type { BbPluginApi } from "@get-bb/plugin-sdk";
import {
  defaultAccountsFilePath,
  pickNextAccount,
  readAccountsState,
} from "./accounts.js";
import type { SwitchResult } from "./contracts.js";
import { reloadAcpProvider, type ExecBbFn } from "./provider-reload.js";
import {
  AGY_ROTATOR_CHANGED,
  agyRotatorRpcContract,
  createRpcHandlers,
  type AgyRotatorService,
} from "./rpc.js";
import { switchAccountTargets, type ExecCliFn } from "./switcher.js";

export interface AgyRotatorPluginOptions {
  accountsFilePath?: string;
  cliPath?: string;
  execCli?: ExecCliFn;
  execBb?: ExecBbFn;
}

export function createAgyRotatorPlugin(
  options: AgyRotatorPluginOptions = {},
) {
  return async function agyRotatorPlugin(bb: BbPluginApi): Promise<void> {
    const accountsFilePath =
      options.accountsFilePath ?? defaultAccountsFilePath();

    const performSwitch = async (email: string): Promise<SwitchResult> => {
      bb.log.info(`Switching Antigravity account to ${email}...`);
      const targets = await switchAccountTargets(email, {
        cliPath: options.cliPath,
        execCli: options.execCli,
      });
      const allOk = targets.length > 0 && targets.every((t) => t.ok);
      const reload = allOk
        ? await reloadAcpProvider(options.execBb)
        : { ok: false, message: "Пропущено из-за ошибки переключения." };
      const state = await readAccountsState(accountsFilePath);

      if (allOk) {
        bb.log.info(
          `Switched Antigravity account to ${email} (reload: ${reload.ok ? "ok" : "failed"}).`,
        );
      } else {
        bb.log.warn(
          `Failed to switch Antigravity account to ${email}: ${targets
            .filter((t) => !t.ok)
            .map((t) => `${t.target}: ${t.message}`)
            .join("; ")}`,
        );
      }

      bb.realtime.publish(AGY_ROTATOR_CHANGED, {});
      return {
        ok: allOk,
        email,
        targets,
        reloaded: reload.ok,
        reloadMessage: reload.message,
        state,
      };
    };

    const service: AgyRotatorService = {
      listAccounts: () => readAccountsState(accountsFilePath),
      switchAccount: (email) => performSwitch(email),
      switchNext: async () => {
        const current = await readAccountsState(accountsFilePath);
        const next = pickNextAccount(current);
        if (!next) {
          throw new Error("Нет доступных аккаунтов для переключения.");
        }
        return performSwitch(next.email);
      },
      reloadProvider: async () => {
        const res = await reloadAcpProvider(options.execBb);
        bb.log.info(`provider-acp reload: ${res.ok ? "ok" : "failed"} (${res.message})`);
        return res;
      },
    };

    bb.rpc.register(agyRotatorRpcContract, createRpcHandlers(service));
  };
}

export default createAgyRotatorPlugin();
