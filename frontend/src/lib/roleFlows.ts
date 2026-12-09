/** Each role's own step bar. Every role keeps the 3D map as a step; "Show everything" keeps the four policy steps. */

import { NAV_TABS, type NavTab } from "../components/layout/ApplicationShell";
import type { RoleId } from "./roles";

const step = (id: NavTab["id"], n: number, label: string, verb: string, hint: string): NavTab => ({ id, step: n, label, verb, hint });

export const ROLE_FLOWS: Record<RoleId, NavTab[]> = {
  public: [
    step("home", 1, "My town", "Is my town spending?", "Plain-language scorecard for your town and how to take part"),
    step("map", 2, "Map", "Where is the gap?", "See unspent school money across the country on the 3D map"),
    step("lab", 3, "Evidence", "Where do the numbers come from?", "National summary, data sources and downloads"),
  ],
  lgu: [
    step("home", 1, "Our LGU", "How do we compare?", "Peer benchmark against LGUs in the same PSA poverty group"),
    step("map", 2, "Map", "Where do we sit?", "Your LGU among its neighbours on the 3D map"),
    step("case", 3, "Case File", "Decision 1", "The decision for your LGU, how it was reached, and the case your office records"),
    step("lab", 4, "Report", "What do we report?", "Evidence, sources and downloads"),
  ],
  deped: [
    step("home", 1, "My region", "Where do gaps meet?", "Regional learning results beside unspent SEF and the clinic list"),
    step("map", 2, "Map", "Where is the gap?", "Unspent SEF by LGU and by region on the 3D map"),
    step("triage", 3, "Clinic list", "Who needs what?", "Every LGU on a rulebook track; open any Case File"),
    step("planner", 4, "Options", "Decision 2", "Who gets a clinic first: compare ways to pick LGUs for the clinics you can run"),
  ],
  dilg: [
    step("home", 1, "Assessment", "In line with peers?", "Each LGU checked against its poverty-peer median"),
    step("map", 2, "Map", "Where is the gap?", "Unspent SEF by LGU and by region on the 3D map"),
    step("triage", 3, "All LGUs", "Who needs what?", "Every LGU on a rulebook track; open any Case File"),
    step("lab", 4, "Evidence & export", "What do we file?", "Evidence, sources, the case register and downloads"),
  ],
  dbm: [
    step("home", 1, "Regions", "Help or resources?", "Regions by SEF spent and learning need"),
    step("map", 2, "Map", "Where is the gap?", "The 17 regions and every LGU on the 3D map"),
    step("planner", 3, "Options", "Decision 2", "Who gets a clinic first: compare ways to pick LGUs for the clinics available"),
    step("lab", 4, "Decide & Export", "Decision 3", "All three decisions on one page, printable as the memo"),
  ],
  all: NAV_TABS,
};
