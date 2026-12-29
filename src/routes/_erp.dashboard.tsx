import { useState, type ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { BarChart, COLORS, Donut, PALETTE, Progress } from "@/components/erp/charts";
import { ClientLink, LoanLink, useErp } from "@/components/erp/context";
import { Icon, type IconName } from "@/components/erp/icons";
import { Badge, buttonClass, Card, Empty, Stat, Tabs } from "@/components/erp/ui";
import { isCollection, total } from "@/lib/erp/calc";
import {
  fmtDate,
  inr,
  inrShort,
  lastMonths,
  monthKey,
  monthShort,
  num,
  relativeDue,
} from "@/lib/erp/format";
import type { Emi } from "@/lib/erp/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_erp/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard | Dimaji ERP" }] }),
  component: Dashboard,
});

function QuickActions() {
  const { can } = useErp();
  const base = buttonClass("outline");
  const actions: [string, ReactNode][] = [
    [
      "payments.create",
      <Link key="p" to="/payments" className={buttonClass("accent")}>
        <Icon name="payments" className="size-4" /> Collect payment
      </Link>,
    ],
    [
      "clients.create",
      <Link key="c" to="/clients" search={{ new: "1" }} className={base}>
        <Icon name="plus" className="size-4" /> Register new client
      </Link>,
    ],
    [
      "loans.create",
      <Link key="l" to="/loans" search={{ new: "1" }} className={base}>
        <Icon name="plus" className="size-4" /> Create new loan
      </Link>,
    ],
    [
      "income-expenses.create",
      <Link key="e" to="/income-expenses" search={{ new: "expense" }} className={base}>
        <Icon name="plus" className="size-4" /> Add expense
      </Link>,
    ],
    [
      "employees.create",
      <Link key="s" to="/employees" search={{ new: "1" }} className={base}>
        <Icon name="plus" className="size-4" /> Add employee
      </Link>,
    ],
  ];
  return (
    <div className="mb-5 flex flex-wrap gap-2" aria-label="Quick actions" role="group">
      {actions.filter(([p]) => can(p)).map(([, el]) => el)}
    </div>
  );
}

function Figure({ label, value, bad }: { label: string; value: string; bad?: boolean }) {
  return (
    <div className="min-w-0">
      <p className="text-[0.8125rem] text-sidebar-foreground">{label}</p>
      <p className={cn("text-lg font-semibold tabular-nums", bad && "text-warning")}>{value}</p>
    </div>
  );
}

function Dashboard() {
  const { user, model, totals: t, can, db } = useErp();
  const finance = can("income-expenses.view");
  const everyone = can("clients.all");
  const live = model.loans.filter((l) => l.status === "Active" || l.status === "Completed");
  const collectedPct = t.payable ? Math.round((t.collected / t.payable) * 100) : 0;
  const sum = (rows: Emi[]) => inr(total(rows, (e) => e.remaining));

  return (
    <>
      <div className="mb-4">
        <h1 className="text-xl font-semibold tracking-tight md:text-2xl">Dashboard</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {everyone
            ? `Welcome, ${user.name.split(" ")[0]}. Here is where the foundation stands today.`
            : `Welcome, ${user.name.split(" ")[0]}. These figures cover your assigned clients.`}
        </p>
      </div>
      <QuickActions />

      <div className="mb-4 grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section
          aria-label="Loan book"
          className="rounded-xl bg-primary p-5 text-primary-foreground shadow-card md:p-6"
        >
          <p className="text-[0.8125rem] text-sidebar-foreground">Total outstanding loan amount</p>
          <p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums md:text-4xl">
            {inr(t.outstanding)}
          </p>
          <p className="text-xs text-sidebar-foreground">Principal and interest still to collect</p>
          <Progress
            value={t.collected}
            max={t.payable}
            label="Share of repayments collected"
            className="mt-5 bg-sidebar-active"
          />
          <p className="mt-2 text-xs text-sidebar-foreground">
            {collectedPct}% of {inr(t.payable)} repayable has been collected
          </p>
          <div className="mt-5 grid grid-cols-2 gap-4 border-t border-primary-foreground/15 pt-4 sm:grid-cols-3">
            <Figure label="Total loans distributed" value={inr(t.distributed)} />
            <Figure label="Total amount collected" value={inr(t.collected)} />
            <Figure label="Loans disbursed" value={num(live.length)} />
          </div>
        </section>
        <div className="grid grid-cols-2 gap-3 md:gap-4">
          <Stat
            label="Today's collections"
            value={inr(t.todayCollected)}
            tone="success"
            hint={`${sum(t.dueToday)} still due today`}
          />
          <Stat
            label="Overdue EMI"
            value={sum(t.overdue)}
            tone={t.overdue.length ? "danger" : "success"}
            hint={`${t.overdue.length} EMIs past due`}
          />
          <Stat
            label="Upcoming EMI"
            value={sum(t.upcoming)}
            hint={`${t.upcoming.length} in the next ${db.settings.reminderDays} days`}
          />
          <Stat
            label="Total registered clients"
            value={num(t.clients)}
            hint={`${t.activeClients} active clients`}
          />
          {!finance && (
            <Stat
              label="Active clients"
              value={num(t.activeClients)}
              hint={`of ${t.clients} registered`}
            />
          )}
          {!finance && (
            <Stat
              label="Due today"
              value={sum(t.dueToday)}
              hint={`${t.dueToday.length} EMIs to collect`}
            />
          )}
        </div>
      </div>

      {finance && (
        <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
          <Stat
            label="Active clients"
            value={num(t.activeClients)}
            hint={`of ${t.clients} registered`}
          />
          <Stat label="Total income" value={inr(t.income)} hint="Interest, fees and other income" />
          <Stat
            label="Total expenses"
            value={inr(t.expenses)}
            hint="Salaries, rent and running costs"
          />
          <Stat
            label={t.net >= 0 ? "Net profit" : "Net loss"}
            value={inr(t.net)}
            tone={t.net >= 0 ? "success" : "danger"}
            hint="Income minus expenses"
          />
        </div>
      )}

      <Charts finance={finance} />
      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <PaymentAlerts />
        <RecentActivity />
      </div>
    </>
  );
}

function Charts({ finance }: { finance: boolean }) {
  const { model } = useErp();
  const months = lastMonths(model.today, 12);
  const half = months.slice(-6);
  const perMonth = <T,>(
    rows: T[],
    keys: string[],
    date: (r: T) => string,
    amount: (r: T) => number,
  ) => {
    const map = new Map(keys.map((k) => [k, 0]));
    for (const r of rows) {
      const k = monthKey(date(r));
      const have = map.get(k);
      if (have !== undefined) map.set(k, have + amount(r));
    }
    return keys.map((k) => map.get(k) ?? 0);
  };
  const entries = (kind: string) =>
    perMonth(
      model.entries.filter((e) => e.kind === kind),
      months,
      (e) => e.date,
      (e) => e.amount,
    );
  const collected = perMonth(
    model.txns.filter(isCollection),
    months,
    (x) => x.date,
    (x) => x.amount,
  );
  const due = perMonth(
    model.emis.filter((e) => e.dueDate <= model.today),
    half,
    (e) => e.dueDate,
    (e) => e.amount,
  );
  const paid = perMonth(
    model.emis.filter((e) => e.dueDate <= model.today),
    half,
    (e) => e.dueDate,
    (e) => e.paid,
  );
  const dueTotal = due.reduce((a, b) => a + b, 0);
  const rate = dueTotal ? Math.round((paid.reduce((a, b) => a + b, 0) / dueTotal) * 100) : 0;

  const byType = new Map<string, number>();
  for (const l of model.loans)
    if (l.status === "Active" || l.status === "Completed")
      byType.set(l.type, (byType.get(l.type) ?? 0) + l.amount);
  const segments = [...byType]
    .sort((a, b) => b[1] - a[1])
    .map(([name, value], i) => ({
      name,
      value,
      color: PALETTE[i % PALETTE.length] ?? COLORS.brand,
    }));

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {finance && (
        <Card title="Monthly income and expenses" hint="Last 12 months">
          <BarChart
            title="Monthly income and expenses"
            labels={months.map(monthShort)}
            series={[
              { name: "Income", color: COLORS.accent, values: entries("Income") },
              { name: "Expenses", color: COLORS.soft, values: entries("Expense") },
            ]}
          />
        </Card>
      )}
      <Card title="Monthly collections" hint="EMI receipts, last 12 months">
        <BarChart
          title="Monthly collections"
          labels={months.map(monthShort)}
          series={[{ name: "Collected", color: COLORS.brand, values: collected }]}
          height={finance ? 264 : 240}
        />
      </Card>
      <Card title="Loan distribution" hint="Amount paid out, by loan type">
        {segments.length ? (
          <Donut
            title="Loan distribution by type"
            segments={segments}
            center={inrShort(segments.reduce((s, x) => s + x.value, 0))}
            caption="distributed"
          />
        ) : (
          <Empty title="No loans disbursed yet" />
        )}
      </Card>
      <Card
        title="EMI collection performance"
        hint={`${rate}% of EMIs due in the last six months are paid`}
      >
        <BarChart
          title="EMI due and collected by month"
          labels={half.map(monthShort)}
          series={[
            { name: "Due", color: COLORS.soft, values: due },
            { name: "Collected", color: COLORS.accent, values: paid },
          ]}
          height={190}
        />
      </Card>
    </div>
  );
}

function PaymentAlerts() {
  const { totals: t, model, can } = useErp();
  const [tab, setTab] = useState<"today" | "upcoming" | "overdue">("today");
  const rows = { today: t.dueToday, upcoming: t.upcoming, overdue: t.overdue }[tab];
  return (
    <Card
      title="Payment alerts"
      flush
      action={
        <Link to="/emi" className="text-[0.8125rem] font-medium text-brand hover:underline">
          All EMIs
        </Link>
      }
    >
      <div className="px-4 md:px-5">
        <Tabs
          label="Payment alerts"
          value={tab}
          onChange={setTab}
          tabs={[
            { key: "today", label: "Due today", count: t.dueToday.length },
            { key: "upcoming", label: "Upcoming", count: t.upcoming.length },
            { key: "overdue", label: "Overdue", count: t.overdue.length },
          ]}
        />
      </div>
      <ul className="divide-y">
        {rows.slice(0, 6).map((e) => (
          <li key={e.id} className="flex items-center gap-3 px-4 py-3 md:px-5">
            <div className="min-w-0 flex-1 text-sm">
              <p className="truncate">
                <ClientLink id={e.clientId} />
              </p>
              <p className="text-xs text-muted-foreground">
                {e.loanId} · {relativeDue(e.dueDate, model.today)}
              </p>
            </div>
            <span className="text-sm font-medium tabular-nums">{inr(e.remaining)}</span>
            {can("payments.create") && (
              <Link to="/payments" search={{ emi: e.id }} className={buttonClass("outline", "sm")}>
                Collect
              </Link>
            )}
          </li>
        ))}
      </ul>
      {rows.length === 0 && (
        <Empty title="Nothing here" text="No EMIs to follow up in this list." />
      )}
    </Card>
  );
}

function RecentActivity() {
  const { model, can } = useErp();
  const [tab, setTab] = useState("payments");
  type Row = { key: string; icon: IconName; title: ReactNode; sub: string; side: ReactNode };
  const payments = model.txns
    .filter(isCollection)
    .slice(0, 6)
    .map((x): Row => ({
      key: x.id,
      icon: "payments",
      title: <ClientLink id={x.clientId} name={x.party} />,
      sub: `${x.id} · ${x.method} · ${fmtDate(x.date)}`,
      side: <span className="font-medium text-success-ink tabular-nums">{inr(x.amount)}</span>,
    }));
  const clients = [...model.clients]
    .sort((a, b) => b.regDate.localeCompare(a.regDate) || b.id.localeCompare(a.id))
    .slice(0, 6)
    .map((c): Row => ({
      key: c.id,
      icon: "user",
      title: <ClientLink id={c.id} />,
      sub: `${c.id} · ${c.city} · ${fmtDate(c.regDate)}`,
      side: <Badge>{c.status}</Badge>,
    }));
  const approvals = model.loans
    .filter((l) => l.approvalDate)
    .sort((a, b) => b.approvalDate.localeCompare(a.approvalDate))
    .slice(0, 6)
    .map((l): Row => ({
      key: l.id,
      icon: "loans",
      title: (
        <>
          <LoanLink id={l.id} />, {l.clientName}
        </>
      ),
      sub: `${inr(l.amount)} · approved ${fmtDate(l.approvalDate)}`,
      side: <Badge>{l.status}</Badge>,
    }));
  const txns = model.txns.slice(0, 6).map((x): Row => ({
    key: x.id,
    icon: "transactions",
    title: <span className="font-medium">{x.party || x.category}</span>,
    sub: `${x.category} · ${fmtDate(x.date)}`,
    side: <span className="tabular-nums">{inr(x.amount)}</span>,
  }));
  const lists: [string, string, Row[]][] = [
    ["payments", "Payments", payments],
    ["clients", "New clients", clients],
    ...(can("loans.view") ? [["loans", "Approvals", approvals] as [string, string, Row[]]] : []),
    ...(can("transactions.view")
      ? [["txns", "Transactions", txns] as [string, string, Row[]]]
      : []),
  ];
  const rows = lists.find(([k]) => k === tab)?.[2] ?? [];
  return (
    <Card title="Recent activities" flush>
      <div className="px-4 md:px-5">
        <Tabs
          label="Recent activities"
          value={tab}
          onChange={setTab}
          tabs={lists.map(([key, label]) => ({ key, label }))}
        />
      </div>
      <ul className="divide-y">
        {rows.map((r) => (
          <li key={r.key} className="flex items-center gap-3 px-4 py-3 md:px-5">
            <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-brand">
              <Icon name={r.icon} className="size-4" />
            </span>
            <div className="min-w-0 flex-1 text-sm">
              <p className="truncate">{r.title}</p>
              <p className="truncate text-xs text-muted-foreground">{r.sub}</p>
            </div>
            <div className="shrink-0 text-sm">{r.side}</div>
          </li>
        ))}
      </ul>
      {rows.length === 0 && <Empty title="No activity yet" />}
    </Card>
  );
}
