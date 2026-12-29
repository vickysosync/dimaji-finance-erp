import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { fmtDate, inr, rupeesInWords } from "@/lib/erp/format";
import type { Settings } from "@/lib/erp/types";
import type { Emi, LoanView, TxnView } from "@/lib/erp/types";
import type { Client } from "@/lib/erp/types";
import { BrandMark } from "./icons";
import { Button, Modal } from "./ui";
import { useErp } from "./context";

/* ---------- Print host: renders one document outside the app, then opens the print dialog ---------- */

let sheet: { node: ReactNode; title: string } | null = null;
const listeners = new Set<() => void>();
function setSheet(next: typeof sheet) {
  sheet = next;
  listeners.forEach((l) => l());
}

/** Prints `node` on its own. `title` becomes the suggested PDF file name. */
export const printSheet = (title: string, node: ReactNode) => setSheet({ title, node });

export function PrintHost() {
  const current = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => sheet,
    () => null,
  );
  useEffect(() => {
    if (!current) return;
    const title = document.title;
    const done = () => {
      document.title = title;
      setSheet(null);
    };
    document.title = current.title;
    window.addEventListener("afterprint", done, { once: true });
    const t = setTimeout(() => window.print(), 50);
    return () => {
      clearTimeout(t);
      window.removeEventListener("afterprint", done);
      document.title = title;
    };
  }, [current]);
  if (!current) return null;
  return createPortal(<div className="print-sheet">{current.node}</div>, document.body);
}

export function Letterhead({ settings, children }: { settings: Settings; children?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b-2 border-primary pb-4">
      <div className="flex min-w-0 items-center gap-3">
        {settings.logo ? (
          <img src={settings.logo} alt="" className="size-11 rounded-lg object-contain" />
        ) : (
          <BrandMark className="size-11" />
        )}
        <div className="min-w-0">
          <p className="font-semibold text-primary">{settings.name}</p>
          <p className="text-xs text-muted-foreground">{settings.address}</p>
          <p className="text-xs text-muted-foreground">
            {settings.phone} · {settings.email}
          </p>
        </div>
      </div>
      {children}
    </div>
  );
}

/* ---------- Receipt ---------- */

interface ReceiptData {
  txn: TxnView;
  settings: Settings;
  client: Client | undefined;
  loan: LoanView | undefined;
  emi: Emi | undefined;
  receivedBy: string;
}

export function Receipt({ txn, settings, client, loan, emi, receivedBy }: ReceiptData) {
  const outgoing = txn.type === "Loan Disbursement" || txn.type === "Expense";
  const rows: [string, string][] = [
    ["Receipt date", fmtDate(txn.date)],
    [outgoing ? "Paid to" : "Received from", txn.party || "—"],
    ...(client
      ? ([
          ["Client ID", client.id],
          ["Mobile", client.mobile],
          ["Address", `${client.address}, ${client.city} ${client.pin}`],
        ] as [string, string][])
      : []),
    ["Towards", txn.emiId ? `EMI ${txn.emiId}` : txn.category],
    ...(txn.loanId ? ([["Loan ID", txn.loanId]] as [string, string][]) : []),
    ["Payment method", txn.method],
    ["Reference number", txn.reference || "—"],
    ...(emi ? ([["Balance on this EMI", inr(emi.remaining)]] as [string, string][]) : []),
    ...(loan
      ? ([["Loan balance after dues paid", inr(loan.outstanding)]] as [string, string][])
      : []),
    ...(txn.notes ? ([["Notes", txn.notes]] as [string, string][]) : []),
  ];
  return (
    <article className="mx-auto max-w-xl bg-card text-sm">
      <Letterhead settings={settings}>
        <div className="shrink-0 text-right">
          <p className="text-sm font-semibold">
            {outgoing ? "Payment voucher" : "Payment receipt"}
          </p>
          <p className="text-xs text-muted-foreground tabular-nums">{txn.id}</p>
        </div>
      </Letterhead>
      <div className="my-5 rounded-lg bg-muted px-4 py-3.5">
        <p className="text-xs text-muted-foreground">Amount {outgoing ? "paid" : "received"}</p>
        <p className="text-2xl font-semibold tracking-tight text-primary tabular-nums">
          {inr(txn.amount)}
        </p>
        <p className="text-xs text-muted-foreground">{rupeesInWords(txn.amount)}</p>
      </div>
      <dl className="divide-y">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-6 py-2">
            <dt className="shrink-0 text-muted-foreground">{k}</dt>
            <dd className="min-w-0 text-right font-medium break-words">{v}</dd>
          </div>
        ))}
      </dl>
      {txn.status !== "Success" && (
        <p className="mt-3 font-semibold text-danger-ink">
          Status: {txn.status}. This is not proof of payment.
        </p>
      )}
      <div className="mt-14 flex items-end justify-between gap-6 text-xs">
        <div>
          <p className="text-muted-foreground">Prepared by</p>
          <p className="font-medium">{receivedBy || "—"}</p>
        </div>
        <div className="w-48 border-t border-foreground pt-1.5 text-center">
          <p className="font-medium">Authorised signature</p>
          <p className="text-muted-foreground">For {settings.name}</p>
        </div>
      </div>
      <p className="mt-6 text-center text-xs text-muted-foreground">
        Demo receipt with sample data. Not valid for any real payment.
      </p>
    </article>
  );
}

export function useReceipt() {
  const { db, model } = useErp();
  return (txn: TxnView) => (
    <Receipt
      txn={txn}
      settings={db.settings}
      client={model.clientById.get(txn.clientId)}
      loan={model.loanById.get(txn.loanId)}
      emi={model.emiById.get(txn.emiId)}
      receivedBy={db.employees.find((e) => e.id === txn.createdBy)?.name ?? ""}
    />
  );
}

export function ReceiptDialog({ txnId, onClose }: { txnId: string; onClose: () => void }) {
  const { model } = useErp();
  const receipt = useReceipt();
  const txn = model.txns.find((t) => t.id === txnId);
  if (!txn) return null;
  return (
    <Modal
      title="Receipt"
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button icon="print" onClick={() => printSheet(`Receipt ${txn.id}`, receipt(txn))}>
            Print receipt
          </Button>
        </>
      }
    >
      {receipt(txn)}
    </Modal>
  );
}
