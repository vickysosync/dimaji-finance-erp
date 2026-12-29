import { beforeEach, describe, expect, it } from "vitest";
import { buildModel, buildSchedule, computeTotals } from "@/lib/erp/calc";
import { toCsv } from "@/lib/erp/files";
import { rupeesInWords, todayIso } from "@/lib/erp/format";
import { DEFAULT_ROLE_PERMISSIONS } from "@/lib/erp/permissions";
import { createSeed } from "@/lib/erp/seed";
import { REPORTS } from "@/lib/erp/reports";
import { collectPayment, deleteClient, login, setTxnStatus } from "@/lib/erp/store";
import type { Db } from "@/lib/erp/types";

const today = todayIso();
const stored = () => JSON.parse(localStorage.getItem("dimaji-erp-data") ?? "null") as Db;
const view = (db: Db, email = "superadmin@dimaji.com") => {
  const user = db.employees.find((e) => e.email === email);
  if (!user) throw new Error("no user");
  const model = buildModel(db, user, today);
  return { model, totals: computeTotals(model, 7) };
};

describe("reducing-balance loans", () => {
  const loan = { amount: 120000, rate: 12, tenure: 12, frequency: "Monthly" as const, applicationDate: "2026-01-31", disbursementDate: "2026-01-31", firstEmiDate: "" };
  const rows = buildSchedule(loan);
  it("charges interest only on the amount still owed", () => {
    expect(rows).toHaveLength(12);
    expect(rows[0]).toMatchObject({ amount: 10662, interest: 1200, principal: 9462, dueDate: "2026-02-28" });
    expect(rows[1]?.interest).toBe(Math.round((120000 - 9462) * 0.01));
  });
  it("repays exactly the amount lent", () => {
    expect(rows.reduce((t, r) => t + r.principal, 0)).toBe(120000);
    expect(rows.at(-1)?.balance).toBe(0);
  });
});

describe("demo data", () => {
  const db = createSeed(today);
  const { model, totals } = view(db);
  it("meets the requested record counts", () => {
    expect(db.clients.length).toBeGreaterThanOrEqual(15);
    expect(db.loans.length).toBeGreaterThanOrEqual(10);
    expect(model.emis.length).toBeGreaterThanOrEqual(20);
    expect(db.txns.length).toBeGreaterThanOrEqual(25);
    expect(db.entries.length).toBeGreaterThanOrEqual(10);
    expect(db.employees.length).toBeGreaterThanOrEqual(5);
  });
  it("never records more than an EMI is worth", () => {
    for (const t of db.txns.filter((x) => x.type === "EMI Collection"))
      expect(t.amount).toBeLessThanOrEqual(model.emiById.get(t.emiId)?.amount ?? 0);
  });
  it("has work for today and money in both accounts", () => {
    expect(totals.dueToday.length).toBeGreaterThan(0);
    expect(totals.overdue.length).toBeGreaterThan(0);
    expect(totals.net).toBe(totals.income - totals.expenses);
    let cash = 0;
    let bank = 0;
    for (const l of model.ledger) {
      if (l.account === "Cash") cash += l.inflow - l.outflow;
      else bank += l.inflow - l.outflow;
    }
    expect(cash).toBeGreaterThan(0);
    expect(bank).toBeGreaterThan(0);
  });
});

describe("store", () => {
  beforeEach(() => {
    expect(login("superadmin@dimaji.com", "Super@123", true)).toBeNull();
  });

  it("updates EMI, loan, income and dashboard after a payment, and undoes it on reversal", () => {
    const before = view(stored());
    const emi = before.totals.overdue.find((e) => e.paid === 0);
    if (!emi) throw new Error("no overdue EMI");
    const txn = collectPayment({ clientId: emi.clientId, loanId: emi.loanId, emiId: emi.id, amount: emi.amount, method: "Cash", date: today, reference: "", notes: "" });
    const after = view(stored());
    expect(after.model.emiById.get(emi.id)?.status).toBe("Paid");
    expect(after.totals.outstanding).toBe(before.totals.outstanding - emi.amount);
    expect(after.totals.todayCollected).toBe(before.totals.todayCollected + emi.amount);
    expect(after.totals.income).toBe(before.totals.income + emi.interest);

    setTxnStatus(txn?.id ?? "", "Reversed");
    const undone = view(stored());
    expect(undone.totals.outstanding).toBe(before.totals.outstanding);
    expect(undone.totals.income).toBe(before.totals.income);
  });

  it("removes a deleted client's loans and receipts everywhere", () => {
    deleteClient("CL-1001");
    const { model } = view(stored());
    expect(model.loans.some((l) => l.clientId === "CL-1001")).toBe(false);
    expect(model.txns.some((t) => t.clientId === "CL-1001")).toBe(false);
  });

  it("refuses actions the role does not allow", () => {
    login("employee@dimaji.com", "Employee@123", true);
    expect(deleteClient("CL-1002")).toBe(false);
    expect(stored().clients.some((c) => c.id === "CL-1002")).toBe(true);
  });
});

describe("access", () => {
  const db = createSeed(today);
  it("limits employees to assigned clients and managers to their team", () => {
    const own = view(db, "employee@dimaji.com").model.clients;
    expect(own.length).toBeGreaterThan(0);
    expect(own.every((c) => c.assignedTo === "EMP-105")).toBe(true);
    expect(view(db, "manager@dimaji.com").model.clients.length).toBeGreaterThan(own.length);
  });
  it("keeps accounts away from managers and loans away from accountants", () => {
    expect(DEFAULT_ROLE_PERMISSIONS.Manager).not.toContain("accounts.view");
    expect(DEFAULT_ROLE_PERMISSIONS.Accountant).not.toContain("loans.view");
    expect(DEFAULT_ROLE_PERMISSIONS.Accountant).toContain("accounts.view");
  });
});

describe("reports and files", () => {
  it("profit and loss equals income minus expenses in the same records", () => {
    const db = createSeed(today);
    const { model, totals } = view(db);
    const report = REPORTS.find((r) => r.id === "profit-loss")?.build(db, model, { from: "", to: "", option: "" });
    expect(report?.footer).toEqual(["Total", totals.income, totals.expenses, totals.net]);
  });
  it("writes safe CSV and Indian amounts in words", () => {
    expect(toCsv([["a,b", '=HYPERLINK("x")', 5]])).toBe('"a,b","\'=HYPERLINK(""x"")",5');
    expect(rupeesInWords(125340)).toBe("Rupees one lakh twenty five thousand three hundred forty only");
  });
});
