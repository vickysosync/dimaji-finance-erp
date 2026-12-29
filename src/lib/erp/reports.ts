import { isCollection, total, type Model } from "./calc";
import {
  addDays,
  addMonths,
  daysBetween,
  fmtDate,
  inr,
  monthKey,
  monthLabel,
  monthShort,
  num,
} from "./format";
import type { Db } from "./types";

export interface ReportFilter {
  from: string;
  to: string;
  option: string;
}
export interface ReportColumn {
  label: string;
  kind: "text" | "money" | "count" | "date";
}
export type Cell = string | number;
export interface ReportResult {
  stats: [string, string][];
  columns: ReportColumn[];
  rows: Cell[][];
  footer: Cell[] | null;
  chart: { labels: string[]; series: { name: string; values: number[] }[]; money: boolean } | null;
}
export interface ReportDef {
  id: string;
  title: string;
  about: string;
  group: "operational" | "financial";
  /** What the date range applies to. */
  dateLabel: string;
  range: (today: string) => [from: string, to: string];
  option?: { label: string; values: (db: Db, m: Model) => string[] };
  build: (db: Db, m: Model, f: ReportFilter) => ReportResult;
}

const inRange = (date: string, f: ReportFilter) =>
  (!f.from || date >= f.from) && (!f.to || date <= f.to);
const text = (label: string): ReportColumn => ({ label, kind: "text" });
const money = (label: string): ReportColumn => ({ label, kind: "money" });
const count = (label: string): ReportColumn => ({ label, kind: "count" });
const date = (label: string): ReportColumn => ({ label, kind: "date" });

const lastYear = (today: string): [string, string] => [
  `${monthKey(addMonths(today, -11))}-01`,
  today,
];
const methods = { label: "Payment method", values: (db: Db) => db.settings.paymentMethods };
const loanTypes = {
  label: "Loan type",
  values: (_: Db, m: Model) => [...new Set(m.loans.map((l) => l.type))].sort(),
};

function group<T>(rows: T[], key: (r: T) => string): [string, T[]][] {
  const map = new Map<string, T[]>();
  for (const r of rows) {
    const k = key(r);
    const list = map.get(k);
    if (list) list.push(r);
    else map.set(k, [r]);
  }
  return [...map].sort((a, b) => a[0].localeCompare(b[0]));
}

function collections(
  periodLabel: string,
  key: (d: string) => string,
  label: (k: string) => string,
) {
  return (_db: Db, m: Model, f: ReportFilter): ReportResult => {
    const rows = m.txns.filter(
      (t) => isCollection(t) && inRange(t.date, f) && (!f.option || t.method === f.option),
    );
    const groups = group(rows, (t) => key(t.date));
    const cash = (list: typeof rows) => total(list, (t) => (t.method === "Cash" ? t.amount : 0));
    const sum = (list: typeof rows) => total(list, (t) => t.amount);
    return {
      stats: [
        ["Total collected", inr(sum(rows))],
        ["Receipts", num(rows.length)],
        ["Cash", inr(cash(rows))],
        ["Bank and digital", inr(sum(rows) - cash(rows))],
      ],
      columns: [
        text(periodLabel),
        count("Receipts"),
        money("Cash"),
        money("Bank and digital"),
        money("Total"),
      ],
      rows: groups.map(([k, l]) => [label(k), l.length, cash(l), sum(l) - cash(l), sum(l)]),
      footer: ["Total", rows.length, cash(rows), sum(rows) - cash(rows), sum(rows)],
      chart: {
        labels: groups.map(([k]) =>
          k.length === 7 ? monthShort(k) : k.length === 10 ? fmtDate(k).slice(0, 6) : k,
        ),
        series: [{ name: "Collected", values: groups.map(([, l]) => sum(l)) }],
        money: true,
      },
    };
  };
}

function emiReport(only: (e: Model["emis"][number]) => boolean, late: boolean) {
  return (_db: Db, m: Model, f: ReportFilter): ReportResult => {
    const rows = m.emis
      .filter(
        (e) =>
          only(e) &&
          inRange(e.dueDate, f) &&
          (!f.option || m.loanById.get(e.loanId)?.type === f.option),
      )
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    const months = group(rows, (e) => monthKey(e.dueDate));
    const remaining = total(rows, (e) => e.remaining);
    return {
      stats: [
        [late ? "Overdue amount" : "Still to collect", inr(remaining)],
        ["EMIs", num(rows.length)],
        ["Clients", num(new Set(rows.map((e) => e.clientId)).size)],
        ["Paid towards these", inr(total(rows, (e) => e.paid))],
      ],
      columns: [
        text("EMI ID"),
        text("Client"),
        date("Due date"),
        money("EMI amount"),
        money("Paid"),
        money("Remaining"),
        late ? count("Days late") : text("Status"),
      ],
      rows: rows.map((e) => [
        e.id,
        m.clientById.get(e.clientId)?.name ?? "",
        e.dueDate,
        e.amount,
        e.paid,
        e.remaining,
        late ? Math.max(0, daysBetween(e.dueDate, m.today)) : e.status,
      ]),
      footer: [
        "Total",
        "",
        "",
        total(rows, (e) => e.amount),
        total(rows, (e) => e.paid),
        remaining,
        "",
      ],
      chart: {
        labels: months.map(([k]) => monthShort(k)),
        series: [
          { name: "Remaining", values: months.map(([, l]) => total(l, (e) => e.remaining)) },
        ],
        money: true,
      },
    };
  };
}

function entryReport(kind: "Income" | "Expense") {
  return (_db: Db, m: Model, f: ReportFilter): ReportResult => {
    const rows = m.entries.filter(
      (e) => e.kind === kind && inRange(e.date, f) && (!f.option || e.category === f.option),
    );
    const cats = group(rows, (e) => e.category);
    const sum = total(rows, (e) => e.amount);
    return {
      stats: [
        [`Total ${kind.toLowerCase()}`, inr(sum)],
        ["Entries", num(rows.length)],
        ["Largest entry", inr(Math.max(0, ...rows.map((e) => e.amount)))],
      ],
      columns: [
        date("Date"),
        text("Entry"),
        text("Category"),
        text(kind === "Income" ? "Received from" : "Paid to"),
        text("Method"),
        money("Amount"),
      ],
      rows: rows.map((e) => [e.date, e.sourceTxn || e.id, e.category, e.party, e.method, e.amount]),
      footer: ["Total", "", "", "", "", sum],
      chart: {
        labels: cats.map(([k]) =>
          k.replace("Employee ", "").replace(" Expenses", "").replace("Loan Processing ", ""),
        ),
        series: [{ name: kind, values: cats.map(([, l]) => total(l, (e) => e.amount)) }],
        money: true,
      },
    };
  };
}

const entryCategories = (kind: string) => ({
  label: "Category",
  values: (_: Db, m: Model) =>
    [...new Set(m.entries.filter((e) => e.kind === kind).map((e) => e.category))].sort(),
});

export const REPORTS: ReportDef[] = [
  {
    id: "daily-collection",
    title: "Daily Collection Report",
    about: "EMI receipts for each day",
    group: "operational",
    dateLabel: "Receipt date",
    range: (t) => [addDays(t, -29), t],
    option: methods,
    build: collections("Date", (d) => d, fmtDate),
  },
  {
    id: "monthly-collection",
    title: "Monthly Collection Report",
    about: "EMI receipts for each month",
    group: "operational",
    dateLabel: "Receipt date",
    range: lastYear,
    option: methods,
    build: collections("Month", monthKey, monthLabel),
  },
  {
    id: "yearly-collection",
    title: "Yearly Collection Report",
    about: "EMI receipts for each calendar year",
    group: "operational",
    dateLabel: "Receipt date",
    range: (t) => [`${Number(t.slice(0, 4)) - 2}-01-01`, t],
    option: methods,
    build: collections(
      "Year",
      (d) => d.slice(0, 4),
      (k) => k,
    ),
  },
  {
    id: "loan-distribution",
    title: "Loan Distribution Report",
    about: "Loans paid out, by type and client",
    group: "operational",
    dateLabel: "Disbursement date",
    range: (t) => [`${monthKey(addMonths(t, -13))}-01`, t],
    option: loanTypes,
    build: (_db, m, f) => {
      const rows = m.loans
        .filter(
          (l) =>
            l.disbursementDate &&
            inRange(l.disbursementDate, f) &&
            (!f.option || l.type === f.option),
        )
        .sort((a, b) => b.disbursementDate.localeCompare(a.disbursementDate));
      const types = group(rows, (l) => l.type);
      const sum = total(rows, (l) => l.amount);
      return {
        stats: [
          ["Total distributed", inr(sum)],
          ["Loans", num(rows.length)],
          ["Average loan", inr(rows.length ? sum / rows.length : 0)],
          ["Processing fees", inr(total(rows, (l) => l.fee))],
        ],
        columns: [
          text("Loan ID"),
          text("Client"),
          text("Loan type"),
          date("Disbursed"),
          count("Tenure (months)"),
          money("Processing fee"),
          money("Amount"),
        ],
        rows: rows.map((l) => [
          l.id,
          l.clientName,
          l.type,
          l.disbursementDate,
          l.tenure,
          l.fee,
          l.amount,
        ]),
        footer: ["Total", "", "", "", "", total(rows, (l) => l.fee), sum],
        chart: {
          labels: types.map(([k]) => k.replace(" Loan", "")),
          series: [
            { name: "Distributed", values: types.map(([, l]) => total(l, (x) => x.amount)) },
          ],
          money: true,
        },
      };
    },
  },
  {
    id: "outstanding",
    title: "Outstanding Loan Report",
    about: "Balance still to be collected as of today",
    group: "operational",
    dateLabel: "Disbursement date",
    range: () => ["", ""],
    option: loanTypes,
    build: (_db, m, f) => {
      const rows = m.loans
        .filter(
          (l) =>
            l.outstanding > 0 &&
            inRange(l.disbursementDate, f) &&
            (!f.option || l.type === f.option),
        )
        .sort((a, b) => b.outstanding - a.outstanding);
      const sum = (g: (l: (typeof rows)[number]) => number) => total(rows, g);
      return {
        stats: [
          ["Total outstanding", inr(sum((l) => l.outstanding))],
          ["Active loans", num(rows.length)],
          ["Of which overdue", inr(sum((l) => l.overdue))],
          ["Paid so far", inr(sum((l) => l.paid))],
        ],
        columns: [
          text("Loan ID"),
          text("Client"),
          text("Loan type"),
          money("Total payable"),
          money("Paid"),
          money("Overdue"),
          money("Outstanding"),
        ],
        rows: rows.map((l) => [
          l.id,
          l.clientName,
          l.type,
          l.totalPayable,
          l.paid,
          l.overdue,
          l.outstanding,
        ]),
        footer: [
          "Total",
          "",
          "",
          sum((l) => l.totalPayable),
          sum((l) => l.paid),
          sum((l) => l.overdue),
          sum((l) => l.outstanding),
        ],
        chart: {
          labels: rows.map((l) => l.id.replace("LN-", "")),
          series: [
            { name: "Paid", values: rows.map((l) => l.paid) },
            { name: "Outstanding", values: rows.map((l) => l.outstanding) },
          ],
          money: true,
        },
      };
    },
  },
  {
    id: "emi-due",
    title: "EMI Due Report",
    about: "EMIs falling due in the period",
    group: "operational",
    dateLabel: "Due date",
    range: (t) => [t, addDays(t, 30)],
    option: loanTypes,
    build: emiReport(() => true, false),
  },
  {
    id: "overdue",
    title: "Overdue Payment Report",
    about: "EMIs past their due date and not fully paid",
    group: "operational",
    dateLabel: "Due date",
    range: () => ["", ""],
    option: loanTypes,
    build: emiReport((e) => e.status === "Overdue", true),
  },
  {
    id: "client-registration",
    title: "Client Registration Report",
    about: "New clients in the period",
    group: "operational",
    dateLabel: "Registration date",
    range: (t) => [`${monthKey(addMonths(t, -13))}-01`, t],
    option: { label: "Client status", values: () => ["Active", "Inactive", "Suspended"] },
    build: (_db, m, f) => {
      const rows = m.clients
        .filter((c) => inRange(c.regDate, f) && (!f.option || c.status === f.option))
        .sort((a, b) => b.regDate.localeCompare(a.regDate));
      const months = group(rows, (c) => monthKey(c.regDate));
      return {
        stats: [
          ["New clients", num(rows.length)],
          ["Active", num(rows.filter((c) => c.status === "Active").length)],
          ["Women", num(rows.filter((c) => c.gender === "Female").length)],
          ["Towns", num(new Set(rows.map((c) => c.city)).size)],
        ],
        columns: [
          text("Client ID"),
          text("Name"),
          text("Mobile"),
          text("City"),
          text("Occupation"),
          date("Registered"),
          text("Status"),
        ],
        rows: rows.map((c) => [c.id, c.name, c.mobile, c.city, c.occupation, c.regDate, c.status]),
        footer: null,
        chart: {
          labels: months.map(([k]) => monthShort(k)),
          series: [{ name: "Clients", values: months.map(([, l]) => l.length) }],
          money: false,
        },
      };
    },
  },
  {
    id: "income",
    title: "Income Report",
    about: "Interest, fees, charges and other income",
    group: "financial",
    dateLabel: "Entry date",
    range: lastYear,
    option: entryCategories("Income"),
    build: entryReport("Income"),
  },
  {
    id: "expense",
    title: "Expense Report",
    about: "Salaries, rent and running costs",
    group: "financial",
    dateLabel: "Entry date",
    range: lastYear,
    option: entryCategories("Expense"),
    build: entryReport("Expense"),
  },
  {
    id: "profit-loss",
    title: "Profit & Loss Report",
    about: "Income minus expenses for each month",
    group: "financial",
    dateLabel: "Entry date",
    range: lastYear,
    build: (_db, m, f) => {
      const entries = m.entries.filter((e) => inRange(e.date, f));
      const months = group(entries, (e) => monthKey(e.date));
      const of = (list: typeof entries, kind: string) =>
        total(list, (e) => (e.kind === kind ? e.amount : 0));
      const income = of(entries, "Income");
      const expense = of(entries, "Expense");
      return {
        stats: [
          ["Total income", inr(income)],
          ["Total expenses", inr(expense)],
          [income >= expense ? "Net profit" : "Net loss", inr(income - expense)],
        ],
        columns: [text("Month"), money("Income"), money("Expenses"), money("Net profit/loss")],
        rows: months.map(([k, l]) => [
          monthLabel(k),
          of(l, "Income"),
          of(l, "Expense"),
          of(l, "Income") - of(l, "Expense"),
        ]),
        footer: ["Total", income, expense, income - expense],
        chart: {
          labels: months.map(([k]) => monthShort(k)),
          series: [
            { name: "Income", values: months.map(([, l]) => of(l, "Income")) },
            { name: "Expenses", values: months.map(([, l]) => of(l, "Expense")) },
          ],
          money: true,
        },
      };
    },
  },
];
