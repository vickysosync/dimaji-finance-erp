import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Progress } from "@/components/erp/charts";
import { ClientLink, useErp } from "@/components/erp/context";
import { DisburseForm, DocumentForm, LoanForm } from "@/components/erp/forms";
import { Icon } from "@/components/erp/icons";
import { DocumentTable, EmiTable, TxnTable } from "@/components/erp/tables";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Details,
  Empty,
  FormModal,
  Notice,
  PageHeader,
  Stat,
  StatRow,
  Tabs,
  TextField,
} from "@/components/erp/ui";
import { fmtDate, inr, monthKey } from "@/lib/erp/format";
import { decideLoan, deleteLoan, toast } from "@/lib/erp/store";
import type { LoanView } from "@/lib/erp/types";
import { cn, mergeSearch, pickSearch } from "@/lib/utils";

export const Route = createFileRoute("/_erp/loans/$loanId")({
  validateSearch: pickSearch("tab"),
  head: () => ({ meta: [{ title: "Loan profile | Dimaji ERP" }] }),
  component: LoanProfile,
});

function StatusTrack({ loan }: { loan: LoanView }) {
  const steps: [string, string][] = [
    ["Applied", loan.applicationDate],
    ["Approved", loan.approvalDate],
    ["Disbursed", loan.disbursementDate],
    ["Completed", loan.status === "Completed" ? (loan.emis.at(-1)?.dueDate ?? "") : ""],
  ];
  return (
    <ol className="grid grid-cols-2 gap-4 sm:grid-cols-4">
      {steps.map(([label, date]) => (
        <li
          key={label}
          className={cn("border-t-2 pt-2.5", date ? "border-accent" : "border-border")}
        >
          <p
            className={cn(
              "flex items-center gap-1.5 text-sm font-medium",
              !date && "text-muted-foreground",
            )}
          >
            {date && <Icon name="check" className="size-4 text-accent-ink" />}
            {label}
          </p>
          <p className="text-xs text-muted-foreground">
            {label === "Completed"
              ? date
                ? "All EMIs paid"
                : "Open"
              : date
                ? fmtDate(date)
                : "Waiting"}
          </p>
        </li>
      ))}
    </ol>
  );
}

function LoanProfile() {
  const { loanId } = Route.useParams();
  const { model, db, can } = useErp();
  const s = Route.useSearch();
  const navigate = Route.useNavigate();
  const go = useNavigate();
  const [dialog, setDialog] = useState<
    "edit" | "reject" | "disburse" | "delete" | "document" | null
  >(null);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState("");
  const loan = model.loanById.get(loanId);
  const close = () => setDialog(null);

  if (!loan)
    return (
      <Card>
        <Empty
          title="Loan not found"
          text="The loan was deleted, or its client is not assigned to you."
          action={
            <Link to="/loans" className="font-medium text-brand underline">
              Back to loans
            </Link>
          }
        />
      </Card>
    );

  const disbursed = loan.status === "Active" || loan.status === "Completed";
  const open = loan.status === "Pending" || loan.status === "Under Review";
  const txns = model.txns.filter((t) => t.loanId === loanId);
  const documents = db.documents.filter((d) => d.loanId === loanId);
  const tab = s.tab ?? "schedule";
  const nextEmi = loan.emis.find((e) => e.remaining > 0);
  const decide = (status: Parameters<typeof decideLoan>[1], message: string) => {
    if (decideLoan(loanId, status)) toast(message);
  };

  return (
    <>
      <PageHeader
        back={
          <Link
            to="/loans"
            className="mb-2 inline-block text-[0.8125rem] font-medium text-brand hover:underline"
          >
            ← All loans
          </Link>
        }
        title={`${loan.id}, ${inr(loan.amount)}`}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {loan.type} for <ClientLink id={loan.clientId} /> <Badge>{loan.status}</Badge>
          </span>
        }
        actions={
          <>
            {loan.status === "Pending" && can("loans.edit") && (
              <Button
                variant="outline"
                onClick={() => decide("Under Review", "Loan is under review.")}
              >
                Start review
              </Button>
            )}
            {open && can("loans.approve") && (
              <>
                <Button
                  variant="outline"
                  onClick={() => {
                    setReason("");
                    setReasonError("");
                    setDialog("reject");
                  }}
                >
                  Reject
                </Button>
                <Button icon="check" onClick={() => decide("Approved", `${loan.id} approved.`)}>
                  Approve loan
                </Button>
              </>
            )}
            {loan.status === "Approved" && can("loans.disburse") && (
              <Button onClick={() => setDialog("disburse")}>Disburse loan</Button>
            )}
            {loan.status === "Rejected" && can("loans.edit") && (
              <Button variant="outline" onClick={() => decide("Pending", "Application reopened.")}>
                Reopen application
              </Button>
            )}
            {loan.status === "Active" && can("payments.create") && nextEmi && (
              <Link
                to="/payments"
                search={{ emi: nextEmi.id }}
                className="inline-flex min-h-11 items-center gap-2 rounded-md bg-accent-ink px-4 text-sm font-medium text-primary-foreground hover:bg-primary md:min-h-10"
              >
                <Icon name="payments" className="size-4" /> Collect payment
              </Link>
            )}
            {can("loans.edit") && (
              <Button variant="outline" icon="edit" onClick={() => setDialog("edit")}>
                Edit
              </Button>
            )}
            {can("loans.delete") && (
              <Button variant="outline" icon="trash" onClick={() => setDialog("delete")}>
                Delete
              </Button>
            )}
          </>
        }
      />
      {loan.status === "Rejected" && loan.remarks && (
        <div className="mb-4">
          <Notice tone="danger">Rejected: {loan.remarks}</Notice>
        </div>
      )}
      <StatRow>
        <Stat
          label="EMI"
          value={inr(loan.emiAmount)}
          hint={`${loan.emis.length} ${loan.frequency.toLowerCase()} EMIs`}
        />
        <Stat
          label="Interest"
          value={inr(loan.totalInterest)}
          hint={`${loan.rate}% a year, reducing balance`}
        />
        <Stat label="Paid" value={inr(loan.paid)} hint={`of ${inr(loan.totalPayable)}`} />
        <Stat
          label="Remaining"
          value={inr(disbursed ? loan.outstanding : 0)}
          hint={
            loan.overdue
              ? `${inr(loan.overdue)} overdue`
              : disbursed
                ? "Nothing overdue"
                : "Not disbursed yet"
          }
          {...(loan.overdue ? { tone: "danger" as const } : {})}
        />
      </StatRow>
      <Card className="mb-4">
        <StatusTrack loan={loan} />
        {disbursed && (
          <Progress className="mt-5" value={loan.paid} max={loan.totalPayable} label="Repaid" />
        )}
      </Card>
      <Tabs
        label="Loan profile"
        value={tab}
        onChange={(t) =>
          void navigate({
            to: ".",
            search: (p) => mergeSearch(p, { tab: t === "schedule" ? "" : t }),
            replace: true,
            resetScroll: false,
          })
        }
        tabs={[
          { key: "schedule", label: "EMI schedule", count: loan.emis.length },
          { key: "history", label: "Transaction history", count: txns.length },
          { key: "details", label: "Loan details" },
          { key: "documents", label: "Documents", count: documents.length },
        ]}
      />
      <div className="mt-4">
        {tab === "schedule" && (
          <Card flush>
            {!disbursed && (
              <div className="p-4 md:px-5">
                <Notice>Expected schedule. Due dates are fixed when the loan is disbursed.</Notice>
              </div>
            )}
            <EmiTable rows={loan.emis} compact />
          </Card>
        )}
        {tab === "history" && (
          <Card flush>
            <TxnTable rows={txns} compact />
          </Card>
        )}
        {tab === "details" && (
          <Card>
            <Details
              items={[
                ["Client ID", loan.clientId],
                ["Loan type", loan.type],
                ["Loan amount", inr(loan.amount)],
                ["Interest rate", `${loan.rate}% a year`],
                ["Tenure", `${loan.tenure} months`],
                ["EMI frequency", loan.frequency],
                ["Processing fee", inr(loan.fee)],
                ["Application date", fmtDate(loan.applicationDate)],
                ["Approval date", fmtDate(loan.approvalDate)],
                ["Disbursement date", fmtDate(loan.disbursementDate)],
                ["First EMI", fmtDate(loan.firstEmiDate)],
                ["Purpose", loan.purpose],
                [
                  "Guarantor",
                  `${loan.guarantorName}${loan.guarantorRelation ? ` (${loan.guarantorRelation})` : ""}`,
                ],
                ["Guarantor mobile", loan.guarantorMobile],
              ]}
            />
          </Card>
        )}
        {tab === "documents" && (
          <Card
            flush
            title="Loan documents"
            hint="Uploads are simulated in this demo"
            action={
              can("documents.create") && (
                <Button
                  size="sm"
                  variant="outline"
                  icon="upload"
                  onClick={() => setDialog("document")}
                >
                  Upload
                </Button>
              )
            }
          >
            <DocumentTable rows={documents} compact />
          </Card>
        )}
      </div>
      {dialog === "edit" && <LoanForm loan={loan} onClose={close} />}
      {dialog === "disburse" && <DisburseForm loan={loan} onClose={close} />}
      {dialog === "document" && (
        <DocumentForm clientId={loan.clientId} loanId={loanId} onClose={close} />
      )}
      {dialog === "reject" && (
        <FormModal
          title={`Reject ${loan.id}`}
          size="sm"
          submitLabel="Reject loan"
          onClose={close}
          onSubmit={() => {
            if (!reason.trim()) return setReasonError("Enter a reason.");
            if (decideLoan(loanId, "Rejected", reason.trim())) toast(`${loan.id} rejected.`);
            close();
          }}
        >
          <TextField
            label="Reason for rejection"
            required
            multiline
            value={reason}
            onChange={(v) => {
              setReason(v);
              setReasonError("");
            }}
            error={reasonError || undefined}
          />
        </FormModal>
      )}
      {dialog === "delete" && (
        <ConfirmDialog
          title={`Delete ${loan.id}?`}
          text={`This also deletes its ${txns.length} transactions and changes all totals from ${monthKey(loan.applicationDate).slice(0, 4)} onward. It cannot be undone.`}
          confirmLabel="Delete loan"
          onClose={close}
          onConfirm={() => {
            if (deleteLoan(loanId)) {
              toast(`${loan.id} deleted.`);
              void go({ to: "/loans" });
            }
          }}
        />
      )}
    </>
  );
}
