import { experimental_Icon as Icon } from "@get-bb/plugin-sdk/app";
import type { Account, AccountsState, QuotaBucket } from "../src/contracts.js";
import type { RotatorController } from "./use-rotator.js";

function targetBadges(account: Account, state: AccountsState): string[] {
  const badges: string[] = [];
  if (state.currentAgyId === account.id) badges.push("AGY");
  if (state.currentIdeId === account.id) badges.push("IDE");
  if (state.currentClassicId === account.id) badges.push("Classic");
  return badges;
}

function quotaTone(pct: number): "high" | "mid" | "low" {
  if (pct >= 50) return "high";
  if (pct >= 15) return "mid";
  return "low";
}

function formatReset(resetTime: string | null): string | null {
  if (!resetTime) return null;
  const date = new Date(resetTime);
  if (Number.isNaN(date.getTime())) return null;
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) {
    return new Intl.DateTimeFormat("ru", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  }
  return new Intl.DateTimeFormat("ru", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function QuotaLine({ label, bucket }: { label: string; bucket: QuotaBucket | null }) {
  if (!bucket) return null;
  const tone = quotaTone(bucket.percentage);
  const reset = formatReset(bucket.resetTime);
  return (
    <div className="ar-quota-row">
      <span className="ar-quota-label">{label}</span>
      <span className="ar-quota-bar" aria-hidden="true">
        <span
          className={`ar-quota-fill ar-quota-${tone}`}
          style={{ width: `${bucket.percentage}%` }}
        />
      </span>
      <span className={`ar-quota-pct ar-quota-text-${tone}`}>{bucket.percentage}%</span>
      {reset && <span className="ar-quota-reset">↻ {reset}</span>}
    </div>
  );
}

export function AccountList({ rotator }: { rotator: RotatorController }) {
  const { state, loading, pending, notice, refresh, switchAccount, switchNext, reloadProvider } =
    rotator;

  const activeAgy = state?.accounts.find((a) => a.id === state.currentAgyId) ?? null;

  return (
    <section className="ar-ui">
      <header className="ar-header">
        <div>
          <h2>Antigravity Rotator</h2>
          <p className="ar-muted">
            {activeAgy
              ? `Текущий AGY: ${activeAgy.email} (${activeAgy.name})`
              : "Текущий аккаунт не выбран"}
          </p>
        </div>
        <div className="ar-actions">
          <button
            type="button"
            className="ar-btn ar-btn-primary"
            disabled={pending !== null || !state || state.accounts.length === 0}
            onClick={() => void switchNext()}
          >
            <Icon name="RefreshCw" />
            <span>{pending === "__next__" ? "Переключение..." : "Следующий"}</span>
          </button>
          <button
            type="button"
            className="ar-btn"
            disabled={pending !== null}
            onClick={() => void reloadProvider()}
            title="Перезагрузить provider-acp в bb"
          >
            <span>{pending === "__reload__" ? "Reload..." : "Reload ACP"}</span>
          </button>
          <button
            type="button"
            className="ar-btn"
            disabled={pending !== null}
            onClick={() => void refresh()}
            title="Обновить список из accounts.json"
          >
            <span>Обновить</span>
          </button>
        </div>
      </header>

      {notice && (
        <div className={`ar-notice ar-notice-${notice.kind}`} role="status">
          {notice.text}
        </div>
      )}

      {loading && !state ? (
        <p className="ar-muted">Загрузка аккаунтов...</p>
      ) : !state || state.accounts.length === 0 ? (
        <div className="ar-empty">
          <p>Аккаунты не найдены.</p>
          <p className="ar-muted">Файл: {state?.accountsFilePath ?? "~/.antigravity_tools/accounts.json"}</p>
        </div>
      ) : (
        <div className="ar-table-wrap">
          <table className="ar-table">
            <thead>
              <tr>
                <th>Аккаунт</th>
                <th>Лимиты</th>
                <th>Активные targets</th>
                <th className="ar-col-action">Действие</th>
              </tr>
            </thead>
            <tbody>
              {state.accounts.map((account) => {
                const badges = targetBadges(account, state);
                const isAllActive = badges.length === 3;
                const isSwitching = pending === account.email;

                return (
                  <tr
                    key={account.id}
                    className={isAllActive ? "ar-row-active" : undefined}
                  >
                    <td>
                      <div className="ar-account-email">{account.email}</div>
                      <div className="ar-account-name">
                        {account.name}
                        {account.disabled && (
                          <span className="ar-badge ar-badge-warn">disabled</span>
                        )}
                      </div>
                    </td>
                    <td>
                      {account.quota ? (
                        <div className="ar-quota-list">
                          <QuotaLine label="Gemini" bucket={account.quota.gemini} />
                          <QuotaLine label="Claude/GPT" bucket={account.quota.claude} />
                        </div>
                      ) : (
                        <span className="ar-muted">—</span>
                      )}
                    </td>
                    <td>
                      <div className="ar-badges">
                        {badges.length > 0 ? (
                          badges.map((b) => (
                            <span key={b} className="ar-badge ar-badge-ok">
                              {b}
                            </span>
                          ))
                        ) : (
                          <span className="ar-muted">—</span>
                        )}
                      </div>
                    </td>
                    <td className="ar-col-action">
                      <button
                        type="button"
                        className={`ar-btn ${isAllActive ? "ar-btn-active" : ""}`}
                        disabled={pending !== null || account.disabled || isAllActive}
                        onClick={() => void switchAccount(account.email)}
                      >
                        {isSwitching
                          ? "Переключение..."
                          : isAllActive
                            ? "Активен"
                            : "Выбрать"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {state && (
        <footer className="ar-footer ar-muted">
          <span>Источник: {state.accountsFilePath}</span>
          <span>Аккаунтов: {state.accounts.length}</span>
        </footer>
      )}
    </section>
  );
}
