import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ClientLink, LoanLink, useErp } from "@/components/erp/context";
import { DataTable, FilterBar, FilterSelect, SearchBox } from "@/components/erp/data-table";
import { LoanForm } from "@/components/erp/forms";
import { Icon } from "@/components/erp/icons";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  IconButton,
  PageHeader,
  Stat,
  StatRow,
  Tabs,
  toOptions,
} from "@/components/erp/ui";
import { total } from "@/lib/erp/calc";
import { exportCsv } from "@/lib/erp/files";
import { fmtDate, inr, num } from "@/lib/erp/format";
import { deleteLoan, toast } from "@/lib/erp/store";
import type { LoanStatus, LoanView } from "@/lib/erp/types";
import { mergeSearch, pickSearch } from "@/lib/utils";

export const Route = createFileRoute("/_erp/loans/")({
  validateSearch: pickSearch("q", "status", "type", "new"),
  head: () => ({ meta: [{ title: "Loan Management | Dimaji ERP" }] }),
  component: Loans,
});

const STATUSES: LoanStatus[] = [
  "Pending",
  "Under Review",
  "Approved",
  "Active",
  "Completed",
  "Rejected",
];

function Loans() {
  const { model, can } = useErp();
  const s = Route.useSearch();
  const navigate = Route.useNavigate();
  const go = useNavigate();
  const set = (patch: typeof s) =>
    void navigate({
      to: ".",
      search: (p) => mergeSearch(p, patch),
      replace: true,
      resetScroll: false,
    });
  const [edit, setEdit] = useState<LoanView>();
  const [remove, setRemove] = useState<LoanView>();
  const q = (s.q ?? "").toLowerCase();
  const rows = model.loans
    .filter(
      (l) =>
        (!s.status || l.status === s.status) &&
        (!s.type || l.type === s.type) &&
        [l.id, l.clientName, l.clientId, l.purpose].join(" ").toLowerCase().includes(q),
    )
    .sort((a, b) => b.id.localeCompare(a.id, undefined, { numeric: true }));
  const count = (x: LoanStatus) => model.loans.filter((l) => l.status === x).length;

  return (
    <>
      <PageHeader
        title="Loan Management"
        description="Applications, approvals, disbursals and repayments."
        actions={
          <>
            <Button
              variant="outline"
              icon="download"
              onClick={() =>
                exportCsv(`loans-${model.today}`, [
                  [
                    "Loan ID",
                    "Client",
                    "Client ID",
                    "Type",
                    "Amount",
                    "Rate %",
                    "Tenure (months)",
                    "Frequency",
                    "Fee",
                    "Applied",
                    "Approved",
                    "Disbursed",
                    "EMI",
                    "Paid",
                    "Outstanding",
                    "Status",
                  ],
                  ...rows.map((l) => [
                    l.id,
                    l.clientName,
                    l.clientId,
                    l.type,
                    l.amount,
                    l.rate,
                    l.tenure,
                    l.frequency,
                    l.fee,
                    l.applicationDate,
                    l.approvalDate,
                    l.disbursementDate,
                    l.emiAmount,
                    l.paid,
                    l.outstanding,
                    l.status,
                  ]),
                ])
              }
            >
              Export CSV
            </Button>
            {can("loans.create") && (
              <Button icon="plus" onClick={() => set({ new: "1" })}>
                New application
              </Button>
            )}
          </>
        }
      />
      <StatRow>
        <Stat label="Awaiting decision" value={num(count("Pending") + count("Under Review"))} />
        <Stat label="Ready to disburse" value={num(count("Approved"))} />
        <Stat label="Active loans" value={num(count("Active"))} />
        <Stat label="Outstanding" value={inr(total(model.loans, (l) => l.outstanding))} />
      </StatRow>
      <Card flush>
        <div className="px-4 pt-1 md:px-5">
          <Tabs
            label="Loan status"
            value={s.status ?? ""}
            onChange={(v) => set({ status: v })}
            tabs={[
              { key: "", label: "All", count: model.loans.length },
              ...STATUSES.map((x) => ({ key: x as string, label: x, count: count(x) })),
            ]}
          />
        </div>
        <FilterBar onClear={s.q || s.type ? () => set({ q: "", type: "" }) : undefined}>
          <SearchBox
            value={s.q ?? ""}
            onChange={(v) => set({ q: v })}
            placeholder="Search loan ID or client"
          />
          <FilterSelect
            label="Loan type"
            all="All loan types"
            value={s.type ?? ""}
            onChange={(v) => set({ type: v })}
            options={toOptions([...new Set(model.loans.map((l) => l.type))].sort())}
          />
        </FilterBar>
        <DataTable
          key={JSON.stringify(s)}
          label="Loans"
          rows={rows}
          rowKey={(l) => l.id}
          emptyTitle="No loans found"
          columns={[
            {
              key: "id",
              header: "Loan ID",
              cell: (l) => <LoanLink id={l.id} />,
              sort: (l) => l.id,
            },
            {
              key: "client",
              header: "Client",
              mobile: "title",
              cell: (l) => <ClientLink id={l.clientId} />,
              sort: (l) => l.clientName,
            },
            { key: "type", header: "Type", cell: (l) => l.type, sort: (l) => l.type },
            {
              key: "amount",
              header: "Amount",
              align: "right",
              cell: (l) => inr(l.amount),
              sort: (l) => l.amount,
            },
            {
              key: "emi",
              header: "EMI",
              align: "right",
              cell: (l) => inr(l.emiAmount),
              sort: (l) => l.emiAmount,
            },
            {
              key: "applied",
              header: "Applied",
              cell: (l) => <span className="whitespace-nowrap">{fmtDate(l.applicationDate)}</span>,
              sort: (l) => l.applicationDate,
            },
            {
              key: "out",
              header: "Outstanding",
              align: "right",
              cell: (l) => inr(l.outstanding),
              sort: (l) => l.outstanding,
            },
            {
              key: "status",
              header: "Status",
              mobile: "side",
              cell: (l) => <Badge>{l.status}</Badge>,
              sort: (l) => l.status,
            },
          ]}
          actions={(l) => (
            <>
              <Link
                to="/loans/$loanId"
                params={{ loanId: l.id }}
                aria-label={`View ${l.id}`}
                title="View"
                className="inline-flex size-10 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-brand md:size-8"
              >
                <Icon name="eye" className="size-[1.125rem]" />
              </Link>
              {can("loans.edit") && (
                <IconButton icon="edit" label={`Edit ${l.id}`} onClick={() => setEdit(l)} />
              )}
              {can("loans.delete") && (
                <IconButton
                  icon="trash"
                  tone="danger"
                  label={`Delete ${l.id}`}
                  onClick={() => setRemove(l)}
                />
              )}
            </>
          )}
        />
      </Card>
      {s.new && can("loans.create") && (
        <LoanForm
          onClose={() => set({ new: "" })}
          onSaved={(id) => void go({ to: "/loans/$loanId", params: { loanId: id } })}
        />
      )}
      {edit && <LoanForm loan={edit} onClose={() => setEdit(undefined)} />}
      {remove && (
        <ConfirmDialog
          title={`Delete ${remove.id}?`}
          text={`This also deletes ${model.txns.filter((t) => t.loanId === remove.id).length} transactions of ${remove.clientName} and changes all totals. It cannot be undone.`}
          confirmLabel="Delete loan"
          onClose={() => setRemove(undefined)}
          onConfirm={() => {
            if (deleteLoan(remove.id)) toast(`${remove.id} deleted.`);
            setRemove(undefined);
          }}
        />
      )}
    </>
  );
}
