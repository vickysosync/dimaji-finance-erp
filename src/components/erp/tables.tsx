import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { exportCsv, downloadBlob } from "@/lib/erp/files";
import { fmtDate, inr, relativeDue } from "@/lib/erp/format";
import { deleteDocument, setTxnStatus, toast } from "@/lib/erp/store";
import type { DocumentRec, Emi, TxnStatus, TxnView } from "@/lib/erp/types";
import { ClientLink, LoanLink, useErp } from "./context";
import { DataTable, type Column } from "./data-table";
import { Icon } from "./icons";
import { printSheet, ReceiptDialog, useReceipt } from "./print";
import {
  Badge,
  Button,
  buttonClass,
  ConfirmDialog,
  Details,
  Empty,
  IconButton,
  Modal,
  Notice,
} from "./ui";

/* ---------- EMI ---------- */

export function EmiTable({ rows, compact }: { rows: Emi[]; compact?: boolean }) {
  const { model, can } = useErp();
  const [history, setHistory] = useState<Emi>();
  const client = (e: Emi) => model.clientById.get(e.clientId)?.name ?? "";
  const columns: Column<Emi>[] = [
    {
      key: "id",
      header: "EMI ID",
      cell: (e) => <span className="tabular-nums">{e.id}</span>,
      sort: (e) => e.id,
      ...(compact ? { mobile: "title" as const } : {}),
    },
    ...(compact
      ? []
      : ([
          {
            key: "client",
            header: "Client name",
            mobile: "title",
            cell: (e) => <ClientLink id={e.clientId} />,
            sort: client,
          },
          { key: "loan", header: "Loan ID", cell: (e) => <LoanLink id={e.loanId} /> },
        ] satisfies Column<Emi>[])),
    {
      key: "amount",
      header: "EMI amount",
      align: "right",
      cell: (e) => inr(e.amount),
      sort: (e) => e.amount,
    },
    {
      key: "due",
      header: "Due date",
      sort: (e) => e.dueDate,
      cell: (e) => (
        <span className="whitespace-nowrap">
          {fmtDate(e.dueDate)}
          {e.remaining > 0 && (
            <span className="block text-xs text-muted-foreground">
              {relativeDue(e.dueDate, model.today)}
            </span>
          )}
        </span>
      ),
    },
    {
      key: "paid",
      header: "Paid amount",
      align: "right",
      cell: (e) => inr(e.paid),
      sort: (e) => e.paid,
    },
    {
      key: "remaining",
      header: "Remaining",
      align: "right",
      cell: (e) => inr(e.remaining),
      sort: (e) => e.remaining,
    },
    {
      key: "status",
      header: "Status",
      mobile: "side",
      cell: (e) => <Badge>{e.status}</Badge>,
      sort: (e) => e.status,
    },
  ];
  const payments = history ? model.txns.filter((t) => t.emiId === history.id) : [];
  return (
    <>
      <DataTable
        label="EMIs"
        rows={rows}
        rowKey={(e) => e.id}
        columns={columns}
        pageSize={compact ? 12 : 10}
        emptyTitle="No EMIs found"
        actions={(e) => (
          <>
            {e.remaining > 0 && can("payments.create") && model.emiById.has(e.id) && (
              <Link to="/payments" search={{ emi: e.id }} className={buttonClass("outline", "sm")}>
                Collect
              </Link>
            )}
            <IconButton
              icon="clock"
              label={`Payment history of ${e.id}`}
              onClick={() => setHistory(e)}
            />
          </>
        )}
      />
      {history && (
        <Modal
          title="EMI payment history"
          description={`${history.id}, ${client(history)}`}
          onClose={() => setHistory(undefined)}
        >
          <Details
            items={[
              ["Due date", fmtDate(history.dueDate)],
              ["EMI amount", inr(history.amount)],
              ["Principal part", inr(history.principal)],
              ["Interest part", inr(history.interest)],
              ["Paid", inr(history.paid)],
              ["Remaining", inr(history.remaining)],
            ]}
          />
          <h3 className="mt-6 mb-2 text-sm font-semibold">Payments</h3>
          {payments.length === 0 ? (
            <Empty title="No payment recorded yet" />
          ) : (
            <ul className="divide-y rounded-lg border">
              {payments.map((t) => (
                <li
                  key={t.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
                >
                  <span>
                    <span className="font-medium">{inr(t.amount)}</span>
                    <span className="block text-xs text-muted-foreground">
                      {t.id} · {t.method} · {fmtDate(t.date)}
                    </span>
                  </span>
                  <Badge>{t.status}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Modal>
      )}
    </>
  );
}

/* ---------- Transactions ---------- */

export function TxnTable({ rows, compact }: { rows: TxnView[]; compact?: boolean }) {
  const { can, db } = useErp();
  const receipt = useReceipt();
  const [open, setOpen] = useState<string>();
  const [shown, setShown] = useState<string>();
  const [change, setChange] = useState<{ txn: TxnView; status: TxnStatus }>();
  const outgoing = (t: TxnView) => t.type === "Expense" || t.type === "Loan Disbursement";
  const detail = rows.find((t) => t.id === shown);
  // Reversing a disbursement would leave a loan without its payout, so only receipts change.
  const editable = (t: TxnView) => can("transactions.edit") && t.type === "EMI Collection";

  const columns: Column<TxnView>[] = [
    {
      key: "id",
      header: "Transaction ID",
      cell: (t) => <span className="tabular-nums">{t.id}</span>,
      sort: (t) => t.id,
      ...(compact ? { mobile: "title" as const } : {}),
    },
    ...(compact
      ? []
      : ([
          {
            key: "party",
            header: "Client name",
            mobile: "title",
            sort: (t) => t.party,
            cell: (t) =>
              t.clientId ? (
                <ClientLink id={t.clientId} name={t.party} />
              ) : (
                <span className="font-medium">{t.party || "—"}</span>
              ),
          },
        ] satisfies Column<TxnView>[])),
    {
      key: "type",
      header: "Type",
      cell: (t) => <span className="whitespace-nowrap">{t.type}</span>,
      sort: (t) => t.type,
    },
    { key: "loan", header: "Loan ID", cell: (t) => <LoanLink id={t.loanId} /> },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      sort: (t) => t.amount,
      cell: (t) => (
        <span className={outgoing(t) ? "" : "text-success-ink"}>
          {outgoing(t) ? "−" : "+"}
          {inr(t.amount)}
        </span>
      ),
    },
    {
      key: "method",
      header: "Method",
      cell: (t) => <span className="whitespace-nowrap">{t.method}</span>,
      sort: (t) => t.method,
    },
    {
      key: "date",
      header: "Date",
      cell: (t) => <span className="whitespace-nowrap">{fmtDate(t.date)}</span>,
      sort: (t) => t.date,
    },
    ...(compact
      ? []
      : ([
          { key: "ref", header: "Reference", cell: (t) => t.reference || "—" },
        ] satisfies Column<TxnView>[])),
    {
      key: "status",
      header: "Status",
      mobile: "side",
      cell: (t) => <Badge>{t.status}</Badge>,
      sort: (t) => t.status,
    },
  ];

  return (
    <>
      <DataTable
        label="Transactions"
        rows={rows}
        rowKey={(t) => t.id}
        columns={columns}
        emptyTitle="No transactions found"
        actions={(t) => (
          <>
            <IconButton icon="eye" label={`View ${t.id}`} onClick={() => setShown(t.id)} />
            <IconButton icon="print" label={`Receipt for ${t.id}`} onClick={() => setOpen(t.id)} />
          </>
        )}
      />
      {open && <ReceiptDialog txnId={open} onClose={() => setOpen(undefined)} />}
      {detail && (
        <Modal
          title="Transaction details"
          description={detail.id}
          onClose={() => setShown(undefined)}
          footer={
            <>
              {editable(detail) && detail.status === "Pending" && (
                <>
                  <Button
                    variant="outline"
                    onClick={() => setChange({ txn: detail, status: "Failed" })}
                  >
                    Mark failed
                  </Button>
                  <Button onClick={() => setChange({ txn: detail, status: "Success" })}>
                    Confirm payment
                  </Button>
                </>
              )}
              {editable(detail) && detail.status === "Success" && (
                <Button
                  variant="outline"
                  onClick={() => setChange({ txn: detail, status: "Reversed" })}
                >
                  Reverse payment
                </Button>
              )}
              <Button
                variant="outline"
                icon="print"
                onClick={() => printSheet(`Receipt ${detail.id}`, receipt(detail))}
              >
                Print receipt
              </Button>
            </>
          }
        >
          <Details
            items={[
              ["Status", <Badge key="s">{detail.status}</Badge>],
              ["Amount", inr(detail.amount)],
              ["Type", detail.type],
              ["Category", detail.category],
              ["Name", detail.party],
              ["Date", fmtDate(detail.date)],
              ["Loan ID", detail.loanId],
              ["EMI ID", detail.emiId],
              ["Payment method", detail.method],
              ["Reference number", detail.reference],
              ["Recorded by", db.employees.find((e) => e.id === detail.createdBy)?.name],
              ["Notes", detail.notes],
            ]}
          />
        </Modal>
      )}
      {change && (
        <ConfirmDialog
          title={
            change.status === "Success"
              ? "Confirm this payment?"
              : change.status === "Reversed"
                ? "Reverse this payment?"
                : "Mark this payment failed?"
          }
          text={
            change.status === "Success"
              ? `${inr(change.txn.amount)} will be added to EMI ${change.txn.emiId}.`
              : change.status === "Reversed"
                ? `${inr(change.txn.amount)} will be taken off EMI ${change.txn.emiId} and the loan balance will go up again.`
                : "The EMI stays unpaid."
          }
          confirmLabel={
            change.status === "Success"
              ? "Confirm payment"
              : change.status === "Reversed"
                ? "Reverse payment"
                : "Mark failed"
          }
          onClose={() => setChange(undefined)}
          onConfirm={() => {
            if (setTxnStatus(change.txn.id, change.status))
              toast(`${change.txn.id} is now ${change.status.toLowerCase()}.`);
            setChange(undefined);
          }}
        />
      )}
    </>
  );
}

export function exportTxns(rows: TxnView[], today: string) {
  exportCsv(`transactions-${today}`, [
    [
      "Transaction ID",
      "Name",
      "Type",
      "Category",
      "Loan ID",
      "EMI ID",
      "Amount",
      "Method",
      "Date",
      "Reference",
      "Status",
      "Notes",
    ],
    ...rows.map((t) => [
      t.id,
      t.party,
      t.type,
      t.category,
      t.loanId,
      t.emiId,
      t.amount,
      t.method,
      t.date,
      t.reference,
      t.status,
      t.notes,
    ]),
  ]);
}

/* ---------- Documents ---------- */

/** Pictures download as they are; other demo files become a short note with their details. */
function downloadDocument(d: DocumentRec, client: string) {
  if (d.data) {
    const a = document.createElement("a");
    a.href = d.data;
    a.download = d.fileName.replace(/\.[^.]+$/, ".jpg");
    a.click();
    return;
  }
  const text = [
    "DEMO FILE: simulated document, original content is not stored",
    "",
    `Title: ${d.title}`,
    `Category: ${d.category}`,
    `File name: ${d.fileName} (${d.sizeKb} KB)`,
    `Client: ${client || "-"}`,
    `Loan: ${d.loanId || "-"}`,
    `Uploaded: ${fmtDate(d.uploadedAt)}`,
  ].join("\r\n");
  downloadBlob(`${d.id}-demo.txt`, new Blob([text], { type: "text/plain" }));
}

export function DocumentTable({ rows, compact }: { rows: DocumentRec[]; compact?: boolean }) {
  const { model, can, db } = useErp();
  const [view, setView] = useState<DocumentRec>();
  const [remove, setRemove] = useState<DocumentRec>();
  const name = (d: DocumentRec) => model.clientById.get(d.clientId)?.name ?? "";
  return (
    <>
      <DataTable
        label="Documents"
        rows={rows}
        rowKey={(d) => d.id}
        emptyTitle="No documents found"
        emptyText={
          compact ? "Upload one from the Documents page." : "Try another search or category."
        }
        columns={[
          {
            key: "title",
            header: "Document",
            mobile: "title",
            sort: (d) => d.title,
            cell: (d) => (
              <span className="flex items-center gap-3">
                <Icon name="documents" className="size-5 text-brand" />
                <span className="min-w-0">
                  <span className="block font-medium">{d.title}</span>
                  <span className="block text-xs font-normal break-all text-muted-foreground">
                    {d.fileName} · {d.sizeKb} KB
                  </span>
                </span>
              </span>
            ),
          },
          { key: "category", header: "Category", cell: (d) => d.category, sort: (d) => d.category },
          ...(compact
            ? []
            : [
                {
                  key: "client",
                  header: "Client",
                  cell: (d: DocumentRec) => (d.clientId ? <ClientLink id={d.clientId} /> : "—"),
                  sort: name,
                },
              ]),
          { key: "loan", header: "Loan", cell: (d) => <LoanLink id={d.loanId} /> },
          {
            key: "date",
            header: "Uploaded",
            cell: (d) => fmtDate(d.uploadedAt),
            sort: (d) => d.uploadedAt,
          },
        ]}
        actions={(d) => (
          <>
            <IconButton icon="eye" label={`View ${d.title}`} onClick={() => setView(d)} />
            <IconButton
              icon="download"
              label={`Download ${d.title}`}
              onClick={() => downloadDocument(d, name(d))}
            />
            {can("documents.delete") && (
              <IconButton
                icon="trash"
                tone="danger"
                label={`Delete ${d.title}`}
                onClick={() => setRemove(d)}
              />
            )}
          </>
        )}
      />
      {view && (
        <Modal
          title={view.title}
          description={view.id}
          onClose={() => setView(undefined)}
          footer={
            <Button icon="download" onClick={() => downloadDocument(view, name(view))}>
              Download demo file
            </Button>
          }
        >
          {view.data ? (
            <img
              src={view.data}
              alt={view.title}
              className="mx-auto mb-5 max-h-96 rounded-lg border bg-muted object-contain"
            />
          ) : (
            <div className="mb-5 flex flex-col items-center gap-2 rounded-xl border bg-muted py-10 text-center">
              <Icon name="documents" className="size-10 text-brand" />
              <p className="text-sm font-medium break-all">{view.fileName}</p>
              <p className="text-xs text-muted-foreground">
                Simulated upload, no preview available
              </p>
            </div>
          )}
          <Details
            items={[
              ["Category", view.category],
              ["Size", `${view.sizeKb} KB`],
              ["Client", name(view)],
              ["Loan", view.loanId],
              ["Uploaded on", fmtDate(view.uploadedAt)],
              ["Uploaded by", db.employees.find((e) => e.id === view.uploadedBy)?.name],
            ]}
          />
          <div className="mt-5">
            <Notice>Document uploads are simulated in this demo and stay in this browser.</Notice>
          </div>
        </Modal>
      )}
      {remove && (
        <ConfirmDialog
          title={`Delete ${remove.title}?`}
          text="The document record is removed from this browser and cannot be brought back."
          confirmLabel="Delete document"
          onClose={() => setRemove(undefined)}
          onConfirm={() => {
            if (deleteDocument(remove.id)) toast("Document deleted.");
            setRemove(undefined);
          }}
        />
      )}
    </>
  );
}
