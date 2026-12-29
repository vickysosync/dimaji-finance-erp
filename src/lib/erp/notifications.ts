import type { Model } from "./calc";
import { computeTotals } from "./calc";
import { fmtDate, inr, relativeDue } from "./format";
import type { Activity, ActivityKind, Db, Employee } from "./types";

export type NoticeKind = "overdue" | "upcoming" | "client" | "loan" | "payment" | "employee";

export interface AppNotice {
  id: string;
  kind: NoticeKind;
  title: string;
  detail: string;
  /** ISO timestamp for events; empty for EMI reminders. */
  at: string;
  loanId: string;
  clientId: string;
  read: boolean;
}

export const NOTICE_LABEL: Record<NoticeKind, string> = {
  overdue: "Overdue EMI",
  upcoming: "Upcoming EMI",
  client: "Client registration",
  loan: "Loan updates",
  payment: "Payments",
  employee: "Employee activity",
};

/** Activities a person may see: about their clients, or general ones their role can open. */
export function visibleActivities(
  db: Db,
  model: Model,
  user: Employee,
  can: (p: string) => boolean,
): Activity[] {
  const module: Record<ActivityKind, string> = {
    client: "clients.view",
    loan: "loans.view",
    payment: "payments.view",
    employee: "employees.view",
    service: "services.view",
    document: "documents.view",
    finance: "income-expenses.view",
    settings: "settings.view",
  };
  return db.activities.filter((a) => {
    if (a.userId === user.id) return true;
    if (!can(module[a.kind])) return false;
    if (a.clientId) return model.clientById.has(a.clientId);
    return a.kind !== "client" || can("clients.all");
  });
}

export function buildNotifications(
  db: Db,
  model: Model,
  user: Employee,
  can: (p: string) => boolean,
): AppNotice[] {
  const read = new Set(db.readNotifications[user.id] ?? []);
  const t = computeTotals(model, db.settings.reminderDays);
  const name = (id: string) => model.clientById.get(id)?.name ?? "";
  const reminders: AppNotice[] = can("emi.view")
    ? [
        ...t.overdue.map((e) => ({ e, kind: "overdue" as const })),
        ...[...t.dueToday, ...t.upcoming].map((e) => ({ e, kind: "upcoming" as const })),
      ].map(({ e, kind }) => ({
        id: `${kind}-${e.id}`,
        kind,
        title: `${name(e.clientId)}: ${relativeDue(e.dueDate, model.today).toLowerCase()}`,
        detail: `${inr(e.remaining)} for EMI ${e.id}, due ${fmtDate(e.dueDate)}`,
        at: "",
        loanId: e.loanId,
        clientId: e.clientId,
        read: read.has(`${kind}-${e.id}`),
      }))
    : [];
  const kinds: ActivityKind[] = ["client", "loan", "payment", "employee"];
  const events: AppNotice[] = visibleActivities(db, model, user, can)
    .filter((a) => kinds.includes(a.kind))
    .slice(0, 60)
    .map((a) => ({
      id: a.id,
      kind: a.kind as NoticeKind,
      title: a.title,
      detail: a.detail,
      at: a.at,
      loanId: a.loanId,
      clientId: a.clientId,
      read: read.has(a.id),
    }));
  return [...reminders, ...events];
}
