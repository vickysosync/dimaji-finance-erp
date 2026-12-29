import { beforeEach, describe, expect, it } from "vitest";
import { balanceOf, buildModel, buildSchedule, computeTotals } from "@/lib/erp/calc";
import { toCsv } from "@/lib/erp/files";
import { rupeesInWords, todayIso } from "@/lib/erp/format";
import { buildNotifications } from "@/lib/erp/notifications";
import { DEFAULT_ROLE_PERMISSIONS, permissionsFor } from "@/lib/erp/permissions";
import { createSeed } from "@/lib/erp/seed";
import { REPORTS } from "@/lib/erp/reports";
import {
  addDocument,
  collectPayment,
  decideLoan,
  deleteAccountEntry,
  deleteAssignment,
  deleteClient,
  deleteDocument,
  deleteEmployee,
  deleteEntry,
  deleteService,
  disburseLoan,
  login,
  markRead,
  markUnread,
  resetDemoData,
  saveAccountEntry,
  saveAssignment,
  saveClient,
  saveEmployee,
  saveEntry,
  saveLoan,
  saveRolePermissions,
  saveService,
  setTxnStatus,
} from "@/lib/erp/store";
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
  const loan = {
    amount: 120000,
    rate: 12,
    tenure: 12,
    frequency: "Monthly" as const,
    applicationDate: "2026-01-31",
    disbursementDate: "2026-01-31",
    firstEmiDate: "",
  };
  const rows = buildSchedule(loan);
  it("charges interest only on the amount still owed", () => {
    expect(rows).toHaveLength(12);
    expect(rows[0]).toMatchObject({
      amount: 10662,
      interest: 1200,
      principal: 9462,
      dueDate: "2026-02-28",
    });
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
    const txn = collectPayment({
      clientId: emi.clientId,
      loanId: emi.loanId,
      emiId: emi.id,
      amount: emi.amount,
      method: "Cash",
      date: today,
      reference: "",
      notes: "",
    });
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
    const report = REPORTS.find((r) => r.id === "profit-loss")?.build(db, model, {
      from: "",
      to: "",
      option: "",
    });
    expect(report?.footer).toEqual(["Total", totals.income, totals.expenses, totals.net]);
  });

  it("builds all 11 reports cleanly from the live application data", () => {
    const db = createSeed(today);
    const { model } = view(db);
    expect(REPORTS).toHaveLength(11);
    for (const r of REPORTS) {
      const [from, to] = r.range(today);
      const result = r.build(db, model, { from, to, option: "" });
      expect(result.columns.length).toBeGreaterThan(0);
      expect(result.stats.length).toBeGreaterThan(0);
    }
  });

  it("writes safe CSV and Indian amounts in words", () => {
    expect(toCsv([["a,b", '=HYPERLINK("x")', 5]])).toBe('"a,b","\'=HYPERLINK(""x"")",5');
    expect(rupeesInWords(125340)).toBe(
      "Rupees one lakh twenty five thousand three hundred forty only",
    );
  });
});

describe("all ERP module CRUD workflows", () => {
  beforeEach(() => {
    expect(login("superadmin@dimaji.com", "Super@123", true)).toBeNull();
    resetDemoData();
  });

  it("creates and updates clients, then walks a loan from application to completion", () => {
    const clientId = saveClient({
      id: "",
      name: "Meera Santosh More",
      guardian: "Santosh More",
      mobile: "9823012345",
      altMobile: "",
      email: "meera@example.com",
      dob: "1990-05-10",
      gender: "Female",
      address: "Tarabai Park",
      city: "Kolhapur",
      district: "Kolhapur",
      state: "Maharashtra",
      pin: "416003",
      occupation: "Boutique owner",
      income: 35000,
      regDate: today,
      photo: "",
      idType: "Aadhaar Card",
      idNumber: "XXXX XXXX 1122",
      status: "Active",
      assignedTo: "EMP-105",
    });
    expect(clientId).toMatch(/^CL-/);
    if (!clientId) throw new Error("expected client id");

    const loanId = saveLoan({
      id: "",
      clientId,
      type: "Small Business Loan",
      amount: 24000,
      rate: 12,
      tenure: 2,
      frequency: "Monthly",
      fee: 480,
      applicationDate: today,
      approvalDate: "",
      disbursementDate: "",
      firstEmiDate: "",
      purpose: "Sewing stock",
      guarantorName: "Santosh More",
      guarantorMobile: "9823012346",
      guarantorRelation: "Husband",
      status: "Pending",
      remarks: "",
    });
    expect(loanId).toMatch(/^LN-/);
    if (!loanId) throw new Error("expected loan id");

    expect(decideLoan(loanId, "Under Review")).toBe(true);
    expect(decideLoan(loanId, "Approved")).toBe(true);
    expect(
      disburseLoan(loanId, {
        date: today,
        firstEmiDate: today,
        method: "Bank Transfer",
        reference: "NEFT998877",
      }),
    ).toBe(true);

    const activeView = view(stored()).model.loanById.get(loanId);
    expect(activeView?.status).toBe("Active");
    expect(activeView?.emis).toHaveLength(2);

    for (const emi of activeView?.emis ?? []) {
      const txn = collectPayment({
        clientId,
        loanId,
        emiId: emi.id,
        amount: emi.amount,
        method: "UPI",
        date: today,
        reference: `UPI-${emi.no}`,
        notes: "",
      });
      expect(txn).not.toBeNull();
    }

    const completedView = view(stored()).model.loanById.get(loanId);
    expect(completedView?.status).toBe("Completed");
    expect(completedView?.outstanding).toBe(0);
  });

  it("handles income, expense, accounts ledger, services, documents, employees, and notifications", () => {
    const before = view(stored());
    const beforeCash = balanceOf(before.model.ledger, "Cash");
    const beforeBank = balanceOf(before.model.ledger, "Bank");

    expect(
      saveEntry({
        id: "",
        kind: "Income",
        category: "Other Income",
        amount: 5000,
        date: today,
        method: "Cash",
        party: "Local Donor",
        description: "Community grant",
        attachment: null,
      }),
    ).toBe(true);
    expect(
      saveEntry({
        id: "",
        kind: "Expense",
        category: "Electricity",
        amount: 1200,
        date: today,
        method: "UPI",
        party: "MSEDCL",
        description: "Monthly bill",
        attachment: { name: "bill.pdf", sizeKb: 42 },
      }),
    ).toBe(true);

    const afterEntries = view(stored());
    expect(afterEntries.totals.income).toBe(before.totals.income + 5000);
    expect(afterEntries.totals.expenses).toBe(before.totals.expenses + 1200);
    expect(afterEntries.totals.net).toBe(afterEntries.totals.income - afterEntries.totals.expenses);
    expect(balanceOf(afterEntries.model.ledger, "Cash")).toBe(beforeCash + 5000);
    expect(balanceOf(afterEntries.model.ledger, "Bank")).toBe(beforeBank - 1200);

    const addedIncome = stored().entries.find((e) => e.party === "Local Donor");
    if (addedIncome) expect(deleteEntry(addedIncome.id)).toBe(true);

    expect(
      saveAccountEntry({
        id: "",
        date: today,
        kind: "Transfer",
        account: "Cash",
        amount: 2000,
        description: "Deposit to bank",
      }),
    ).toBe(true);
    const afterTransfer = view(stored());
    expect(balanceOf(afterTransfer.model.ledger, "Cash")).toBe(beforeCash - 2000);
    expect(balanceOf(afterTransfer.model.ledger, "Bank")).toBe(beforeBank - 1200 + 2000);
    const transferEntry = stored().accountEntries.find((a) => a.description === "Deposit to bank");
    if (transferEntry) expect(deleteAccountEntry(transferEntry.id)).toBe(true);

    expect(
      saveService({
        id: "",
        name: "Artisan Equipment Support",
        category: "Small Business Financial Assistance",
        description: "Tools for Kolhapuri chappal makers",
        eligibility: "Kolhapur artisans",
        maxAmount: 50000,
        status: "Active",
      }),
    ).toBe(true);
    const srv = stored().services.find((s) => s.name === "Artisan Equipment Support");
    expect(srv).toBeDefined();
    if (srv) {
      expect(
        saveAssignment({
          id: "",
          serviceId: srv.id,
          clientId: "CL-1001",
          date: today,
          status: "In Progress",
          notes: "Verified workshop",
        }),
      ).toBe(true);
      const sa = stored().assignments.find((a) => a.serviceId === srv.id);
      if (sa) expect(deleteAssignment(sa.id)).toBe(true);
      expect(deleteService(srv.id)).toBe(true);
    }

    expect(
      addDocument({
        title: "Shop Act Licence",
        category: "Income Proof",
        clientId: "CL-1001",
        loanId: "LN-2001",
        fileName: "shop-act.pdf",
        sizeKb: 210,
        data: "",
      }),
    ).toBe(true);
    const doc = stored().documents.find((d) => d.title === "Shop Act Licence");
    expect(doc).toBeDefined();
    if (doc) expect(deleteDocument(doc.id)).toBe(true);

    expect(
      saveEmployee({
        id: "",
        name: "Sneha Vilas Kadam",
        email: "admin@dimaji.com",
        password: "Password@123",
        mobile: "9822001122",
        address: "Kolhapur",
        joiningDate: today,
        department: "Field Operations",
        designation: "Field Officer",
        role: "Employee",
        status: "Active",
        reportsTo: "EMP-103",
        photo: "",
        permissions: null,
      }),
    ).toBe("Another employee already uses this email.");

    expect(
      saveEmployee({
        id: "",
        name: "Prasad Kulkarni",
        email: "prasad@dimaji.com",
        password: "Password@123",
        mobile: "9822001122",
        address: "Kolhapur",
        joiningDate: today,
        department: "Field Operations",
        designation: "Field Officer",
        role: "Employee",
        status: "Active",
        reportsTo: "EMP-103",
        photo: "",
        permissions: null,
      }),
    ).toBeNull();
    const prasad = stored().employees.find((e) => e.email === "prasad@dimaji.com");
    expect(prasad).toBeDefined();
    if (prasad) expect(deleteEmployee(prasad.id)).toBeNull();

    expect(
      saveRolePermissions("Employee", [...DEFAULT_ROLE_PERMISSIONS.Employee, "reports.view"]),
    ).toBe(true);
    const emp = stored().employees.find((e) => e.email === "employee@dimaji.com");
    if (emp) expect(permissionsFor(emp, stored().rolePermissions).has("reports.view")).toBe(true);

    const dbNow = stored();
    const userNow = dbNow.employees.find((e) => e.email === "superadmin@dimaji.com")!;
    const modelNow = buildModel(dbNow, userNow, today);
    const granted = permissionsFor(userNow, dbNow.rolePermissions);
    const notices = buildNotifications(dbNow, modelNow, userNow, (p) => granted.has(p));
    expect(notices.length).toBeGreaterThan(0);
    const firstId = notices[0]!.id;
    markRead([firstId]);
    expect(stored().readNotifications[userNow.id]).toContain(firstId);
    markUnread(firstId);
    expect(stored().readNotifications[userNow.id]).not.toContain(firstId);
  });
});
