import { createFileRoute } from "@tanstack/react-router";
import { BarChart, COLORS } from "@/components/erp/charts";
import { useErp } from "@/components/erp/context";
import { DataTable } from "@/components/erp/data-table";
import { Letterhead, printSheet } from "@/components/erp/print";
import {
  Button,
  Card,
  Empty,
  PageHeader,
  Select,
  SelectField,
  Stat,
  StatRow,
  TextField,
  toOptions,
} from "@/components/erp/ui";
import { exportCsv } from "@/lib/erp/files";
import { fmtDate, inr, lastMonths, monthEnd, monthLabel, num } from "@/lib/erp/format";
import { REPORTS, type Cell, type ReportColumn } from "@/lib/erp/reports";
import { cn, mergeSearch, pickSearch } from "@/lib/utils";

export const Route = createFileRoute("/_erp/reports")({
  validateSearch: pickSearch("r", "period", "from", "to", "month", "year", "option"),
  head: () => ({ meta: [{ title: "Reports & Analytics | Dimaji ERP" }] }),
  component: Reports,
});

const show = (c: ReportColumn | undefined, v: Cell) =>
  typeof v === "number"
    ? c?.kind === "money"
      ? inr(v)
      : num(v)
    : c?.kind === "date" && v
      ? fmtDate(v).replace("undefined", "")
      : v;

function Reports() {
  const { db, model, can } = useErp();
  const s = Route.useSearch();
  const navigate = Route.useNavigate();
  const set = (patch: typeof s) =>
    void navigate({
      to: ".",
      search: (p) => mergeSearch(p, patch),
      replace: true,
      resetScroll: false,
    });
  const list = REPORTS.filter((r) => can(`reports.${r.group}`));
  const report = list.find((r) => r.id === s.r) ?? list[0];
  if (!report)
    return (
      <Card>
        <Empty title="No reports available" text="Your role has no report groups switched on." />
      </Card>
    );

  const year = s.year ?? model.today.slice(0, 4);
  const month = s.month ?? model.today.slice(0, 7);
  const period = s.period ?? "range";
  const [from0, to0] = report.range(model.today);
  const from =
    period === "month" ? `${month}-01` : period === "year" ? `${year}-01-01` : (s.from ?? from0);
  const to =
    period === "month" ? monthEnd(month) : period === "year" ? `${year}-12-31` : (s.to ?? to0);
  const result = report.build(db, model, { from, to, option: s.option ?? "" });
  const text =
    from || to ? `${from ? fmtDate(from) : "Start"} to ${to ? fmtDate(to) : "today"}` : "All dates";
  const scope = [text, s.option].filter(Boolean).join(" · ");
  const right = (c: ReportColumn) => c.kind === "money" || c.kind === "count";
  const colors = [COLORS.accent, COLORS.brand];
  const years = [0, 1, 2, 3].map((i) => String(Number(model.today.slice(0, 4)) - i));

  const print = () =>
    printSheet(
      `${report.title} ${model.today}`,
      <div>
        <Letterhead settings={db.settings} />
        <h1 className="mt-5 text-lg font-semibold">{report.title}</h1>
        <p className="text-sm">
          {scope}. Prepared on {fmtDate(model.today)}.
        </p>
        <dl className="my-4 flex flex-wrap gap-x-10 gap-y-2 text-sm">
          {result.stats.map(([k, v]) => (
            <div key={k}>
              <dt className="text-xs">{k}</dt>
              <dd className="font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="border-y-2 text-left">
              {result.columns.map((c) => (
                <th key={c.label} className={cn("px-1.5 py-1.5", right(c) && "text-right")}>
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {result.rows.map((row, i) => (
              <tr key={i} className="border-b">
                {row.map((v, k) => (
                  <td key={k} className={cn("px-1.5 py-1", typeof v === "number" && "text-right")}>
                    {show(result.columns[k], v)}
                  </td>
                ))}
              </tr>
            ))}
            {result.footer && (
              <tr className="border-y-2 font-semibold">
                {result.footer.map((v, k) => (
                  <td
                    key={k}
                    className={cn("px-1.5 py-1.5", typeof v === "number" && "text-right")}
                  >
                    {typeof v === "number" ? show(result.columns[k], v) : v}
                  </td>
                ))}
              </tr>
            )}
          </tbody>
        </table>
        <p className="mt-6 text-xs">Demo report with sample data.</p>
      </div>,
    );

  return (
    <>
      <PageHeader
        title="Reports & Analytics"
        description="Built from the records in the ERP at this moment."
        actions={
          <>
            <Button variant="outline" icon="print" onClick={print}>
              Print report
            </Button>
            <Button
              icon="download"
              onClick={() =>
                exportCsv(`${report.id}-${model.today}`, [
                  [report.title, scope],
                  [],
                  result.columns.map((c) => c.label),
                  ...result.rows,
                  ...(result.footer ? [result.footer] : []),
                ])
              }
            >
              Export CSV
            </Button>
          </>
        }
      />
      <div className="grid gap-4 xl:grid-cols-[16rem_minmax(0,1fr)]">
        <div className="xl:hidden">
          <Select
            ariaLabel="Report"
            value={report.id}
            onChange={(r) => set({ r, from: "", to: "", option: "" })}
            options={list.map((r) => ({ value: r.id, label: r.title }))}
          />
        </div>
        <nav
          aria-label="Reports"
          className="hidden self-start rounded-xl border bg-card p-2 shadow-card xl:block"
        >
          {(["operational", "financial"] as const).map((g) => {
            const items = list.filter((r) => r.group === g);
            return items.length === 0 ? null : (
              <div key={g} className="mb-2 last:mb-0">
                <p className="px-3 pt-2 pb-1 text-xs text-muted-foreground">
                  {g === "operational" ? "Operations" : "Finance"}
                </p>
                {items.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    aria-current={r.id === report.id ? "page" : undefined}
                    onClick={() => set({ r: r.id, from: "", to: "", option: "" })}
                    className={cn(
                      "block w-full rounded-lg px-3 py-2 text-left text-sm",
                      r.id === report.id
                        ? "bg-primary font-medium text-primary-foreground"
                        : "hover:bg-muted",
                    )}
                  >
                    {r.title.replace(" Report", "")}
                  </button>
                ))}
              </div>
            );
          })}
        </nav>
        <div className="min-w-0">
          <Card title={report.title} hint={`${report.about}. ${scope}.`} className="mb-4">
            <div className="grid grid-cols-2 items-start gap-3 md:grid-cols-4">
              <SelectField
                label="Period"
                value={period}
                onChange={(p) => set({ period: p === "range" ? "" : p })}
                options={[
                  { value: "range", label: "Date range" },
                  { value: "month", label: "Month" },
                  { value: "year", label: "Year" },
                ]}
              />
              {period === "month" && (
                <SelectField
                  label="Month"
                  value={month}
                  onChange={(m) => set({ month: m })}
                  options={lastMonths(model.today, 24)
                    .reverse()
                    .map((m) => ({ value: m, label: monthLabel(m) }))}
                />
              )}
              {period === "year" && (
                <SelectField
                  label="Year"
                  value={year}
                  onChange={(y) => set({ year: y })}
                  options={toOptions(years)}
                />
              )}
              {period === "range" && (
                <>
                  <TextField
                    label={`${report.dateLabel} from`}
                    type="date"
                    value={from}
                    onChange={(v) => set({ from: v })}
                  />
                  <TextField label="To" type="date" value={to} onChange={(v) => set({ to: v })} />
                </>
              )}
              {report.option && (
                <SelectField
                  label={report.option.label}
                  value={s.option ?? ""}
                  onChange={(o) => set({ option: o })}
                  options={[
                    { value: "", label: "All" },
                    ...toOptions(report.option.values(db, model)),
                  ]}
                />
              )}
            </div>
          </Card>
          <StatRow>
            {result.stats.map(([k, v]) => (
              <Stat key={k} label={k} value={v} />
            ))}
          </StatRow>
          {result.chart && result.chart.labels.length > 0 && (
            <Card className="mb-4">
              <BarChart
                title={report.title}
                labels={result.chart.labels}
                series={result.chart.series.map((x, i) => ({
                  ...x,
                  color: colors[i] ?? COLORS.brand,
                }))}
                {...(result.chart.money
                  ? {}
                  : { format: num, axis: (n: number) => (Number.isInteger(n) ? num(n) : "") })}
              />
            </Card>
          )}
          <Card flush>
            <DataTable
              key={JSON.stringify(s)}
              label={report.title}
              rows={result.rows}
              rowKey={(r) => String(result.rows.indexOf(r))}
              pageSize={15}
              emptyTitle="No records in this period"
              emptyText="Choose a wider date range."
              columns={result.columns.map((c, i) => ({
                key: c.label,
                header: c.label,
                cell: (r: Cell[]) => (
                  <span
                    className={cn(
                      c.kind === "date" && "whitespace-nowrap",
                      i === 0 && "font-medium",
                    )}
                  >
                    {show(c, r[i] ?? "")}
                  </span>
                ),
                sort: (r: Cell[]) => r[i] ?? "",
                ...(right(c) ? { align: "right" as const } : {}),
                ...(i === 0
                  ? { mobile: "title" as const }
                  : i === result.columns.length - 1
                    ? { mobile: "side" as const }
                    : {}),
              }))}
            />
            {result.footer && result.rows.length > 0 && (
              <dl className="flex flex-wrap justify-end gap-x-8 gap-y-1 border-t bg-muted/60 px-5 py-3 text-sm">
                {result.columns.map((c, i) =>
                  typeof result.footer?.[i] === "number" ? (
                    <div key={c.label} className="flex gap-2">
                      <dt className="text-muted-foreground">{c.label}</dt>
                      <dd className="font-semibold tabular-nums">
                        {show(c, result.footer[i] ?? "")}
                      </dd>
                    </div>
                  ) : null,
                )}
              </dl>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
