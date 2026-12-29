import { createFileRoute } from "@tanstack/react-router";
import { useErp } from "@/components/erp/context";
import { FilterBar, FilterDate, FilterSelect, SearchBox } from "@/components/erp/data-table";
import { exportTxns, TxnTable } from "@/components/erp/tables";
import { Button, Card, PageHeader, Stat, StatRow, toOptions } from "@/components/erp/ui";
import { total } from "@/lib/erp/calc";
import { inr, num } from "@/lib/erp/format";
import { mergeSearch, pickSearch } from "@/lib/utils";

export const Route = createFileRoute("/_erp/transactions")({
  validateSearch: pickSearch("q", "type", "status", "from", "to"),
  head: () => ({ meta: [{ title: "Transactions | Dimaji ERP" }] }),
  component: Transactions,
});

function Transactions() {
  const { model } = useErp();
  const s = Route.useSearch();
  const navigate = Route.useNavigate();
  const set = (patch: typeof s) =>
    void navigate({
      to: ".",
      search: (p) => mergeSearch(p, patch),
      replace: true,
      resetScroll: false,
    });
  const q = (s.q ?? "").toLowerCase();
  const rows = model.txns.filter(
    (t) =>
      (!s.type || t.type === s.type) &&
      (!s.status || t.status === s.status) &&
      (!s.from || t.date >= s.from) &&
      (!s.to || t.date <= s.to) &&
      [t.id, t.party, t.loanId, t.emiId, t.reference, t.category]
        .join(" ")
        .toLowerCase()
        .includes(q),
  );
  const done = rows.filter((t) => t.status === "Success");
  const out = (t: (typeof rows)[number]) => t.type === "Expense" || t.type === "Loan Disbursement";
  const filtered = s.q || s.type || s.status || s.from || s.to;

  return (
    <>
      <PageHeader
        title="Transactions"
        description="Every rupee received and paid, newest first."
        actions={
          <Button variant="outline" icon="download" onClick={() => exportTxns(rows, model.today)}>
            Export CSV
          </Button>
        }
      />
      <StatRow>
        <Stat
          label="Transactions"
          value={num(rows.length)}
          hint={filtered ? "Matching the filters" : "In total"}
        />
        <Stat
          label="Money in"
          value={inr(total(done, (t) => (out(t) ? 0 : t.amount)))}
          tone="success"
        />
        <Stat label="Money out" value={inr(total(done, (t) => (out(t) ? t.amount : 0)))} />
        <Stat
          label="Pending or failed"
          value={num(rows.filter((t) => t.status === "Pending" || t.status === "Failed").length)}
        />
      </StatRow>
      <Card flush>
        <FilterBar
          onClear={
            filtered ? () => set({ q: "", type: "", status: "", from: "", to: "" }) : undefined
          }
        >
          <SearchBox
            value={s.q ?? ""}
            onChange={(v) => set({ q: v })}
            placeholder="Search ID, name or reference"
          />
          <FilterSelect
            label="Transaction type"
            all="All types"
            value={s.type ?? ""}
            onChange={(v) => set({ type: v })}
            options={toOptions([
              "EMI Collection",
              "Loan Disbursement",
              "Processing Fee",
              "Income",
              "Expense",
            ])}
          />
          <FilterSelect
            label="Status"
            all="All statuses"
            value={s.status ?? ""}
            onChange={(v) => set({ status: v })}
            options={toOptions(["Success", "Pending", "Failed", "Reversed"])}
          />
          <FilterDate label="From" value={s.from ?? ""} onChange={(v) => set({ from: v })} />
          <FilterDate label="To" value={s.to ?? ""} onChange={(v) => set({ to: v })} />
        </FilterBar>
        <TxnTable key={JSON.stringify(s)} rows={rows} />
      </Card>
    </>
  );
}
