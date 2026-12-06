/** Root SEF-Guard Application connecting the ApplicationShell to all 5 Essential Views. */

import { useEffect, useState } from "react";
import { ApplicationShell, type ViewId } from "./components/layout/ApplicationShell";
import { api } from "./lib/api";
import { OverviewView } from "./features/overview/OverviewView";
import { LguExplorerView } from "./features/lgu-explorer/LguExplorerView";
import { PovertyPeersView } from "./features/poverty-peers/PovertyPeersView";
import { RegionalContextView } from "./features/regional-context/RegionalContextView";
import { DiagnosticsView } from "./features/diagnostics/DiagnosticsView";

export function App() {
  const [activeView, setActiveView] = useState<ViewId>("overview");
  const [apiConnected, setApiConnected] = useState<boolean | null>(null);

  useEffect(() => {
    api
      .getHealth()
      .then((h) => setApiConnected(h.artifacts_loaded))
      .catch(() => setApiConnected(false));
  }, []);

  return (
    <ApplicationShell
      activeView={activeView}
      onSelectView={setActiveView}
      apiConnected={apiConnected}
    >
      {activeView === "overview" && <OverviewView />}
      {activeView === "lgu-explorer" && <LguExplorerView />}
      {activeView === "poverty-peers" && <PovertyPeersView />}
      {activeView === "regional-context" && <RegionalContextView />}
      {activeView === "diagnostics" && <DiagnosticsView />}
    </ApplicationShell>
  );
}

export default App;
