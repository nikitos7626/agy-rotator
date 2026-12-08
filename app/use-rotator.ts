import { useCallback, useEffect, useRef, useState } from "react";
import {
  useRealtime,
  useRealtimeConnectionState,
  useRpc,
} from "@get-bb/plugin-sdk/app";
import type { AccountsState, SwitchResult } from "../src/contracts.js";
import { AGY_ROTATOR_CHANGED, type agyRotatorRpcContract } from "../src/rpc.js";

export function useRotator() {
  const rpc = useRpc<typeof agyRotatorRpcContract>();
  const connection = useRealtimeConnectionState();
  const [state, setState] = useState<AccountsState | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const mounted = useRef(false);
  const connected = useRef(false);

  const refresh = useCallback(async () => {
    try {
      const next = await rpc.call("accounts.list", null);
      if (mounted.current) {
        setState(next);
        setLoading(false);
      }
    } catch (error) {
      if (mounted.current) {
        setLoading(false);
        setNotice({
          kind: "err",
          text: error instanceof Error ? error.message : "Не удалось загрузить аккаунты.",
        });
      }
    }
  }, [rpc]);

  useEffect(() => {
    mounted.current = true;
    void refresh();
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "hidden") void refresh();
    }, 15_000);
    return () => {
      mounted.current = false;
      window.clearInterval(timer);
    };
  }, [refresh]);

  useEffect(() => {
    if (connection !== "connected") return;
    if (connected.current) void refresh();
    connected.current = true;
  }, [connection, refresh]);

  useRealtime(AGY_ROTATOR_CHANGED, () => {
    void refresh();
  });

  const handleSwitchResult = (res: SwitchResult) => {
    setState(res.state);
    if (res.ok) {
      setNotice({
        kind: "ok",
        text: `Переключено на ${res.email}${res.reloaded ? " · provider-acp перезагружен" : " · reload не выполнен"}`,
      });
    } else {
      const failed = res.targets
        .filter((t) => !t.ok)
        .map((t) => `${t.target}: ${t.message}`)
        .join("; ");
      setNotice({
        kind: "err",
        text: `Ошибка переключения на ${res.email}: ${failed || "неизвестная ошибка"}`,
      });
    }
  };

  const switchAccount = useCallback(
    async (email: string) => {
      setPending(email);
      setNotice(null);
      try {
        const res = await rpc.call("accounts.switch", { email });
        if (mounted.current) handleSwitchResult(res);
      } catch (error) {
        if (mounted.current) {
          setNotice({
            kind: "err",
            text: error instanceof Error ? error.message : "Ошибка переключения.",
          });
        }
      } finally {
        if (mounted.current) setPending(null);
      }
    },
    [rpc],
  );

  const switchNext = useCallback(async () => {
    setPending("__next__");
    setNotice(null);
    try {
      const res = await rpc.call("accounts.next", null);
      if (mounted.current) handleSwitchResult(res);
    } catch (error) {
      if (mounted.current) {
        setNotice({
          kind: "err",
          text: error instanceof Error ? error.message : "Ошибка переключения.",
        });
      }
    } finally {
      if (mounted.current) setPending(null);
    }
  }, [rpc]);

  const reloadProvider = useCallback(async () => {
    setPending("__reload__");
    setNotice(null);
    try {
      const res = await rpc.call("provider.reload", null);
      if (mounted.current) {
        setNotice({
          kind: res.ok ? "ok" : "err",
          text: res.message,
        });
      }
    } catch (error) {
      if (mounted.current) {
        setNotice({
          kind: "err",
          text: error instanceof Error ? error.message : "Ошибка reload.",
        });
      }
    } finally {
      if (mounted.current) setPending(null);
    }
  }, [rpc]);

  return {
    state,
    loading,
    pending,
    notice,
    refresh,
    switchAccount,
    switchNext,
    reloadProvider,
  };
}

export type RotatorController = ReturnType<typeof useRotator>;
