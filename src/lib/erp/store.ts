import { useSyncExternalStore } from "react";
import { fmtDate, inr, todayIso } from "./format";
import { permissionsFor } from "./permissions";
import { createSeed, DB_VERSION } from "./seed";
import type {
  AccountEntry,
  Activity,
  ActivityKind,
  Assignment,
  Client,
  CounterKey,
  Db,
  DocumentRec,
  Employee,
  Entry,
  Loan,
  Role,
  Service,
  Settings,
  Txn,
  TxnStatus,
} from "./types";

const DB_KEY = "dimaji-erp-data";
const SESSION_KEY = "dimaji-erp-session";
const EMAIL_KEY = "dimaji-erp-email";

export interface Snapshot {
  db: Db;
  userId: string;
}

let snapshot: Snapshot | null = null;
const listeners = new Set<() => void>();

function readDb(): Db {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Db;
      if (parsed.version === DB_VERSION) return parsed;
    }
  } catch {
    // Unreadable data falls back to a fresh demo book.
  }
  const seeded = createSeed(todayIso());
  persist(seeded);
  return seeded;
}

function persist(db: Db): boolean {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
    return true;
  } catch {
    return false;
  }
}

function readSession(): string {
  try {
    return sessionStorage.getItem(SESSION_KEY) ?? localStorage.getItem(SESSION_KEY) ?? "";
  } catch {
    return "";
  }
}

function getSnapshot(): Snapshot {
  snapshot ??= { db: readDb(), userId: readSession() };
  return snapshot;
}

function set(next: Snapshot) {
  snapshot = next;
  listeners.forEach((l) => l());
}

function onStorage(e: StorageEvent) {
  // Another tab changed the data or signed out.
  if (e.key === DB_KEY || e.key === SESSION_KEY || e.key === null) {
    set({ db: readDb(), userId: readSession() });
  }
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

/** Null while the page is being rendered on the server and during hydration. */
export const useSnapshot = (): Snapshot | null =>
  useSyncExternalStore(subscribe, getSnapshot, () => null);

/* ---------- Toasts ---------- */

export interface Toast {
  id: number;
  tone: "success" | "error";
  text: string;
}
let toasts: Toast[] = [];
let toastId = 0;
const toastListeners = new Set<() => void>();
const NO_TOASTS: Toast[] = [];
export const useToasts = () =>
  useSyncExternalStore(
    (l) => {
      toastListeners.add(l);
      return () => toastListeners.delete(l);
    },
    () => toasts,
    () => NO_TOASTS,
  );
export function dismissToast(id: number) {
  toasts = toasts.filter((t) => t.id !== id);
  toastListeners.forEach((l) => l());
}
export function toast(text: string, tone: Toast["tone"] = "success") {
  const id = ++toastId;
  toasts = [...toasts.slice(-2), { id, tone, text }];
  toastListeners.forEach((l) => l());
  setTimeout(() => dismissToast(id), 4500);
}

/* ---------- Session ---------- */

export const currentUser = (s: Snapshot): Employee | undefined =>
  s.db.employees.find((e) => e.id === s.userId && e.status === "Active");

export function login(email: string, password: string, remember: boolean): string | null {
  const { db } = getSnapshot();
  const user = db.employees.find((e) => e.email.toLowerCase() === email.trim().toLowerCase());
  if (!user || user.password !== password) return "Email or password is incorrect.";
  if (user.status !== "Active") return "This account is deactivated. Ask an administrator.";
  try {
    // "Remember me" keeps the session after the browser closes; otherwise it ends with the tab.
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    (remember ? localStorage : sessionStorage).setItem(SESSION_KEY, user.id);
    if (remember) localStorage.setItem(EMAIL_KEY, user.email);
    else localStorage.removeItem(EMAIL_KEY);
  } catch {
    // The session still works until the page is closed.
  }
  set({ db, userId: user.id });
  return null;
}

export function rememberedEmail(): string {
  try {
    return localStorage.getItem(EMAIL_KEY) ?? "";
  } catch {
    return "";
  }
}

export function logout() {
  try {
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // Nothing stored to clear.
  }
  set({ db: getSnapshot().db, userId: "" });
}

export function resetDemoData() {
  if (!allowed("settings.edit")) return false;
  const db = createSeed(todayIso());
  persist(db);
  set({ db, userId: getSnapshot().userId });
  return true;
}

/* ---------- Writing ---------- */

function allowed(permission: string): boolean {
  const s = getSnapshot();
  const user = currentUser(s);
  if (user && permissionsFor(user, s.db.rolePermissions).has(permission)) return true;
  toast("Your role does not allow this action.", "error");
  return false;
}

function commit(db: Db) {
  const saved = persist(db);
  set({ db, userId: getSnapshot().userId });
  if (!saved) {
    toast("Browser storage is full. This change will be lost when you close the page.", "error");
  }
}

const PREFIX: Record<CounterKey, string> = {
  client: "CL",
  loan: "LN",
  txn: "TXN",
  entry: "IE",
  account: "AC",
  service: "SRV",
  assignment: "SA",
  document: "DOC",
  employee: "EMP",
  activity: "ACT",
};

/** Counters only go up, so the ID of a deleted record is never reused. */
function takeId(db: Db, key: CounterKey): [Db, string] {
  const next = db.counters[key] + 1;
  const text = key === "service" ? String(next).padStart(2, "0") : String(next);
  return [{ ...db, counters: { ...db.counters, [key]: next } }, `${PREFIX[key]}-${text}`];
}

export const peekId = (db: Db, key: CounterKey) => takeId(db, key)[1];

function log(
  db: Db,
  kind: ActivityKind,
  title: string,
  detail: string,
  link: { clientId?: string; loanId?: string } = {},
): Db {
  const [next, id] = takeId(db, "activity");
  const activity: Activity = {
    id,
    at: new Date().toISOString(),
    userId: getSnapshot().userId,
    kind,
    title,
    detail,
    clientId: link.clientId ?? "",
    loanId: link.loanId ?? "",
  };
  return { ...next, activities: [activity, ...next.activities].slice(0, 400) };
}

const replace = <T extends { id: string }>(rows: T[], row: T) =>
  rows.map((r) => (r.id === row.id ? row : r));
const without = <T extends { id: string }>(rows: T[], id: string) =>
  rows.filter((r) => r.id !== id);
const nameOf = (db: Db, clientId: string) =>
  db.clients.find((c) => c.id === clientId)?.name ?? clientId;

type Draft<T extends { id: string }> = Omit<T, "id"> & { id: string };

/* Clients */

export function saveClient(draft: Draft<Client>): string | null {
  const isNew = !draft.id;
  if (!allowed(isNew ? "clients.create" : "clients.edit")) return null;
  let db = getSnapshot().db;
  let client = draft;
  if (isNew) {
    const [next, id] = takeId(db, "client");
    client = { ...draft, id };
    db = { ...next, clients: [client, ...next.clients] };
  } else {
    db = { ...db, clients: replace(db.clients, client) };
  }
  commit(
    log(
      db,
      "client",
      isNew ? "New client registered" : "Client details updated",
      `${client.name} (${client.id})`,
      { clientId: client.id },
    ),
  );
  return client.id;
}

export function deleteClient(id: string): boolean {
  if (!allowed("clients.delete")) return false;
  const db = getSnapshot().db;
  const name = nameOf(db, id);
  const loans = new Set(db.loans.filter((l) => l.clientId === id).map((l) => l.id));
  commit(
    log(
      {
        ...db,
        clients: without(db.clients, id),
        loans: db.loans.filter((l) => l.clientId !== id),
        txns: db.txns.filter((t) => t.clientId !== id),
        assignments: db.assignments.filter((a) => a.clientId !== id),
        documents: db.documents.filter((d) => d.clientId !== id && !loans.has(d.loanId)),
      },
      "client",
      "Client deleted",
      `${name} (${id})`,
    ),
  );
  return true;
}

/* Loans */

export function saveLoan(draft: Draft<Loan>): string | null {
  const isNew = !draft.id;
  if (!allowed(isNew ? "loans.create" : "loans.edit")) return null;
  let db = getSnapshot().db;
  let loan = draft;
  if (isNew) {
    const [next, id] = takeId(db, "loan");
    loan = { ...draft, id };
    db = { ...next, loans: [loan, ...next.loans] };
  } else {
    db = {
      ...db,
      loans: replace(db.loans, loan),
      // Receipts and documents follow the loan if it moves to another client.
      txns: db.txns.map((t) => (t.loanId === loan.id ? { ...t, clientId: loan.clientId } : t)),
      documents: db.documents.map((d) =>
        d.loanId === loan.id ? { ...d, clientId: loan.clientId } : d,
      ),
    };
  }
  commit(
    log(
      db,
      "loan",
      isNew ? "Loan application received" : "Loan details updated",
      `${loan.id} for ${inr(loan.amount)}, ${nameOf(db, loan.clientId)}`,
      { clientId: loan.clientId, loanId: loan.id },
    ),
  );
  return loan.id;
}

export function decideLoan(
  id: string,
  status: "Pending" | "Under Review" | "Approved" | "Rejected",
  remarks = "",
): boolean {
  if (!allowed(status === "Under Review" || status === "Pending" ? "loans.edit" : "loans.approve"))
    return false;
  const db = getSnapshot().db;
  const loan = db.loans.find((l) => l.id === id);
  if (!loan || loan.status === "Active") return false;
  const next: Loan = {
    ...loan,
    status,
    remarks: remarks || (status === "Rejected" ? loan.remarks : ""),
    approvalDate: status === "Approved" ? todayIso() : "",
  };
  const titles = {
    Pending: "Loan application reopened",
    "Under Review": "Loan under review",
    Approved: "Loan approved",
    Rejected: "Loan rejected",
  };
  commit(
    log(
      { ...db, loans: replace(db.loans, next) },
      "loan",
      titles[status],
      `${id} for ${inr(loan.amount)}, ${nameOf(db, loan.clientId)}`,
      { clientId: loan.clientId, loanId: id },
    ),
  );
  return true;
}

export interface Disbursal {
  date: string;
  firstEmiDate: string;
  method: string;
  reference: string;
}

export function disburseLoan(id: string, d: Disbursal): boolean {
  if (!allowed("loans.disburse")) return false;
  let db = getSnapshot().db;
  const loan = db.loans.find((l) => l.id === id);
  if (!loan || loan.status !== "Approved") return false;
  db = {
    ...db,
    loans: replace(db.loans, {
      ...loan,
      status: "Active",
      disbursementDate: d.date,
      firstEmiDate: d.firstEmiDate,
    }),
  };
  const base = {
    clientId: loan.clientId,
    loanId: id,
    emiId: "",
    method: d.method,
    date: d.date,
    reference: d.reference,
    status: "Success" as const,
    notes: "",
    createdBy: getSnapshot().userId,
  };
  const rows: Omit<Txn, "id">[] = [{ ...base, type: "Loan Disbursement", amount: loan.amount }];
  if (loan.fee > 0) rows.push({ ...base, type: "Processing Fee", amount: loan.fee });
  for (const row of rows) {
    const [next, txnId] = takeId(db, "txn");
    db = { ...next, txns: [...next.txns, { ...row, id: txnId }] };
  }
  commit(
    log(
      db,
      "loan",
      "Loan disbursed",
      `${id} for ${inr(loan.amount)}, ${nameOf(db, loan.clientId)}`,
      {
        clientId: loan.clientId,
        loanId: id,
      },
    ),
  );
  return true;
}

export function deleteLoan(id: string): boolean {
  if (!allowed("loans.delete")) return false;
  const db = getSnapshot().db;
  const loan = db.loans.find((l) => l.id === id);
  if (!loan) return false;
  commit(
    log(
      {
        ...db,
        loans: without(db.loans, id),
        txns: db.txns.filter((t) => t.loanId !== id),
        documents: db.documents.map((d) => (d.loanId === id ? { ...d, loanId: "" } : d)),
      },
      "loan",
      "Loan deleted",
      `${id}, ${nameOf(db, loan.clientId)}`,
      { clientId: loan.clientId },
    ),
  );
  return true;
}

/* Payments and transactions */

export type PaymentDraft = Pick<
  Txn,
  "clientId" | "loanId" | "emiId" | "amount" | "method" | "date" | "reference" | "notes"
>;

export function collectPayment(p: PaymentDraft): Txn | null {
  if (!allowed("payments.create")) return null;
  const [db, id] = takeId(getSnapshot().db, "txn");
  const txn: Txn = {
    ...p,
    id,
    type: "EMI Collection",
    status: "Success",
    createdBy: getSnapshot().userId,
  };
  commit(
    log(
      { ...db, txns: [...db.txns, txn] },
      "payment",
      "Payment collected",
      `${inr(p.amount)} from ${nameOf(db, p.clientId)} for EMI ${p.emiId}`,
      { clientId: p.clientId, loanId: p.loanId },
    ),
  );
  return txn;
}

export function setTxnStatus(id: string, status: TxnStatus): boolean {
  if (!allowed("transactions.edit")) return false;
  const db = getSnapshot().db;
  const txn = db.txns.find((t) => t.id === id);
  if (!txn) return false;
  commit(
    log(
      { ...db, txns: replace(db.txns, { ...txn, status }) },
      "payment",
      status === "Success"
        ? "Payment confirmed"
        : status === "Reversed"
          ? "Payment reversed"
          : "Payment marked failed",
      `${id}, ${inr(txn.amount)} from ${nameOf(db, txn.clientId)}`,
      { clientId: txn.clientId, loanId: txn.loanId },
    ),
  );
  return true;
}

/* Income and expenses */

export function saveEntry(draft: Draft<Entry>): boolean {
  const isNew = !draft.id;
  if (!allowed(isNew ? "income-expenses.create" : "income-expenses.edit")) return false;
  let db = getSnapshot().db;
  if (isNew) {
    const [next, id] = takeId(db, "entry");
    db = { ...next, entries: [...next.entries, { ...draft, id }] };
  } else {
    db = { ...db, entries: replace(db.entries, draft) };
  }
  commit(
    log(
      db,
      "finance",
      `${draft.kind} ${isNew ? "recorded" : "updated"}`,
      `${draft.category}, ${inr(draft.amount)}`,
    ),
  );
  return true;
}

export function deleteEntry(id: string): boolean {
  if (!allowed("income-expenses.delete")) return false;
  const db = getSnapshot().db;
  const e = db.entries.find((x) => x.id === id);
  if (!e) return false;
  commit(
    log(
      { ...db, entries: without(db.entries, id) },
      "finance",
      `${e.kind} deleted`,
      `${e.category}, ${inr(e.amount)}`,
    ),
  );
  return true;
}

export function saveAccountEntry(draft: Draft<AccountEntry>): boolean {
  const isNew = !draft.id;
  if (!allowed(isNew ? "accounts.create" : "accounts.edit")) return false;
  let db = getSnapshot().db;
  if (isNew) {
    const [next, id] = takeId(db, "account");
    db = { ...next, accountEntries: [...next.accountEntries, { ...draft, id }] };
  } else {
    db = { ...db, accountEntries: replace(db.accountEntries, draft) };
  }
  commit(
    log(
      db,
      "finance",
      `Account entry ${isNew ? "added" : "updated"}`,
      `${draft.description}, ${inr(draft.amount)}`,
    ),
  );
  return true;
}

export function deleteAccountEntry(id: string): boolean {
  if (!allowed("accounts.delete")) return false;
  const db = getSnapshot().db;
  commit(
    log(
      { ...db, accountEntries: without(db.accountEntries, id) },
      "finance",
      "Account entry deleted",
      id,
    ),
  );
  return true;
}

/* Services */

export function saveService(draft: Draft<Service>): boolean {
  const isNew = !draft.id;
  if (!allowed(isNew ? "services.create" : "services.edit")) return false;
  let db = getSnapshot().db;
  if (isNew) {
    const [next, id] = takeId(db, "service");
    db = { ...next, services: [...next.services, { ...draft, id }] };
  } else {
    db = { ...db, services: replace(db.services, draft) };
  }
  commit(log(db, "service", `Service ${isNew ? "added" : "updated"}`, draft.name));
  return true;
}

export function deleteService(id: string): boolean {
  if (!allowed("services.delete")) return false;
  const db = getSnapshot().db;
  const name = db.services.find((s) => s.id === id)?.name ?? id;
  commit(
    log(
      {
        ...db,
        services: without(db.services, id),
        assignments: db.assignments.filter((a) => a.serviceId !== id),
      },
      "service",
      "Service deleted",
      name,
    ),
  );
  return true;
}

export function saveAssignment(draft: Draft<Assignment>): boolean {
  if (!allowed("services.assign")) return false;
  const isNew = !draft.id;
  let db = getSnapshot().db;
  if (isNew) {
    const [next, id] = takeId(db, "assignment");
    db = { ...next, assignments: [{ ...draft, id }, ...next.assignments] };
  } else {
    db = { ...db, assignments: replace(db.assignments, draft) };
  }
  const service = db.services.find((s) => s.id === draft.serviceId)?.name ?? draft.serviceId;
  commit(
    log(
      db,
      "service",
      isNew ? "Service assigned" : `Service marked ${draft.status.toLowerCase()}`,
      `${service}, ${nameOf(db, draft.clientId)}`,
      { clientId: draft.clientId },
    ),
  );
  return true;
}

export function deleteAssignment(id: string): boolean {
  if (!allowed("services.assign")) return false;
  const db = getSnapshot().db;
  const a = db.assignments.find((x) => x.id === id);
  if (!a) return false;
  commit(
    log(
      { ...db, assignments: without(db.assignments, id) },
      "service",
      "Service assignment removed",
      nameOf(db, a.clientId),
      { clientId: a.clientId },
    ),
  );
  return true;
}

/* Documents */

export function addDocument(draft: Omit<DocumentRec, "id" | "uploadedAt" | "uploadedBy">): boolean {
  if (!allowed("documents.create")) return false;
  const [db, id] = takeId(getSnapshot().db, "document");
  const rec: DocumentRec = {
    ...draft,
    id,
    uploadedAt: todayIso(),
    uploadedBy: getSnapshot().userId,
  };
  commit(
    log(
      { ...db, documents: [rec, ...db.documents] },
      "document",
      "Document uploaded",
      `${rec.title}${rec.clientId ? `, ${nameOf(db, rec.clientId)}` : ""}`,
      { clientId: rec.clientId, loanId: rec.loanId },
    ),
  );
  return true;
}

export function deleteDocument(id: string): boolean {
  if (!allowed("documents.delete")) return false;
  const db = getSnapshot().db;
  const d = db.documents.find((x) => x.id === id);
  if (!d) return false;
  commit(
    log({ ...db, documents: without(db.documents, id) }, "document", "Document deleted", d.title, {
      clientId: d.clientId,
    }),
  );
  return true;
}

/* Employees */

const superAdmins = (db: Db) =>
  db.employees.filter((e) => e.role === "Super Admin" && e.status === "Active");

/** Returns an error message, or null when saved. */
export function saveEmployee(draft: Draft<Employee>): string | null {
  const isNew = !draft.id;
  const denied = "Your role does not allow this action.";
  if (!allowed(isNew ? "employees.create" : "employees.edit")) return denied;
  let db = getSnapshot().db;
  const actor = currentUser(getSnapshot());
  const before = db.employees.find((e) => e.id === draft.id);
  if (actor?.role !== "Super Admin") {
    if (draft.role === "Super Admin" || before?.role === "Super Admin")
      return "Only a Super Admin can manage a Super Admin account.";
    if (JSON.stringify(draft.permissions) !== JSON.stringify(before?.permissions ?? null))
      return "Only a Super Admin can change individual permissions.";
  }
  if (
    db.employees.some(
      (e) => e.id !== draft.id && e.email.toLowerCase() === draft.email.trim().toLowerCase(),
    )
  )
    return "Another employee already uses this email.";
  if (
    before?.role === "Super Admin" &&
    (draft.role !== "Super Admin" || draft.status !== "Active") &&
    superAdmins(db).length <= 1
  )
    return "At least one active Super Admin is required.";
  if (before && before.id === actor?.id && draft.status !== "Active")
    return "You cannot deactivate your own account.";

  let employee = { ...draft, email: draft.email.trim() };
  if (isNew) {
    const [next, id] = takeId(db, "employee");
    employee = { ...employee, id };
    db = { ...next, employees: [...next.employees, employee] };
  } else {
    db = { ...db, employees: replace(db.employees, employee) };
  }
  const change =
    before && before.status !== employee.status
      ? employee.status === "Active"
        ? "Employee reactivated"
        : "Employee deactivated"
      : isNew
        ? "Employee added"
        : "Employee details updated";
  commit(log(db, "employee", change, `${employee.name} (${employee.id}), ${employee.role}`));
  return null;
}

export function deleteEmployee(id: string): string | null {
  if (!allowed("employees.delete")) return "Your role does not allow this action.";
  const s = getSnapshot();
  const db = s.db;
  const e = db.employees.find((x) => x.id === id);
  if (!e) return "Employee not found.";
  if (id === s.userId) return "You cannot delete your own account.";
  if (e.role === "Super Admin" && superAdmins(db).length <= 1)
    return "At least one active Super Admin is required.";
  // Their clients and team move to the person they reported to, so nobody is left unassigned.
  const heir = e.reportsTo || s.userId;
  commit(
    log(
      {
        ...db,
        employees: without(db.employees, id).map((x) =>
          x.reportsTo === id ? { ...x, reportsTo: heir === x.id ? "" : heir } : x,
        ),
        clients: db.clients.map((c) => (c.assignedTo === id ? { ...c, assignedTo: heir } : c)),
      },
      "employee",
      "Employee deleted",
      `${e.name} (${id})`,
    ),
  );
  return null;
}

export function saveProfile(
  p: Pick<Employee, "name" | "mobile" | "address" | "photo" | "password">,
) {
  const s = getSnapshot();
  const me = currentUser(s);
  if (!me) return;
  commit(
    log(
      { ...s.db, employees: replace(s.db.employees, { ...me, ...p }) },
      "employee",
      "Profile updated",
      p.name,
    ),
  );
}

/* Settings */

export function saveSettings(patch: Partial<Settings>, what: string): boolean {
  if (!allowed("settings.edit")) return false;
  const db = getSnapshot().db;
  commit(
    log({ ...db, settings: { ...db.settings, ...patch } }, "settings", "Settings changed", what),
  );
  return true;
}

export function saveRolePermissions(role: Role, permissions: string[]): boolean {
  if (!allowed("employees.permissions") || role === "Super Admin") return false;
  const db = getSnapshot().db;
  commit(
    log(
      { ...db, rolePermissions: { ...db.rolePermissions, [role]: permissions } },
      "settings",
      "Role permissions changed",
      `${role}, ${fmtDate(todayIso())}`,
    ),
  );
  return true;
}

/* Notifications */

export function markRead(ids: string[]) {
  const s = getSnapshot();
  const have = new Set(s.db.readNotifications[s.userId] ?? []);
  ids.forEach((id) => have.add(id));
  commit({
    ...s.db,
    readNotifications: { ...s.db.readNotifications, [s.userId]: [...have].slice(-1000) },
  });
}

export function markUnread(id: string) {
  const s = getSnapshot();
  commit({
    ...s.db,
    readNotifications: {
      ...s.db.readNotifications,
      [s.userId]: (s.db.readNotifications[s.userId] ?? []).filter((x) => x !== id),
    },
  });
}
