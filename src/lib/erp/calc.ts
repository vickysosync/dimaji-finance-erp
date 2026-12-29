import { addDays, addMonths, daysBetween } from "./format";
import type {
  AccountName,
  Client,
  Db,
  Emi,
  Employee,
  EntryView,
  Frequency,
  LedgerLine,
  Loan,
  LoanView,
  TxnView,
} from "./types";
import { permissionsFor } from "./permissions";

const PERIODS_PER_YEAR: Record<Frequency, number> = {
  Weekly: 52,
  Fortnightly: 26,
  Monthly: 12,
  Quarterly: 4,
};

export function instalmentCount(tenureMonths: number, frequency: Frequency): number {
  return Math.max(1, Math.round((tenureMonths * PERIODS_PER_YEAR[frequency]) / 12));
}

export function nextDueDate(first: string, frequency: Frequency, index: number): string {
  if (frequency === "Weekly") return addDays(first, 7 * index);
  if (frequency === "Fortnightly") return addDays(first, 14 * index);
  return addMonths(first, (frequency === "Quarterly" ? 3 : 1) * index);
}

export interface ScheduleRow {
  no: number;
  dueDate: string;
  amount: number;
  principal: number;
  interest: number;
  balance: number;
}

type ScheduleInput = Pick<
  Loan,
  | "amount"
  | "rate"
  | "tenure"
  | "frequency"
  | "disbursementDate"
  | "firstEmiDate"
  | "applicationDate"
>;

/**
 * Reducing-balance schedule: each period charges interest only on the principal still owed.
 * Instalments are whole rupees; the last one absorbs the rounding.
 */
export function buildSchedule(loan: ScheduleInput): ScheduleRow[] {
  const n = instalmentCount(loan.tenure, loan.frequency);
  const r = loan.rate / 100 / PERIODS_PER_YEAR[loan.frequency];
  const exact = r === 0 ? loan.amount / n : (loan.amount * r) / (1 - Math.pow(1 + r, -n));
  const emi = Math.round(exact);
  const start = loan.disbursementDate || loan.applicationDate;
  const first = loan.firstEmiDate || nextDueDate(start, loan.frequency, 1);

  const rows: ScheduleRow[] = [];
  let balance = loan.amount;
  for (let i = 0; i < n; i++) {
    const interest = Math.round(balance * r);
    const principal = i === n - 1 ? balance : Math.min(balance, Math.max(0, emi - interest));
    balance -= principal;
    rows.push({
      no: i + 1,
      dueDate: nextDueDate(first, loan.frequency, i),
      amount: principal + interest,
      principal,
      interest,
      balance,
    });
  }
  return rows;
}

export interface Model {
  today: string;
  clients: Client[];
  loans: LoanView[];
  /** EMIs of disbursed loans only. */
  emis: Emi[];
  txns: TxnView[];
  entries: EntryView[];
  ledger: LedgerLine[];
  clientById: Map<string, Client>;
  loanById: Map<string, LoanView>;
  emiById: Map<string, Emi>;
}

export function viewLoan(
  loan: Loan,
  paidByEmi: Map<string, number>,
  today: string,
  graceDays: number,
  clientName: string,
): LoanView {
  const disbursed = loan.status === "Active";
  const emis = buildSchedule(loan).map((row): Emi => {
    const id = `${loan.id}-${String(row.no).padStart(2, "0")}`;
    const paid = disbursed ? (paidByEmi.get(id) ?? 0) : 0;
    const remaining = Math.max(0, row.amount - paid);
    const late = daysBetween(row.dueDate, today) > graceDays;
    return {
      id,
      loanId: loan.id,
      clientId: loan.clientId,
      no: row.no,
      dueDate: row.dueDate,
      amount: row.amount,
      principal: row.principal,
      interest: row.interest,
      paid,
      remaining,
      status: remaining === 0 ? "Paid" : late ? "Overdue" : paid > 0 ? "Partially Paid" : "Pending",
    };
  });
  const sum = (f: (e: Emi) => number) => emis.reduce((t, e) => t + f(e), 0);
  const outstanding = disbursed ? sum((e) => e.remaining) : 0;
  return {
    ...loan,
    status: disbursed && outstanding === 0 ? "Completed" : loan.status,
    clientName,
    emis,
    emiAmount: emis[0]?.amount ?? 0,
    totalInterest: sum((e) => e.interest),
    totalPayable: sum((e) => e.amount),
    paid: sum((e) => e.paid),
    outstanding,
    overdue: disbursed ? sum((e) => (e.status === "Overdue" ? e.remaining : 0)) : 0,
  };
}

export const accountFor = (method: string): AccountName => (method === "Cash" ? "Cash" : "Bank");

/** Clients a person may see: everyone, or their own plus those of people reporting to them. */
export function visibleClients(db: Db, user: Employee): Client[] {
  if (permissionsFor(user, db.rolePermissions).has("clients.all")) return db.clients;
  const team = new Set([user.id]);
  for (const e of db.employees) if (e.reportsTo === user.id) team.add(e.id);
  return db.clients.filter((c) => team.has(c.assignedTo));
}

export function buildModel(db: Db, user: Employee, today: string): Model {
  const all = permissionsFor(user, db.rolePermissions).has("clients.all");
  const clients = visibleClients(db, user);
  const clientById = new Map(clients.map((c) => [c.id, c]));

  const paidByEmi = new Map<string, number>();
  for (const t of db.txns) {
    if (t.type === "EMI Collection" && t.status === "Success") {
      paidByEmi.set(t.emiId, (paidByEmi.get(t.emiId) ?? 0) + t.amount);
    }
  }

  const loans = db.loans
    .filter((l) => clientById.has(l.clientId))
    .map((l) =>
      viewLoan(
        l,
        paidByEmi,
        today,
        db.settings.graceDays,
        clientById.get(l.clientId)?.name ?? "Unknown client",
      ),
    );
  const loanById = new Map(loans.map((l) => [l.id, l]));
  const emis = loans
    .filter((l) => l.status === "Active" || l.status === "Completed")
    .flatMap((l) => l.emis);
  const emiById = new Map(emis.map((e) => [e.id, e]));

  const loanTxns: TxnView[] = db.txns
    .filter((t) => clientById.has(t.clientId))
    .map((t) => ({
      ...t,
      party: clientById.get(t.clientId)?.name ?? "",
      entryId: "",
      category: t.type,
    }));

  // Receipts create their own income: the whole processing fee, and the interest part of each
  // EMI. A part payment settles the interest of that EMI before its principal.
  const auto: EntryView[] = [];
  const interestTaken = new Map<string, number>();
  const oldestFirst = loanTxns
    .filter((t) => t.status === "Success")
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  for (const t of oldestFirst) {
    let amount = 0;
    let category = "";
    let description = "";
    if (t.type === "Processing Fee") {
      amount = t.amount;
      category = "Loan Processing Fees";
      description = `Processing fee on ${t.loanId}`;
    } else if (t.type === "EMI Collection") {
      const emi = emiById.get(t.emiId);
      const taken = interestTaken.get(t.emiId) ?? 0;
      amount = Math.min(t.amount, Math.max(0, (emi?.interest ?? 0) - taken));
      interestTaken.set(t.emiId, taken + amount);
      category = "Interest Income";
      description = `Interest part of EMI ${t.emiId}`;
    }
    if (amount > 0) {
      auto.push({
        id: `AUTO-${t.id}`,
        kind: "Income",
        category,
        amount,
        date: t.date,
        method: t.method,
        party: t.party,
        description,
        attachment: null,
        sourceTxn: t.id,
      });
    }
  }

  // Foundation-wide income and expenses are not shown to people limited to assigned clients.
  const manual = all ? db.entries : [];
  const entries: EntryView[] = [...manual.map((e) => ({ ...e, sourceTxn: "" })), ...auto].sort(
    (a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id),
  );
  const entryTxns: TxnView[] = manual.map((e) => ({
    id: e.id,
    type: e.kind,
    clientId: "",
    loanId: "",
    emiId: "",
    amount: e.amount,
    method: e.method,
    date: e.date,
    reference: "",
    status: "Success",
    notes: e.description,
    createdBy: "",
    party: e.party,
    entryId: e.id,
    category: e.category,
  }));
  const txns = [...loanTxns, ...entryTxns].sort(
    (a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id),
  );

  return {
    today,
    clients,
    loans,
    emis,
    txns,
    entries,
    ledger: all ? buildLedger(db, txns) : [],
    clientById,
    loanById,
    emiById,
  };
}

function buildLedger(db: Db, txns: TxnView[]): LedgerLine[] {
  const lines: LedgerLine[] = [];
  for (const t of txns) {
    if (t.status !== "Success") continue;
    const out = t.type === "Expense" || t.type === "Loan Disbursement";
    lines.push({
      key: t.id,
      date: t.date,
      account: accountFor(t.method),
      particulars: `${t.category}${t.party ? ` · ${t.party}` : ""}`,
      ref: t.id,
      inflow: out ? 0 : t.amount,
      outflow: out ? t.amount : 0,
      accountEntryId: "",
    });
  }
  for (const a of db.accountEntries) {
    const line = (account: AccountName, inflow: number, outflow: number): LedgerLine => ({
      key: `${a.id}-${account}`,
      date: a.date,
      account,
      particulars: a.description,
      ref: a.id,
      inflow,
      outflow,
      accountEntryId: a.id,
    });
    if (a.kind === "Credit") lines.push(line(a.account, a.amount, 0));
    else if (a.kind === "Debit") lines.push(line(a.account, 0, a.amount));
    else {
      lines.push(line(a.account, 0, a.amount));
      lines.push(line(a.account === "Cash" ? "Bank" : "Cash", a.amount, 0));
    }
  }
  return lines.sort((a, b) => a.date.localeCompare(b.date) || a.key.localeCompare(b.key));
}

export const total = <T>(rows: T[], f: (r: T) => number) => rows.reduce((t, r) => t + f(r), 0);

export function balanceOf(ledger: LedgerLine[], account?: AccountName): number {
  return total(ledger, (l) => (account && l.account !== account ? 0 : l.inflow - l.outflow));
}

export interface Totals {
  clients: number;
  activeClients: number;
  distributed: number;
  outstanding: number;
  collected: number;
  payable: number;
  todayCollected: number;
  dueToday: Emi[];
  upcoming: Emi[];
  overdue: Emi[];
  income: number;
  expenses: number;
  net: number;
}

export const isCollection = (t: { type: string; status: string }) =>
  t.type === "EMI Collection" && t.status === "Success";

export function computeTotals(m: Model, reminderDays: number): Totals {
  const live = m.loans.filter((l) => l.status === "Active" || l.status === "Completed");
  const collections = m.txns.filter(isCollection);
  const open = m.emis.filter((e) => e.remaining > 0);
  const income = total(m.entries, (e) => (e.kind === "Income" ? e.amount : 0));
  const expenses = total(m.entries, (e) => (e.kind === "Expense" ? e.amount : 0));
  const byDue = (a: Emi, b: Emi) => a.dueDate.localeCompare(b.dueDate);
  const until = addDays(m.today, reminderDays);
  return {
    clients: m.clients.length,
    activeClients: m.clients.filter((c) => c.status === "Active").length,
    distributed: total(live, (l) => l.amount),
    outstanding: total(live, (l) => l.outstanding),
    collected: total(collections, (t) => t.amount),
    payable: total(live, (l) => l.totalPayable),
    todayCollected: total(collections, (t) => (t.date === m.today ? t.amount : 0)),
    dueToday: open.filter((e) => e.dueDate === m.today).sort(byDue),
    upcoming: open.filter((e) => e.dueDate > m.today && e.dueDate <= until).sort(byDue),
    overdue: open.filter((e) => e.status === "Overdue").sort(byDue),
    income,
    expenses,
    net: income - expenses,
  };
}
