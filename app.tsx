import {
  definePluginApp,
  experimental_usePluginId,
} from "@get-bb/plugin-sdk/app";
import { AccountList } from "./app/account-list.js";
import { useRotator } from "./app/use-rotator.js";
import "./app/styles.css";

function AgyRotatorView() {
  const rotator = useRotator();
  return <AccountList rotator={rotator} />;
}

function AgyRotatorPanel() {
  const pluginId = experimental_usePluginId();
  return (
    <div
      className="ar-panel"
      data-bb-plugin={pluginId}
      data-bb-plugin-root={pluginId}
    >
      <AgyRotatorView />
    </div>
  );
}

export default definePluginApp((app) => {
  app.slots.navPanel({
    id: "agy-rotator",
    title: "AGY Rotator",
    icon: "RefreshCw",
    path: "agy-rotator",
    component: AgyRotatorPanel,
  });
});
