import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { BarChart, COLORS } from "@/components/erp/charts";
import { useErp } from "@/components/erp/context";
import {
  DataTable,
  FilterBar,
  FilterDate,
  FilterSelect,
  SearchBox,
} from "@/components/erp/data-table";
import { EntryForm } from "@/components/erp/forms";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Details,
  IconButton,
  Modal,
  Notice,
  PageHeader,
  Stat,
  StatRow,
  Tabs,
  toOptions,
} from "@/components/erp/ui";
import { total } from "@/lib/erp/calc";
import { exportCsv } from "@/lib/erp/files";
import { fmtDate, inr } from "@/lib/erp/format";
import { deleteEntry, toast } from "@/lib/erp/store";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, type EntryView } from "@/lib/erp/types";
import { mergeSearch, pickSearch } from "@/lib/utils";

export const Route = createFileRoute("/_erp/income-expenses")({
  validateSearch: pickSearch("tab", "q", "category", "from", "to", "new"),
  head: () => ({ meta: [{ title: "Income & Expenses | Dimaji ERP" }] }),
  component: IncomeExpenses,
});

function IncomeExpenses() {
  const { model, can } = useErp();
  const s = Route.useSearch();
  const navigate = Route.useNavigate();
  const set = (patch: typeof s) =>
    void navigate({
      to: ".",
      search: (p) => mergeSearch(p, patch),
      replace: true,
      resetScroll: false,
    });
  const [edit, setEdit] = useState<EntryView>();
  const [view, setView] = useState<EntryView>();
  const [remove, setRemove] = useState<EntryView>();
  const tab = s.tab === "income" || s.tab === "expense" ? s.tab : "all";
  const q = (s.q ?? "").toLowerCase();

  const inPeriod = model.entries.filter(
    (e) => (!s.from || e.date >= s.from) && (!s.to || e.date <= s.to),
  );
  const rows = inPeriod.filter(
    (e) =>
      (tab === "all" || e.kind.toLowerCase() === tab) &&
      (!s.category || e.category === s.category) &&
      [e.id, e.party, e.description, e.category].join(" ").toLowerCase().includes(q),
  );
  const income = total(inPeriod, (e) => (e.kind === "Income" ? e.amount : 0));
  const expenses = total(inPeriod, (e) => (e.kind === "Expense" ? e.amount : 0));
  const categories =
    tab === "income"
      ? INCOME_CATEGORIES
      : tab === "expense"
        ? EXPENSE_CATEGORIES
        : [...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES];
  const byCategory = (list: string[]) =>
    list.map((c) => total(inPeriod, (e) => (e.category === c ? e.amount : 0)));
  const adding = s.new === "income" ? "Income" : s.new === "expense" ? "Expense" : null;

  return (
    <>
      <PageHeader
        title="Income & Expenses"
        description="Interest and processing fees are added automatically from receipts."
        actions={
          <>
            <Button
              variant="outline"
              icon="download"
              onClick={() =>
                exportCsv(`income-expenses-${model.today}`, [
                  ["ID", "Date", "Type", "Category", "Name", "Description", "Method", "Amount"],
                  ...rows.map((e) => [
                    e.sourceTxn || e.id,
                    e.date,
                    e.kind,
                    e.category,
                    e.party,
                    e.description,
                    e.method,
                    e.amount,
                  ]),
                ])
              }
            >
              Export CSV
            </Button>
            {can("income-expenses.create") && (
              <>
                <Button variant="outline" icon="plus" onClick={() => set({ new: "expense" })}>
                  Add expense
                </Button>
                <Button icon="plus" onClick={() => set({ new: "income" })}>
                  Add income
                </Button>
              </>
            )}
          </>
        }
      />
      <StatRow>
        <Stat label="Total income" value={inr(income)} />
        <Stat label="Total expenses" value={inr(expenses)} />
        <Stat
          label={income >= expenses ? "Net profit" : "Net loss"}
          value={inr(income - expenses)}
          tone={income >= expenses ? "success" : "danger"}
          hint="Total income minus total expenses"
        />
      </StatRow>
      <div className="mb-4 grid gap-4 lg:grid-cols-2">
        <Card title="Income by category">
          <BarChart
            title="Income by category"
            height={180}
            labels={["Fees", "Service", "Interest", "Other"]}
            series={[
              { name: "Income", color: COLORS.accent, values: byCategory(INCOME_CATEGORIES) },
            ]}
          />
        </Card>
        <Card title="Expenses by category">
          <BarChart
            title="Expenses by category"
            height={180}
            labels={["Salaries", "Rent", "Power", "Travel", "Admin", "Other"]}
            series={[
              { name: "Expenses", color: COLORS.brand, values: byCategory(EXPENSE_CATEGORIES) },
            ]}
          />
        </Card>
      </div>
      <Card flush>
        <div className="px-4 pt-1 md:px-5">
          <Tabs
            label="Entries"
            value={tab}
            onChange={(t) => set({ tab: t === "all" ? "" : t, category: "" })}
            tabs={[
              { key: "all", label: "All" },
              { key: "income", label: "Income" },
              { key: "expense", label: "Expenses" },
            ]}
          />
        </div>
        <FilterBar
          onClear={
            s.q || s.category || s.from || s.to
              ? () => set({ q: "", category: "", from: "", to: "" })
              : undefined
          }
        >
          <SearchBox
            value={s.q ?? ""}
            onChange={(v) => set({ q: v })}
            placeholder="Search name or description"
          />
          <FilterSelect
            label="Category"
            all="All categories"
            value={s.category ?? ""}
            onChange={(v) => set({ category: v })}
            options={toOptions(categories)}
          />
          <FilterDate label="From" value={s.from ?? ""} onChange={(v) => set({ from: v })} />
          <FilterDate label="To" value={s.to ?? ""} onChange={(v) => set({ to: v })} />
        </FilterBar>
        <DataTable
          key={JSON.stringify({ ...s, new: "" })}
          label="Income and expenses"
          rows={rows}
          rowKey={(e) => e.id}
          emptyTitle="No entries found"
          columns={[
            {
              key: "date",
              header: "Date",
              cell: (e) => <span className="whitespace-nowrap">{fmtDate(e.date)}</span>,
              sort: (e) => e.date,
            },
            {
              key: "party",
              header: "Name",
              mobile: "title",
              sort: (e) => e.party,
              cell: (e) => (
                <span>
                  <span className="font-medium">{e.party}</span>
                  <span className="block text-xs font-normal text-muted-foreground">
                    {e.description}
                  </span>
                </span>
              ),
            },
            {
              key: "category",
              header: "Category",
              cell: (e) => e.category,
              sort: (e) => e.category,
            },
            {
              key: "kind",
              header: "Type",
              cell: (e) => (
                <Badge tone={e.kind === "Income" ? "success" : "neutral"}>
                  {e.sourceTxn ? "Automatic" : e.kind}
                </Badge>
              ),
            },
            { key: "method", header: "Method", cell: (e) => e.method },
            {
              key: "amount",
              header: "Amount",
              align: "right",
              mobile: "side",
              sort: (e) => (e.kind === "Income" ? e.amount : -e.amount),
              cell: (e) => (
                <span className={e.kind === "Income" ? "text-success-ink" : ""}>
                  {e.kind === "Income" ? "+" : "−"}
                  {inr(e.amount)}
                </span>
              ),
            },
          ]}
          actions={(e) => (
            <>
              <IconButton icon="eye" label={`View ${e.id}`} onClick={() => setView(e)} />
              {!e.sourceTxn && can("income-expenses.edit") && (
                <IconButton icon="edit" label={`Edit ${e.id}`} onClick={() => setEdit(e)} />
              )}
              {!e.sourceTxn && can("income-expenses.delete") && (
                <IconButton
                  icon="trash"
                  tone="danger"
                  label={`Delete ${e.id}`}
                  onClick={() => setRemove(e)}
                />
              )}
            </>
          )}
        />
      </Card>
      {adding && can("income-expenses.create") && (
        <EntryForm key={adding} kind={adding} onClose={() => set({ new: "" })} />
      )}
      {edit && <EntryForm kind={edit.kind} entry={edit} onClose={() => setEdit(undefined)} />}
      {view && (
        <Modal
          title={`${view.kind} details`}
          description={view.sourceTxn || view.id}
          onClose={() => setView(undefined)}
        >
          <Details
            items={[
              ["Amount", inr(view.amount)],
              ["Date", fmtDate(view.date)],
              ["Category", view.category],
              ["Payment method", view.method],
              [view.kind === "Income" ? "Received from" : "Paid to", view.party],
              ["Description", view.description],
              [
                "Supporting document",
                view.attachment
                  ? `${view.attachment.name} (${view.attachment.sizeKb} KB, simulated)`
                  : "None",
              ],
            ]}
          />
          {view.sourceTxn && (
            <div className="mt-5">
              <Notice>
                Created automatically from receipt {view.sourceTxn}. Reverse that payment to remove
                it.
              </Notice>
            </div>
          )}
        </Modal>
      )}
      {remove && (
        <ConfirmDialog
          title={`Delete this ${remove.kind.toLowerCase()}?`}
          text={`${remove.category}, ${inr(remove.amount)} on ${fmtDate(remove.date)}. Totals, accounts and reports will change.`}
          confirmLabel="Delete entry"
          onClose={() => setRemove(undefined)}
          onConfirm={() => {
            if (deleteEntry(remove.id)) toast("Entry deleted.");
            setRemove(undefined);
          }}
        />
      )}
    </>
  );
}
