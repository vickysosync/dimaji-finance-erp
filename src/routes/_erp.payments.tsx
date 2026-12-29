import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useErp } from "@/components/erp/context";
import { isAmount, useClientOptions, useForm } from "@/components/erp/forms";
import { ReceiptDialog } from "@/components/erp/print";
import { TxnTable } from "@/components/erp/tables";
import {
  Button,
  Card,
  Empty,
  FormGrid,
  Notice,
  PageHeader,
  SelectField,
  Stat,
  StatRow,
  TextField,
  toOptions,
} from "@/components/erp/ui";
import { isCollection, total } from "@/lib/erp/calc";
import { fmtDate, inr, monthKey, relativeDue, todayIso } from "@/lib/erp/format";
import { collectPayment, toast } from "@/lib/erp/store";
import { mergeSearch, pickSearch } from "@/lib/utils";

export const Route = createFileRoute("/_erp/payments")({
  validateSearch: pickSearch("emi"),
  head: () => ({ meta: [{ title: "Payment Collection | Dimaji ERP" }] }),
  component: Payments,
});

function Payments() {
  const { model, totals, can } = useErp();
  const { emi } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [receipt, setReceipt] = useState<string>();
  const collections = model.txns.filter((t) => t.type === "EMI Collection");
  const month = monthKey(model.today);
  const done = collections.filter(isCollection);

  return (
    <>
      <PageHeader
        title="Payment Collection"
        description="Record an EMI payment and print its receipt."
      />
      <StatRow>
        <Stat label="Collected today" value={inr(totals.todayCollected)} tone="success" />
        <Stat
          label="Collected this month"
          value={inr(total(done, (t) => (monthKey(t.date) === month ? t.amount : 0)))}
        />
        <Stat label="Still due today" value={inr(total(totals.dueToday, (e) => e.remaining))} />
        <Stat label="Overdue" value={inr(total(totals.overdue, (e) => e.remaining))} />
      </StatRow>
      {can("payments.create") && (
        <CollectForm
          key={emi ?? ""}
          emiId={emi ?? ""}
          onCollected={(id) => {
            setReceipt(id);
            void navigate({ to: ".", search: (p) => mergeSearch(p, { emi: "" }), replace: true });
          }}
        />
      )}
      <Card title="Recent collections" flush className="mt-4">
        <TxnTable rows={collections.slice(0, 60)} />
      </Card>
      {receipt && <ReceiptDialog txnId={receipt} onClose={() => setReceipt(undefined)} />}
    </>
  );
}

function CollectForm({ emiId, onCollected }: { emiId: string; onCollected: (id: string) => void }) {
  const { model, db } = useErp();
  const start = model.emiById.get(emiId);
  const loans = model.loans.filter((l) => l.outstanding > 0);
  const clients = useClientOptions((c) => loans.some((l) => l.clientId === c.id));
  const empty = { clientId: "", loanId: "", emiId: "", amount: "" };
  const f = useForm({
    ...(start && start.remaining > 0
      ? {
          clientId: start.clientId,
          loanId: start.loanId,
          emiId: start.id,
          amount: String(start.remaining),
        }
      : empty),
    method: db.settings.paymentMethods[0] ?? "Cash",
    date: todayIso(),
    reference: "",
    notes: "",
  });
  const { v, setV, set, errors } = f;
  const loan = model.loanById.get(v.loanId);
  const open = loan?.emis.filter((e) => e.remaining > 0) ?? [];
  const emi = open.find((e) => e.id === v.emiId);

  const chooseEmi = (id: string) => {
    set("emiId")(id);
    set("amount")(String(model.emiById.get(id)?.remaining ?? ""));
  };
  const chooseLoan = (id: string) => {
    set("loanId")(id);
    // The oldest unpaid EMI is collected first.
    chooseEmi(model.loanById.get(id)?.emis.find((e) => e.remaining > 0)?.id ?? "");
  };
  const chooseClient = (id: string) => {
    set("clientId")(id);
    chooseLoan(loans.find((l) => l.clientId === id)?.id ?? "");
  };

  const submit = () => {
    const ok = f.check([
      ["clientId", v.clientId !== "", "Choose a client."],
      ["loanId", v.loanId !== "", "Choose an active loan."],
      ["emiId", !!emi, "Choose an EMI."],
      ["amount", isAmount(v.amount), "Enter the amount in whole rupees."],
      [
        "amount",
        Number(v.amount) <= (emi?.remaining ?? 0),
        `At most ${inr(emi?.remaining ?? 0)} is due on this EMI.`,
      ],
      ["date", v.date !== "" && v.date <= todayIso(), "Use today or an earlier date."],
      ["date", v.date >= (loan?.disbursementDate ?? ""), "This is before the loan was disbursed."],
      [
        "reference",
        v.method === "Cash" || v.reference.trim() !== "",
        "Enter the reference number.",
      ],
    ]);
    if (!ok) return;
    const txn = collectPayment({ ...v, amount: Number(v.amount), reference: v.reference.trim() });
    if (!txn) return;
    toast(`${inr(txn.amount)} collected. Receipt ${txn.id}.`);
    setV({ ...v, ...empty, reference: "", notes: "" });
    onCollected(txn.id);
  };

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
      <Card title="Collect payment">
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <FormGrid>
            <SelectField
              label="Client"
              required
              value={v.clientId}
              onChange={chooseClient}
              options={clients}
              placeholder="Search and choose a client"
              error={errors["clientId"]}
              className="sm:col-span-2"
            />
            <SelectField
              label="Active loan"
              required
              value={v.loanId}
              onChange={chooseLoan}
              disabled={!v.clientId}
              options={loans
                .filter((l) => l.clientId === v.clientId)
                .map((l) => ({
                  value: l.id,
                  label: `${l.id}, ${l.type}`,
                  hint: `${inr(l.outstanding)} outstanding`,
                }))}
              error={errors["loanId"]}
            />
            <SelectField
              label="EMI"
              required
              value={v.emiId}
              onChange={chooseEmi}
              disabled={!v.loanId}
              options={open.map((e) => ({
                value: e.id,
                label: `EMI ${e.no}, ${fmtDate(e.dueDate)}`,
                hint: `${inr(e.remaining)} · ${relativeDue(e.dueDate, model.today)}`,
              }))}
              error={errors["emiId"]}
            />
            <TextField
              label="Payment amount (₹)"
              required
              inputMode="numeric"
              value={v.amount}
              onChange={set("amount")}
              error={errors["amount"]}
              hint="Enter less to record a part payment."
            />
            <SelectField
              label="Payment method"
              value={v.method}
              onChange={set("method")}
              options={toOptions(db.settings.paymentMethods)}
            />
            <TextField
              label="Payment date"
              required
              type="date"
              max={todayIso()}
              value={v.date}
              onChange={set("date")}
              error={errors["date"]}
            />
            <TextField
              label="Transaction reference"
              required={v.method !== "Cash"}
              value={v.reference}
              onChange={set("reference")}
              error={errors["reference"]}
              placeholder={
                v.method === "Cash" ? "Not needed for cash" : "UPI, bank or cheque number"
              }
            />
            <TextField
              label="Notes"
              multiline
              value={v.notes}
              onChange={set("notes")}
              className="sm:col-span-2"
            />
          </FormGrid>
          <Button type="submit" variant="accent" icon="check" className="mt-5 w-full sm:w-auto">
            Collect {isAmount(v.amount) ? inr(Number(v.amount)) : "payment"}
          </Button>
        </form>
      </Card>
      <Card title="After this payment">
        {emi && loan ? (
          <>
            <dl className="divide-y text-sm">
              {(
                [
                  ["EMI amount", inr(emi.amount)],
                  ["Already paid", inr(emi.paid)],
                  ["Left on this EMI", inr(Math.max(0, emi.remaining - Number(v.amount || 0)))],
                  ["Loan balance now", inr(loan.outstanding)],
                  [
                    "Loan balance after",
                    inr(Math.max(0, loan.outstanding - Number(v.amount || 0))),
                  ],
                ] as const
              ).map(([k, x]) => (
                <div key={k} className="flex justify-between gap-4 py-2.5">
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className="font-medium tabular-nums">{x}</dd>
                </div>
              ))}
            </dl>
            {emi.status === "Overdue" && (
              <div className="mt-3">
                <Notice tone="danger">This EMI is {relativeDue(emi.dueDate, model.today)}.</Notice>
              </div>
            )}
          </>
        ) : (
          <Empty
            title="Choose a client first"
            text="The EMI and loan balance will show here before you save."
          />
        )}
      </Card>
    </div>
  );
}
