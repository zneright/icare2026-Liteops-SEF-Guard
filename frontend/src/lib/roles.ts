/** Role views: the same rulebook and data, shown as each user needs it.
 * A view, not a login: nothing here grants or limits access, and every figure shown is public data.
 * Every legal reference below was checked against the official text (links in LEGAL_SOURCES). */

export type RoleId = "public" | "lgu" | "deped" | "dilg" | "dbm" | "all";

export interface RoleMeta {
  id: RoleId;
  label: string;
  short: string;
  who: string;
  question: string;
  /** Legal basis for what this view does, by key into LEGAL_SOURCES. */
  basis: Array<keyof typeof LEGAL_SOURCES>;
}

export const LEGAL_SOURCES = {
  ra7160_235: {
    cite: "RA 7160 (Local Government Code), Sec. 235",
    says: "Provinces, cities and Metro Manila municipalities may levy an extra 1% tax on real property for the Special Education Fund.",
    url: "https://lawphil.net/statutes/repacts/ra1991/ra_7160_1991.html",
  },
  ra7160_272: {
    cite: "RA 7160, Sec. 272",
    says: "SEF proceeds are released automatically to the Local School Board, for school operation and maintenance, building construction and repair, facilities and equipment, educational research, books and periodicals, and sports, as the board approves. In provinces they are split equally between the provincial and municipal boards.",
    url: "https://lawphil.net/statutes/repacts/ra1991/ra_7160_1991.html",
  },
  ra7160_98_100: {
    cite: "RA 7160, Secs. 98–100",
    says: "Every province, city and municipality has a Local School Board, co-chaired by the local chief executive and the DepEd schools official for the area, with the treasurer, the parents-teachers federation president and teachers' and non-teaching staff representatives. It sets the annual SEF budget, authorises the treasurer to disburse it, and meets at least once a month.",
    url: "https://lawphil.net/statutes/repacts/ra1991/ra_7160_1991.html",
  },
  jc2025: {
    cite: "DepEd–DBM–DILG–DOF Joint Circular No. 01, s. 2025 (Omnibus Guidelines on the Use of the SEF)",
    says: "The current national guidelines on how the SEF may be used, planned and reported.",
    url: "https://www.dbm.gov.ph/index.php/joint-circulars?view=article&id=3897%3Ajoint-circular-no-1-s-2025-deped-dbm-dilg-dof&catid=390",
  },
  ra11292: {
    cite: "RA 11292 (Seal of Good Local Governance Act of 2019), Secs. 5(a) and 7(a), 7(e)",
    says: "The SGLG covers good financial administration and programs for sustainable education, and its Council must consider that LGUs may not be similarly situated when setting indicators.",
    url: "https://lawphil.net/statutes/repacts/ra2019/ra_11292_2019.html",
  },
  ra12009: {
    cite: "RA 12009 (New Government Procurement Act, 2024)",
    says: "Governs how LGUs buy goods, works and services, including what the SEF pays for.",
    url: "https://lawphil.net/statutes/repacts/ra2024/ra_12009_2024.html",
  },
  fdp: {
    cite: "DILG Full Disclosure Policy",
    says: "LGUs post their financial documents in public places and on the DILG Full Disclosure Policy Portal.",
    url: "https://fdpp.dilg.gov.ph/fdpp/about",
  },
} as const;

export type LegalKey = keyof typeof LEGAL_SOURCES;

export const ROLES: RoleMeta[] = [
  {
    id: "public",
    label: "Citizen, parent, teacher or media",
    short: "Public",
    who: "Anyone who wants to know how their town uses its school money",
    question: "Is my town spending its school money?",
    basis: ["ra7160_235", "ra7160_272", "ra7160_98_100", "fdp"],
  },
  {
    id: "lgu",
    label: "LGU and Local School Board",
    short: "LGU / School Board",
    who: "Mayor or governor, treasurer, budget officer, school board members",
    question: "How do we compare with towns like ours, and what do we fix?",
    basis: ["ra7160_98_100", "ra7160_272", "jc2025", "ra12009"],
  },
  {
    id: "deped",
    label: "DepEd Regional Director or Schools Division Superintendent",
    short: "DepEd RD / SDS",
    who: "School board co-chair and regional education planners",
    question: "Where do learning gaps and unspent SEF meet in my region?",
    basis: ["ra7160_98_100", "jc2025", "ra12009"],
  },
  {
    id: "dilg",
    label: "DILG SGLG Secretariat or BLGS assessor",
    short: "DILG assessor",
    who: "Governance assessors and field officers",
    question: "Is this LGU's SEF use in line with LGUs like it?",
    basis: ["ra11292", "jc2025", "fdp"],
  },
  {
    id: "dbm",
    label: "DBM or DepEd Central Planning",
    short: "DBM / Planning",
    who: "National budget and grant planners",
    question: "Which regions need help spending, and which need more resources?",
    basis: ["jc2025", "ra7160_272"],
  },
  {
    id: "all",
    label: "Show everything",
    short: "Everything",
    who: "Analysts and reviewers who want all four steps",
    question: "All tools: Situation, Priorities, Options, Decide & Export",
    basis: ["ra7160_272", "jc2025"],
  },
];

export const roleMeta = (id: RoleId) => ROLES.find((r) => r.id === id) ?? ROLES[ROLES.length - 1];

const KEY = "sef-guard-role";

export function loadRole(): RoleId | null {
  try {
    const v = window.localStorage.getItem(KEY);
    return ROLES.some((r) => r.id === v) ? (v as RoleId) : null;
  } catch {
    return null;
  }
}

export function saveRole(id: RoleId) {
  try {
    window.localStorage.setItem(KEY, id);
  } catch {
    /* private mode */
  }
}
