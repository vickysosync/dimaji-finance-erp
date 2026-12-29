import type { Employee, Role } from "./types";

export type ModuleKey =
  | "clients"
  | "loans"
  | "services"
  | "emi"
  | "payments"
  | "transactions"
  | "income-expenses"
  | "accounts"
  | "documents"
  | "reports"
  | "employees"
  | "settings";

export interface ModuleDef {
  key: ModuleKey;
  label: string;
  actions: { key: string; label: string }[];
}

const crud = [
  { key: "view", label: "View" },
  { key: "create", label: "Add" },
  { key: "edit", label: "Edit" },
  { key: "delete", label: "Delete" },
];

export const MODULES: ModuleDef[] = [
  {
    key: "clients",
    label: "Clients",
    actions: [...crud, { key: "all", label: "See all clients, not only assigned" }],
  },
  {
    key: "loans",
    label: "Loan Management",
    actions: [
      ...crud,
      { key: "approve", label: "Approve or reject" },
      { key: "disburse", label: "Disburse" },
    ],
  },
  {
    key: "services",
    label: "Financial Services",
    actions: [...crud, { key: "assign", label: "Assign to clients" }],
  },
  { key: "emi", label: "EMI Management", actions: [{ key: "view", label: "View" }] },
  {
    key: "payments",
    label: "Payment Collection",
    actions: [
      { key: "view", label: "View" },
      { key: "create", label: "Collect payments" },
    ],
  },
  {
    key: "transactions",
    label: "Transactions",
    actions: [
      { key: "view", label: "View" },
      { key: "edit", label: "Confirm or reverse" },
    ],
  },
  { key: "income-expenses", label: "Income & Expenses", actions: crud },
  { key: "accounts", label: "Accounts", actions: crud },
  {
    key: "documents",
    label: "Documents",
    actions: [
      { key: "view", label: "View" },
      { key: "create", label: "Upload" },
      { key: "delete", label: "Delete" },
    ],
  },
  {
    key: "reports",
    label: "Reports & Analytics",
    actions: [
      { key: "view", label: "Open reports" },
      { key: "operational", label: "Operational reports" },
      { key: "financial", label: "Financial reports" },
    ],
  },
  {
    key: "employees",
    label: "Employee Management",
    actions: [...crud, { key: "permissions", label: "Set role permissions" }],
  },
  {
    key: "settings",
    label: "Settings",
    actions: [
      { key: "view", label: "View" },
      { key: "edit", label: "Change" },
    ],
  },
];

export const ALL_PERMISSIONS = MODULES.flatMap((m) => m.actions.map((a) => `${m.key}.${a.key}`));

const of = (module: ModuleKey, actions: string) => actions.split(" ").map((a) => `${module}.${a}`);

export const DEFAULT_ROLE_PERMISSIONS: Record<Role, string[]> = {
  "Super Admin": ALL_PERMISSIONS,
  Admin: ALL_PERMISSIONS.filter((p) => p !== "employees.permissions" && p !== "employees.delete"),
  Manager: [
    ...of("clients", "view create edit"),
    ...of("loans", "view create edit approve"),
    ...of("services", "view assign"),
    ...of("emi", "view"),
    ...of("payments", "view create"),
    ...of("documents", "view create"),
    ...of("reports", "view operational"),
  ],
  Accountant: [
    ...of("clients", "all"),
    ...of("emi", "view"),
    ...of("payments", "view create"),
    ...of("transactions", "view edit"),
    ...of("income-expenses", "view create edit delete"),
    ...of("accounts", "view create edit delete"),
    ...of("reports", "view financial"),
  ],
  Employee: [
    ...of("clients", "view create"),
    ...of("emi", "view"),
    ...of("payments", "view create"),
  ],
};

export function permissionsFor(user: Employee, roles: Record<Role, string[]>): Set<string> {
  // A Super Admin can never be locked out, whatever is saved.
  if (user.role === "Super Admin") return new Set(ALL_PERMISSIONS);
  return new Set(user.permissions ?? roles[user.role]);
}

/** Permission a page needs; undefined for pages every signed-in person can open. */
export function permissionForPath(pathname: string): string | undefined {
  const segment = pathname.split("/")[1] ?? "";
  return MODULES.some((m) => m.key === segment) ? `${segment}.view` : undefined;
}
