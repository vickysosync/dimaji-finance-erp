import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useErp } from "@/components/erp/context";
import { DataTable, FilterBar, FilterDate, SearchBox } from "@/components/erp/data-table";
import { isAmount, useForm } from "@/components/erp/forms";
import {
  Button,
  Card,
  ConfirmDialog,
  FormGrid,
  FormModal,
  IconButton,
  PageHeader,
  SelectField,
  Stat,
  StatRow,
  Tabs,
  TextField,
  toOptions,
} from "@/components/erp/ui";
import { balanceOf } from "@/lib/erp/calc";
import { exportCsv } from "@/lib/erp/files";
import { fmtDate, inr, monthKey, monthLabel, todayIso } from "@/lib/erp/format";
import { deleteAccountEntry, saveAccountEntry, toast } from "@/lib/erp/store";
import type { AccountEntry, AccountName, LedgerLine } from "@/lib/erp/types";
import { mergeSearch, pickSearch } from "@/lib/utils";

export const Route = createFileRoute("/_erp/accounts")({
  validateSearch: pickSearch("tab", "q", "from", "to"),
  head: () => ({ meta: [{ title: "Accounts | Dimaji ERP" }] }),
  component: Accounts,
});

const KINDS = [
  { value: "Credit", label: "Money in (credit)" },
  { value: "Debit", label: "Money out (debit)" },
  { value: "Transfer", label: "Transfer to the other account" },
];

function AccountForm({ entry, onClose }: { entry?: AccountEntry; onClose: () => void }) {
  const f = useForm({
    kind: entry?.kind ?? "Credit",
    account: entry?.account ?? "Bank",
    amount: entry ? String(entry.amount) : "",
    date: entry?.date ?? todayIso(),
    description: entry?.description ?? "",
  });
  const { v, set, errors } = f;
  return (
    <FormModal
      title={entry ? "Edit account entry" : "Add account entry"}
      description="For opening balances, bank charges, deposits and withdrawals."
      submitLabel={entry ? "Save changes" : "Add entry"}
      onClose={onClose}
      onSubmit={() => {
        const ok = f.check([
          ["amount", isAmount(v.amount), "Enter the amount in rupees."],
          ["date", v.date !== "" && v.date <= todayIso(), "Use today or an earlier date."],
          ["description", v.description.trim() !== "", "Enter what this is for."],
        ]);
        if (
          ok &&
          saveAccountEntry({
            id: entry?.id ?? "",
            kind: v.kind as AccountEntry["kind"],
            account: v.account as AccountName,
            amount: Number(v.amount),
            date: v.date,
            description: v.description.trim(),
          })
        ) {
          toast(entry ? "Account entry saved." : "Account entry added.");
          onClose();
        }
      }}
    >
      <FormGrid>
        <SelectField label="Entry type" value={v.kind} onChange={set("kind")} options={KINDS} />
        <SelectField
          label={v.kind === "Transfer" ? "From account" : "Account"}
          value={v.account}
          onChange={set("account")}
          options={toOptions(["Cash", "Bank"])}
        />
        <TextField
          label="Amount (₹)"
          required
          inputMode="numeric"
          value={v.amount}
          onChange={set("amount")}
          error={errors["amount"]}
        />
        <TextField
          label="Date"
          required
          type="date"
          max={todayIso()}
          value={v.date}
          onChange={set("date")}
          error={errors["date"]}
        />
        <TextField
          label="Description"
          required
          value={v.description}
          onChange={set("description")}
          error={errors["description"]}
          className="sm:col-span-2"
        />
      </FormGrid>
    </FormModal>
  );
}

function Accounts() {
  const { model, totals: t, db, can } = useErp();
  const s = Route.useSearch();
  const navigate = Route.useNavigate();
  const set = (patch: typeof s) =>
    void navigate({
      to: ".",
      search: (p) => mergeSearch(p, patch),
      replace: true,
      resetScroll: false,
    });
  const [form, setForm] = useState<{ entry?: AccountEntry }>();
  const [remove, setRemove] = useState<string>();
  const tab = ["cash", "bank", "daily", "monthly"].includes(s.tab ?? "") ? (s.tab ?? "") : "ledger";
  const summary = tab === "daily" || tab === "monthly";
  const account: AccountName | undefined =
    tab === "cash" ? "Cash" : tab === "bank" ? "Bank" : undefined;

  // Balances run over the whole ledger first, so a filter never changes them.
  let running = 0;
  const lines = model.ledger
    .filter((l) => !account || l.account === account)
    .map((l) => ({ ...l, balance: (running += l.inflow - l.outflow) }));
  const inPeriod = (date: string) => (!s.from || date >= s.from) && (!s.to || date <= s.to);
  const q = (s.q ?? "").toLowerCase();
  const rows = lines
    .filter((l) => inPeriod(l.date) && `${l.ref} ${l.particulars}`.toLowerCase().includes(q))
    .reverse();

  const groups = new Map<
    string,
    { key: string; inflow: number; outflow: number; closing: number }
  >();
  for (const l of lines) {
    if (!inPeriod(l.date)) continue;
    const key = tab === "monthly" ? monthKey(l.date) : l.date;
    const g = groups.get(key) ?? { key, inflow: 0, outflow: 0, closing: 0 };
    // Moving money between cash and bank is neither income nor outgoing for the foundation.
    const transfer = db.accountEntries.find((a) => a.id === l.accountEntryId)?.kind === "Transfer";
    if (!transfer) {
      g.inflow += l.inflow;
      g.outflow += l.outflow;
    }
    g.closing = l.balance;
    groups.set(key, g);
  }
  const periods = [...groups.values()].reverse();
  const label = (k: string) => (k.length === 7 ? monthLabel(k) : fmtDate(k));

  return (
    <>
      <PageHeader
        title="Accounts"
        description="Cash and bank balances with every movement."
        actions={
          <>
            <Button
              variant="outline"
              icon="download"
              onClick={() =>
                exportCsv(
                  `accounts-${tab}-${model.today}`,
                  summary
                    ? [
                        ["Period", "Money in", "Money out", "Closing balance"],
                        ...periods.map((g) => [label(g.key), g.inflow, g.outflow, g.closing]),
                      ]
                    : [
                        ["Date", "Reference", "Particulars", "Account", "In", "Out", "Balance"],
                        ...rows.map((l) => [
                          l.date,
                          l.ref,
                          l.particulars,
                          l.account,
                          l.inflow,
                          l.outflow,
                          l.balance,
                        ]),
                      ],
                )
              }
            >
              Export CSV
            </Button>
            {can("accounts.create") && (
              <Button icon="plus" onClick={() => setForm({})}>
                Add account entry
              </Button>
            )}
          </>
        }
      />
      <div className="mb-3 grid gap-3 sm:grid-cols-2 md:mb-4 md:gap-4">
        {(["Cash", "Bank"] as const).map((a) => (
          <div key={a} className="rounded-xl bg-primary p-5 text-primary-foreground shadow-card">
            <p className="text-[0.8125rem] text-sidebar-foreground">{a} balance</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">
              {inr(balanceOf(model.ledger, a))}
            </p>
          </div>
        ))}
      </div>
      <StatRow>
        <Stat label="Total income" value={inr(t.income)} />
        <Stat label="Total expenses" value={inr(t.expenses)} />
        <Stat label="Total collections" value={inr(t.collected)} />
        <Stat label="Total outstanding" value={inr(t.outstanding)} />
      </StatRow>
      <Card flush>
        <div className="px-4 pt-1 md:px-5">
          <Tabs
            label="Account views"
            value={tab}
            onChange={(x) => set({ tab: x === "ledger" ? "" : x })}
            tabs={[
              { key: "ledger", label: "Account ledger" },
              { key: "cash", label: "Cash transactions" },
              { key: "bank", label: "Bank transactions" },
              { key: "daily", label: "Daily summary" },
              { key: "monthly", label: "Monthly summary" },
            ]}
          />
        </div>
        <FilterBar
          onClear={s.q || s.from || s.to ? () => set({ q: "", from: "", to: "" }) : undefined}
        >
          {!summary && (
            <SearchBox
              value={s.q ?? ""}
              onChange={(v) => set({ q: v })}
              placeholder="Search reference or name"
            />
          )}
          <FilterDate label="From" value={s.from ?? ""} onChange={(v) => set({ from: v })} />
          <FilterDate label="To" value={s.to ?? ""} onChange={(v) => set({ to: v })} />
        </FilterBar>
        {summary ? (
          <DataTable
            key={JSON.stringify(s)}
            label={`${tab} financial summary`}
            rows={periods}
            rowKey={(g) => g.key}
            pageSize={12}
            columns={[
              {
                key: "period",
                header: tab === "daily" ? "Date" : "Month",
                mobile: "title",
                cell: (g) => <span className="font-medium">{label(g.key)}</span>,
                sort: (g) => g.key,
              },
              {
                key: "in",
                header: "Money in",
                align: "right",
                cell: (g) => inr(g.inflow),
                sort: (g) => g.inflow,
              },
              {
                key: "out",
                header: "Money out",
                align: "right",
                cell: (g) => inr(g.outflow),
                sort: (g) => g.outflow,
              },
              {
                key: "net",
                header: "Net movement",
                align: "right",
                cell: (g) => inr(g.inflow - g.outflow),
                sort: (g) => g.inflow - g.outflow,
              },
              {
                key: "closing",
                header: "Closing balance",
                align: "right",
                mobile: "side",
                cell: (g) => <span className="font-medium">{inr(g.closing)}</span>,
              },
            ]}
          />
        ) : (
          <DataTable<LedgerLine & { balance: number }>
            key={JSON.stringify(s)}
            label="Account ledger"
            rows={rows}
            rowKey={(l) => l.key}
            columns={[
              {
                key: "date",
                header: "Date",
                cell: (l) => <span className="whitespace-nowrap">{fmtDate(l.date)}</span>,
              },
              {
                key: "ref",
                header: "Reference",
                cell: (l) => <span className="tabular-nums">{l.ref}</span>,
              },
              {
                key: "particulars",
                header: "Particulars",
                mobile: "title",
                cell: (l) => l.particulars,
              },
              { key: "account", header: "Account", cell: (l) => l.account },
              {
                key: "in",
                header: "In",
                align: "right",
                cell: (l) =>
                  l.inflow ? <span className="text-success-ink">{inr(l.inflow)}</span> : "—",
              },
              {
                key: "out",
                header: "Out",
                align: "right",
                cell: (l) => (l.outflow ? inr(l.outflow) : "—"),
              },
              {
                key: "balance",
                header: "Balance",
                align: "right",
                mobile: "side",
                cell: (l) => <span className="font-medium">{inr(l.balance)}</span>,
              },
            ]}
            actions={(l) => {
              const entry = db.accountEntries.find((a) => a.id === l.accountEntryId);
              if (!entry)
                return <span className="px-2 text-xs text-muted-foreground">Automatic</span>;
              return (
                <>
                  {can("accounts.edit") && (
                    <IconButton
                      icon="edit"
                      label={`Edit ${l.ref}`}
                      onClick={() => setForm({ entry })}
                    />
                  )}
                  {can("accounts.delete") && (
                    <IconButton
                      icon="trash"
                      tone="danger"
                      label={`Delete ${l.ref}`}
                      onClick={() => setRemove(l.ref)}
                    />
                  )}
                </>
              );
            }}
          />
        )}
      </Card>
      {form && <AccountForm {...form} onClose={() => setForm(undefined)} />}
      {remove && (
        <ConfirmDialog
          title={`Delete ${remove}?`}
          text="Cash and bank balances will be recalculated without this entry."
          confirmLabel="Delete entry"
          onClose={() => setRemove(undefined)}
          onConfirm={() => {
            if (deleteAccountEntry(remove)) toast("Account entry deleted.");
            setRemove(undefined);
          }}
        />
      )}
    </>
  );
}
