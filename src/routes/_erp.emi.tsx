import { createFileRoute } from "@tanstack/react-router";
import { useErp } from "@/components/erp/context";
import { FilterBar, FilterDate, FilterSelect, SearchBox } from "@/components/erp/data-table";
import { useClientOptions } from "@/components/erp/forms";
import { EmiTable } from "@/components/erp/tables";
import { Button, Card, PageHeader, Stat, StatRow, Tabs, toOptions } from "@/components/erp/ui";
import { total } from "@/lib/erp/calc";
import { exportCsv } from "@/lib/erp/files";
import { inr } from "@/lib/erp/format";
import type { Emi } from "@/lib/erp/types";
import { mergeSearch, pickSearch } from "@/lib/utils";

export const Route = createFileRoute("/_erp/emi")({
  validateSearch: pickSearch("tab", "q", "client", "loan", "status", "from", "to"),
  head: () => ({ meta: [{ title: "EMI Management | Dimaji ERP" }] }),
  component: EmiPage,
});

function EmiPage() {
  const { model, totals: t, db } = useErp();
  const s = Route.useSearch();
  const navigate = Route.useNavigate();
  const set = (patch: typeof s) =>
    void navigate({
      to: ".",
      search: (p) => mergeSearch(p, patch),
      replace: true,
      resetScroll: false,
    });
  const clients = useClientOptions((c) => model.emis.some((e) => e.clientId === c.id));
  const byDue = [...model.emis].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const today = byDue.filter((e) => e.dueDate === model.today);
  const lists: Record<string, Emi[]> = {
    today,
    upcoming: byDue.filter((e) => e.dueDate > model.today && e.remaining > 0),
    overdue: t.overdue,
    partial: byDue.filter((e) => e.paid > 0 && e.remaining > 0),
    paid: byDue.filter((e) => e.status === "Paid").reverse(),
    all: byDue,
  };
  const tab = s.tab && lists[s.tab] ? s.tab : "today";
  const q = (s.q ?? "").toLowerCase();
  const rows = (lists[tab] ?? []).filter(
    (e) =>
      (!s.client || e.clientId === s.client) &&
      (!s.loan || e.loanId === s.loan) &&
      (!s.status || e.status === s.status) &&
      (!s.from || e.dueDate >= s.from) &&
      (!s.to || e.dueDate <= s.to) &&
      `${e.id} ${model.clientById.get(e.clientId)?.name}`.toLowerCase().includes(q),
  );
  const filtered = s.q || s.client || s.loan || s.status || s.from || s.to;
  const sum = (list: Emi[]) => inr(total(list, (e) => e.remaining));

  return (
    <>
      <PageHeader
        title="EMI Management"
        description="Schedules are created automatically when a loan is disbursed."
        actions={
          <Button
            variant="outline"
            icon="download"
            onClick={() =>
              exportCsv(`emi-${tab}-${model.today}`, [
                [
                  "EMI ID",
                  "Client",
                  "Loan ID",
                  "EMI amount",
                  "Due date",
                  "Paid",
                  "Remaining",
                  "Status",
                ],
                ...rows.map((e) => [
                  e.id,
                  model.clientById.get(e.clientId)?.name ?? "",
                  e.loanId,
                  e.amount,
                  e.dueDate,
                  e.paid,
                  e.remaining,
                  e.status,
                ]),
              ])
            }
          >
            Export CSV
          </Button>
        }
      />
      <StatRow>
        <Stat label="Still due today" value={sum(t.dueToday)} hint={`${t.dueToday.length} EMIs`} />
        <Stat
          label="Upcoming"
          value={sum(t.upcoming)}
          hint={`Next ${db.settings.reminderDays} days`}
        />
        <Stat
          label="Overdue"
          value={sum(t.overdue)}
          hint={`${t.overdue.length} EMIs`}
          {...(t.overdue.length ? { tone: "danger" as const } : {})}
        />
        <Stat
          label="Paid EMIs"
          value={String(lists["paid"]?.length ?? 0)}
          hint={`of ${model.emis.length} scheduled`}
        />
      </StatRow>
      <Card flush>
        <div className="px-4 pt-1 md:px-5">
          <Tabs
            label="EMI lists"
            value={tab}
            onChange={(x) => set({ tab: x, status: "" })}
            tabs={[
              { key: "today", label: "Today", count: today.length },
              { key: "upcoming", label: "Upcoming", count: lists["upcoming"]?.length ?? 0 },
              { key: "overdue", label: "Overdue", count: t.overdue.length },
              { key: "partial", label: "Partially paid", count: lists["partial"]?.length ?? 0 },
              { key: "paid", label: "Paid", count: lists["paid"]?.length ?? 0 },
              { key: "all", label: "All EMIs", count: model.emis.length },
            ]}
          />
        </div>
        <FilterBar
          onClear={
            filtered
              ? () => set({ q: "", client: "", loan: "", status: "", from: "", to: "" })
              : undefined
          }
        >
          <SearchBox
            value={s.q ?? ""}
            onChange={(v) => set({ q: v })}
            placeholder="Search EMI ID or client"
          />
          <FilterSelect
            label="Client"
            all="All clients"
            value={s.client ?? ""}
            onChange={(v) => set({ client: v, loan: "" })}
            options={clients}
          />
          <FilterSelect
            label="Loan"
            all="All loans"
            value={s.loan ?? ""}
            onChange={(v) => set({ loan: v })}
            options={model.loans
              .filter((l) => l.disbursementDate && (!s.client || l.clientId === s.client))
              .map((l) => ({ value: l.id, label: l.id, hint: l.clientName }))}
          />
          <FilterSelect
            label="Payment status"
            all="All statuses"
            value={s.status ?? ""}
            onChange={(v) => set({ status: v })}
            options={toOptions(["Paid", "Pending", "Partially Paid", "Overdue"])}
          />
          <FilterDate label="Due from" value={s.from ?? ""} onChange={(v) => set({ from: v })} />
          <FilterDate label="Due to" value={s.to ?? ""} onChange={(v) => set({ to: v })} />
        </FilterBar>
        <EmiTable key={JSON.stringify(s)} rows={rows} />
      </Card>
    </>
  );
}
