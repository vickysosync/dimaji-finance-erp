import { useState } from "react";
import { cn } from "@/lib/utils";
import { buildSchedule, nextDueDate } from "@/lib/erp/calc";
import { addMonths, fmtDate, inr, todayIso } from "@/lib/erp/format";
import { imageToDataUrl } from "@/lib/erp/files";
import { MODULES } from "@/lib/erp/permissions";
import {
  addDocument,
  disburseLoan,
  peekId,
  saveAssignment,
  saveClient,
  saveEmployee,
  saveEntry,
  saveLoan,
  toast,
} from "@/lib/erp/store";
import {
  DEPARTMENTS,
  DOCUMENT_CATEGORIES,
  EXPENSE_CATEGORIES,
  FREQUENCIES,
  GENDERS,
  ID_TYPES,
  INCOME_CATEGORIES,
  ROLES,
  type Assignment,
  type AssignmentStatus,
  type Attachment,
  type Client,
  type ClientStatus,
  type Employee,
  type Entry,
  type Frequency,
  type Loan,
  type LoanView,
  type Role,
} from "@/lib/erp/types";
import { useErp } from "./context";
import {
  Avatar,
  Button,
  Checkbox,
  FileButton,
  FormGrid,
  FormModal,
  FormSection,
  Notice,
  SelectField,
  TextField,
  toOptions,
  type Option,
} from "./ui";

export type Errors = Record<string, string>;

/** Text values, setters and errors for one form. */
export function useForm<T extends Record<string, string>>(initial: T | (() => T)) {
  const [v, setV] = useState<T>(initial);
  const [errors, setErrors] = useState<Errors>({});
  const set = (key: keyof T & string) => (value: string) => {
    setV((x) => ({ ...x, [key]: value }));
    setErrors(({ [key]: _gone, ...rest }) => rest);
  };
  /** Shows the problems found; true when there are none. */
  const check = (rules: [keyof T & string, boolean, string][]) => {
    const found: Errors = {};
    for (const [key, ok, message] of rules) if (!ok && !found[key]) found[key] = message;
    setErrors(found);
    return Object.keys(found).length === 0;
  };
  return { v, setV, set, errors, setErrors, check };
}

export const isMobile = (s: string) => /^[6-9]\d{9}$/.test(s.replace(/^\+91|[\s-]/g, ""));
export const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
export const isAmount = (s: string) => /^\d+$/.test(s) && Number(s) > 0;

export const useClientOptions = (only?: (c: Client) => boolean): Option[] => {
  const { model } = useErp();
  return model.clients
    .filter((c) => !only || only(c))
    .map((c) => ({ value: c.id, label: c.name, hint: `${c.id} · ${c.mobile}` }))
    .sort((a, b) => a.label.localeCompare(b.label));
};

/* ---------- Client ---------- */

export function ClientForm({
  client,
  onClose,
  onSaved,
}: {
  client?: Client | undefined;
  onClose: () => void;
  onSaved?: (id: string) => void;
}) {
  const { db, user, can } = useErp();
  const [photo, setPhoto] = useState(client?.photo ?? "");
  const f = useForm({
    name: client?.name ?? "",
    guardian: client?.guardian ?? "",
    mobile: client?.mobile ?? "",
    altMobile: client?.altMobile ?? "",
    email: client?.email ?? "",
    dob: client?.dob ?? "",
    gender: client?.gender ?? "",
    address: client?.address ?? "",
    city: client?.city ?? "Kolhapur",
    district: client?.district ?? "Kolhapur",
    state: client?.state ?? "Maharashtra",
    pin: client?.pin ?? "",
    occupation: client?.occupation ?? "",
    income: client ? String(client.income) : "",
    regDate: client?.regDate ?? todayIso(),
    idType: client?.idType ?? "Aadhaar Card",
    idNumber: client?.idNumber ?? "",
    status: client?.status ?? "Active",
    assignedTo: client?.assignedTo ?? user.id,
  });
  const { v, set, errors } = f;
  const staff = db.employees.filter(
    (e) =>
      (e.status === "Active" || e.id === v.assignedTo) &&
      (can("clients.all") || e.id === user.id || e.reportsTo === user.id),
  );

  const submit = () => {
    const ok = f.check([
      ["name", v.name.trim().length > 2, "Enter the client's full name."],
      ["guardian", v.guardian.trim() !== "", "Enter the father's or husband's name."],
      ["mobile", isMobile(v.mobile), "Enter a 10-digit mobile number."],
      ["altMobile", !v.altMobile || isMobile(v.altMobile), "Enter a 10-digit mobile number."],
      ["email", !v.email || isEmail(v.email), "Enter a valid email address."],
      ["dob", v.dob !== "", "Enter the date of birth."],
      ["dob", v.dob <= addMonths(todayIso(), -216), "The client must be at least 18 years old."],
      ["gender", v.gender !== "", "Choose a gender."],
      ["address", v.address.trim() !== "", "Enter the address."],
      ["city", v.city.trim() !== "", "Enter the city or town."],
      ["pin", /^[1-9]\d{5}$/.test(v.pin), "Enter a 6-digit PIN code."],
      ["occupation", v.occupation.trim() !== "", "Enter the occupation."],
      ["income", isAmount(v.income), "Enter the monthly income in rupees."],
      ["regDate", v.regDate !== "" && v.regDate <= todayIso(), "Use today or an earlier date."],
      ["idNumber", v.idNumber.trim() !== "", "Enter the document number."],
    ]);
    if (!ok) return;
    const id = saveClient({
      ...v,
      name: v.name.trim(),
      id: client?.id ?? "",
      income: Number(v.income),
      status: v.status as ClientStatus,
      photo,
    });
    if (!id) return;
    toast(client ? "Client details saved." : `${v.name.trim()} registered as ${id}.`);
    onClose();
    onSaved?.(id);
  };

  return (
    <FormModal
      title={client ? "Edit client" : "Register new client"}
      description={`Client ID ${client?.id ?? `${peekId(db, "client")} (automatic)`}`}
      size="lg"
      submitLabel={client ? "Save changes" : "Register client"}
      onClose={onClose}
      onSubmit={submit}
    >
      <div className="mb-6 flex items-center gap-4">
        <Avatar name={v.name || "New Client"} photo={photo} className="size-16 text-lg" />
        <div className="flex flex-wrap gap-2">
          <FileButton
            label={photo ? "Change photo" : "Add profile photo"}
            accept="image/*"
            onFile={(file) =>
              void imageToDataUrl(file, 200)
                .then(setPhoto)
                .catch((e: Error) => toast(e.message, "error"))
            }
          />
          {photo && (
            <Button variant="ghost" size="sm" onClick={() => setPhoto("")}>
              Remove
            </Button>
          )}
        </div>
      </div>
      <FormSection title="Personal information">
        <TextField
          label="Full name"
          required
          value={v.name}
          onChange={set("name")}
          error={errors["name"]}
        />
        <TextField
          label="Father's / Husband's name"
          required
          value={v.guardian}
          onChange={set("guardian")}
          error={errors["guardian"]}
        />
        <TextField
          label="Mobile number"
          required
          type="tel"
          value={v.mobile}
          onChange={set("mobile")}
          error={errors["mobile"]}
          maxLength={14}
        />
        <TextField
          label="Alternate mobile number"
          type="tel"
          value={v.altMobile}
          onChange={set("altMobile")}
          error={errors["altMobile"]}
          maxLength={14}
        />
        <TextField
          label="Email"
          type="email"
          value={v.email}
          onChange={set("email")}
          error={errors["email"]}
        />
        <TextField
          label="Date of birth"
          required
          type="date"
          value={v.dob}
          onChange={set("dob")}
          error={errors["dob"]}
          max={todayIso()}
        />
        <SelectField
          label="Gender"
          required
          value={v.gender}
          onChange={set("gender")}
          options={toOptions(GENDERS)}
          error={errors["gender"]}
        />
        <TextField
          label="Occupation"
          required
          value={v.occupation}
          onChange={set("occupation")}
          error={errors["occupation"]}
        />
        <TextField
          label="Monthly income (₹)"
          required
          inputMode="numeric"
          value={v.income}
          onChange={set("income")}
          error={errors["income"]}
        />
      </FormSection>
      <FormSection title="Address">
        <TextField
          label="Address"
          required
          multiline
          className="sm:col-span-2"
          value={v.address}
          onChange={set("address")}
          error={errors["address"]}
        />
        <TextField
          label="City"
          required
          value={v.city}
          onChange={set("city")}
          error={errors["city"]}
        />
        <TextField label="District" value={v.district} onChange={set("district")} />
        <TextField label="State" value={v.state} onChange={set("state")} />
        <TextField
          label="PIN code"
          required
          inputMode="numeric"
          maxLength={6}
          value={v.pin}
          onChange={set("pin")}
          error={errors["pin"]}
        />
      </FormSection>
      <FormSection title="Identity and registration">
        <SelectField
          label="Identity document"
          value={v.idType}
          onChange={set("idType")}
          options={toOptions(ID_TYPES)}
        />
        <TextField
          label="Document number"
          required
          value={v.idNumber}
          onChange={set("idNumber")}
          error={errors["idNumber"]}
          hint="In this demo, enter only the last 4 digits."
        />
        <TextField
          label="Registration date"
          required
          type="date"
          value={v.regDate}
          onChange={set("regDate")}
          error={errors["regDate"]}
          max={todayIso()}
        />
        <SelectField
          label="Client status"
          value={v.status}
          onChange={set("status")}
          options={toOptions(["Active", "Inactive", "Suspended"])}
        />
        <SelectField
          label="Assigned to"
          value={v.assignedTo}
          onChange={set("assignedTo")}
          options={staff.map((e) => ({ value: e.id, label: e.name, hint: e.designation }))}
        />
      </FormSection>
    </FormModal>
  );
}

/* ---------- Loan ---------- */

export function LoanForm({
  loan,
  clientId,
  onClose,
  onSaved,
}: {
  loan?: LoanView | undefined;
  clientId?: string;
  onClose: () => void;
  onSaved?: (id: string) => void;
}) {
  const { db } = useErp();
  const s = db.settings;
  const clients = useClientOptions((c) => c.status === "Active" || c.id === loan?.clientId);
  // Once money has moved, changing the terms would rewrite EMIs already paid.
  const locked = loan?.status === "Active" || loan?.status === "Completed";
  const f = useForm({
    clientId: loan?.clientId ?? clientId ?? "",
    type: loan?.type ?? "",
    amount: loan ? String(loan.amount) : "",
    rate: loan ? String(loan.rate) : "",
    tenure: loan ? String(loan.tenure) : "12",
    frequency: loan?.frequency ?? s.defaultFrequency,
    fee: loan ? String(loan.fee) : "",
    applicationDate: loan?.applicationDate ?? todayIso(),
    purpose: loan?.purpose ?? "",
    guarantorName: loan?.guarantorName ?? "",
    guarantorMobile: loan?.guarantorMobile ?? "",
    guarantorRelation: loan?.guarantorRelation ?? "",
    status: loan?.status ?? "Pending",
    remarks: loan?.remarks ?? "",
  });
  const { v, set, errors } = f;
  const terms =
    isAmount(v.amount) && isAmount(v.tenure) && v.rate !== "" && Number(v.rate) >= 0
      ? buildSchedule({
          amount: Number(v.amount),
          rate: Number(v.rate),
          tenure: Number(v.tenure),
          frequency: v.frequency as Frequency,
          applicationDate: v.applicationDate || todayIso(),
          disbursementDate: loan?.disbursementDate ?? "",
          firstEmiDate: loan?.firstEmiDate ?? "",
        })
      : [];
  const payable = terms.reduce((t, r) => t + r.amount, 0);
  const canSetStatus = v.status === "Pending" || v.status === "Under Review";

  const submit = () => {
    const ok = f.check([
      ["clientId", v.clientId !== "", "Choose a client."],
      ["type", v.type !== "", "Choose a loan type."],
      ["amount", isAmount(v.amount) && Number(v.amount) >= 1000, "Enter at least ₹1,000."],
      ["amount", Number(v.amount) <= 1e8, "Enter an amount below ₹10 crore."],
      [
        "rate",
        /^\d+(\.\d+)?$/.test(v.rate) && Number(v.rate) <= 60,
        "Enter a yearly rate between 0 and 60.",
      ],
      ["tenure", isAmount(v.tenure) && Number(v.tenure) <= 240, "Enter 1 to 240 months."],
      ["fee", v.fee === "" || /^\d+$/.test(v.fee), "Enter the fee in rupees."],
      ["applicationDate", v.applicationDate !== "", "Enter the application date."],
      ["purpose", v.purpose.trim() !== "", "Enter what the loan is for."],
      ["guarantorName", v.guarantorName.trim() !== "", "Enter the guarantor's name."],
      ["guarantorMobile", isMobile(v.guarantorMobile), "Enter a 10-digit mobile number."],
    ]);
    if (!ok) return;
    const id = saveLoan({
      id: loan?.id ?? "",
      clientId: v.clientId,
      type: v.type,
      amount: Number(v.amount),
      rate: Number(v.rate),
      tenure: Number(v.tenure),
      frequency: v.frequency as Frequency,
      fee: Number(v.fee || 0),
      applicationDate: v.applicationDate,
      approvalDate: loan?.approvalDate ?? "",
      disbursementDate: loan?.disbursementDate ?? "",
      firstEmiDate: loan?.firstEmiDate ?? "",
      purpose: v.purpose.trim(),
      guarantorName: v.guarantorName.trim(),
      guarantorMobile: v.guarantorMobile,
      guarantorRelation: v.guarantorRelation,
      status: (locked ? "Active" : v.status) as Loan["status"],
      remarks: v.remarks,
    });
    if (!id) return;
    toast(loan ? "Loan details saved." : `Loan application ${id} created.`);
    onClose();
    onSaved?.(id);
  };

  return (
    <FormModal
      title={loan ? "Edit loan" : "New loan application"}
      description={`Loan ID ${loan?.id ?? `${peekId(db, "loan")} (automatic)`}`}
      size="lg"
      submitLabel={loan ? "Save changes" : "Create application"}
      onClose={onClose}
      onSubmit={submit}
    >
      {locked && (
        <div className="mb-5">
          <Notice>
            This loan is already disbursed, so its client, amount, rate, tenure and fee are fixed.
          </Notice>
        </div>
      )}
      <FormSection title="Applicant and terms">
        <SelectField
          label="Client name"
          required
          value={v.clientId}
          onChange={set("clientId")}
          options={clients}
          placeholder="Choose a client"
          error={errors["clientId"]}
          disabled={locked}
        />
        <TextField
          label="Client ID"
          value={v.clientId}
          onChange={() => {}}
          disabled
          placeholder="Filled in automatically"
        />
        <SelectField
          label="Loan type"
          required
          value={v.type}
          options={toOptions([
            ...new Set([...s.loanTypes.map((t) => t.name), ...(loan ? [loan.type] : [])]),
          ])}
          onChange={(type) => {
            set("type")(type);
            const rate = s.loanTypes.find((t) => t.name === type)?.rate;
            if (rate !== undefined && !locked) set("rate")(String(rate));
          }}
          error={errors["type"]}
        />
        <TextField
          label="Loan amount (₹)"
          required
          inputMode="numeric"
          value={v.amount}
          onChange={(amount) => {
            set("amount")(amount);
            if (isAmount(amount))
              set("fee")(String(Math.round((Number(amount) * s.processingFeePct) / 100)));
          }}
          error={errors["amount"]}
          disabled={locked}
        />
        <TextField
          label="Interest rate (% per year)"
          required
          inputMode="decimal"
          value={v.rate}
          onChange={set("rate")}
          error={errors["rate"]}
          disabled={locked}
          hint="Charged on the reducing balance."
        />
        <TextField
          label="Tenure (months)"
          required
          inputMode="numeric"
          value={v.tenure}
          onChange={set("tenure")}
          error={errors["tenure"]}
          disabled={locked}
        />
        <SelectField
          label="EMI frequency"
          value={v.frequency}
          onChange={set("frequency")}
          options={toOptions(FREQUENCIES)}
          disabled={locked}
        />
        <TextField
          label="Processing fee (₹)"
          inputMode="numeric"
          value={v.fee}
          onChange={set("fee")}
          error={errors["fee"]}
          disabled={locked}
          hint={`Suggested at ${s.processingFeePct}% of the loan.`}
        />
      </FormSection>
      {terms.length > 0 && (
        <div className="mb-6 grid grid-cols-2 gap-4 rounded-xl bg-muted px-4 py-3.5 sm:grid-cols-4">
          {(
            [
              ["EMI", inr(terms[0]?.amount ?? 0)],
              ["Number of EMIs", String(terms.length)],
              ["Total interest", inr(payable - Number(v.amount))],
              ["Total payable", inr(payable)],
            ] as const
          ).map(([k, x]) => (
            <div key={k}>
              <p className="text-xs text-muted-foreground">{k}</p>
              <p className="font-semibold tabular-nums">{x}</p>
            </div>
          ))}
        </div>
      )}
      <FormSection title="Dates and status">
        <TextField
          label="Application date"
          required
          type="date"
          value={v.applicationDate}
          onChange={set("applicationDate")}
          error={errors["applicationDate"]}
          disabled={locked}
          max={todayIso()}
        />
        {canSetStatus ? (
          <SelectField
            label="Loan status"
            value={v.status}
            onChange={set("status")}
            options={toOptions(["Pending", "Under Review"])}
          />
        ) : (
          <TextField
            label="Loan status"
            value={v.status}
            onChange={() => {}}
            disabled
            hint="Changed from the loan page."
          />
        )}
        <TextField
          label="Approval date"
          value={loan?.approvalDate ? fmtDate(loan.approvalDate) : ""}
          onChange={() => {}}
          disabled
          placeholder="Set on approval"
        />
        <TextField
          label="Disbursement date"
          value={loan?.disbursementDate ? fmtDate(loan.disbursementDate) : ""}
          onChange={() => {}}
          disabled
          placeholder="Set on disbursal"
        />
        <TextField
          label="Loan purpose"
          required
          multiline
          className="sm:col-span-2"
          value={v.purpose}
          onChange={set("purpose")}
          error={errors["purpose"]}
        />
      </FormSection>
      <FormSection title="Guarantor">
        <TextField
          label="Guarantor name"
          required
          value={v.guarantorName}
          onChange={set("guarantorName")}
          error={errors["guarantorName"]}
        />
        <TextField
          label="Guarantor mobile"
          required
          type="tel"
          maxLength={14}
          value={v.guarantorMobile}
          onChange={set("guarantorMobile")}
          error={errors["guarantorMobile"]}
        />
        <TextField
          label="Relation to client"
          value={v.guarantorRelation}
          onChange={set("guarantorRelation")}
        />
      </FormSection>
    </FormModal>
  );
}

export function DisburseForm({ loan, onClose }: { loan: LoanView; onClose: () => void }) {
  const { db } = useErp();
  const f = useForm({
    date: todayIso(),
    firstEmiDate: nextDueDate(todayIso(), loan.frequency, 1),
    method: db.settings.paymentMethods.includes("Bank Transfer")
      ? "Bank Transfer"
      : (db.settings.paymentMethods[0] ?? "Cash"),
    reference: "",
  });
  const { v, set, errors } = f;
  return (
    <FormModal
      title="Disburse loan"
      description={`${loan.id}, ${loan.clientName}`}
      submitLabel={`Disburse ${inr(loan.amount)}`}
      onClose={onClose}
      onSubmit={() => {
        const ok = f.check([
          ["date", v.date !== "" && v.date <= todayIso(), "Use today or an earlier date."],
          ["date", v.date >= loan.approvalDate, `Approved on ${fmtDate(loan.approvalDate)}.`],
          ["firstEmiDate", v.firstEmiDate > v.date, "Must be after the disbursement date."],
        ]);
        if (ok && disburseLoan(loan.id, v)) {
          toast(`${loan.id} disbursed. ${loan.emis.length} EMIs scheduled.`);
          onClose();
        }
      }}
    >
      <FormGrid>
        <TextField
          label="Disbursement date"
          required
          type="date"
          value={v.date}
          max={todayIso()}
          error={errors["date"]}
          onChange={(date) => {
            set("date")(date);
            if (date) set("firstEmiDate")(nextDueDate(date, loan.frequency, 1));
          }}
        />
        <TextField
          label="First EMI date"
          required
          type="date"
          value={v.firstEmiDate}
          onChange={set("firstEmiDate")}
          error={errors["firstEmiDate"]}
        />
        <SelectField
          label="Paid through"
          value={v.method}
          onChange={set("method")}
          options={toOptions(db.settings.paymentMethods)}
        />
        <TextField label="Transaction reference" value={v.reference} onChange={set("reference")} />
      </FormGrid>
      <div className="mt-5">
        <Notice>
          The processing fee of {inr(loan.fee)} is recorded as income on the same date.
        </Notice>
      </div>
    </FormModal>
  );
}

/* ---------- Income and expense ---------- */

export function EntryForm({
  kind,
  entry,
  onClose,
}: {
  kind: Entry["kind"];
  entry?: Entry | undefined;
  onClose: () => void;
}) {
  const { db } = useErp();
  const [attachment, setAttachment] = useState<Attachment | null>(entry?.attachment ?? null);
  const f = useForm({
    category: entry?.category ?? "",
    amount: entry ? String(entry.amount) : "",
    date: entry?.date ?? todayIso(),
    method: entry?.method ?? db.settings.paymentMethods[0] ?? "Cash",
    party: entry?.party ?? "",
    description: entry?.description ?? "",
  });
  const { v, set, errors } = f;
  const word = kind.toLowerCase();
  return (
    <FormModal
      title={`${entry ? "Edit" : "Add"} ${word}`}
      {...(entry ? { description: entry.id } : {})}
      submitLabel={entry ? "Save changes" : `Add ${word}`}
      onClose={onClose}
      onSubmit={() => {
        const ok = f.check([
          ["category", v.category !== "", "Choose a category."],
          ["amount", isAmount(v.amount), "Enter the amount in rupees."],
          ["date", v.date !== "" && v.date <= todayIso(), "Use today or an earlier date."],
          [
            "party",
            v.party.trim() !== "",
            kind === "Income" ? "Enter who paid." : "Enter who was paid.",
          ],
        ]);
        if (!ok) return;
        if (saveEntry({ ...v, id: entry?.id ?? "", kind, amount: Number(v.amount), attachment })) {
          toast(`${kind} ${entry ? "updated" : "added"}.`);
          onClose();
        }
      }}
    >
      <FormGrid>
        <SelectField
          label="Category"
          required
          value={v.category}
          onChange={set("category")}
          options={toOptions(kind === "Income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES)}
          error={errors["category"]}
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
        <SelectField
          label="Payment method"
          value={v.method}
          onChange={set("method")}
          options={toOptions(db.settings.paymentMethods)}
          hint="Cash affects the cash balance; all others the bank."
        />
        <TextField
          label={kind === "Income" ? "Received from" : "Paid to"}
          required
          value={v.party}
          onChange={set("party")}
          error={errors["party"]}
          className="sm:col-span-2"
        />
        <TextField
          label="Description"
          multiline
          value={v.description}
          onChange={set("description")}
          className="sm:col-span-2"
        />
      </FormGrid>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <FileButton
          label={attachment ? "Replace document" : "Attach supporting document"}
          onFile={(file) =>
            setAttachment({ name: file.name, sizeKb: Math.max(1, Math.round(file.size / 1024)) })
          }
        />
        {attachment && (
          <span className="text-sm">
            {attachment.name} ({attachment.sizeKb} KB){" "}
            <button
              type="button"
              className="ml-1 text-danger-ink underline"
              onClick={() => setAttachment(null)}
            >
              Remove
            </button>
          </span>
        )}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Upload is simulated: only the file name and size are kept in this demo.
      </p>
    </FormModal>
  );
}

/* ---------- Service assignment ---------- */

export const ASSIGNMENT_STATUSES: AssignmentStatus[] = [
  "Requested",
  "In Progress",
  "Completed",
  "Cancelled",
];

export function AssignmentForm({
  assignment,
  serviceId,
  clientId,
  onClose,
}: {
  assignment?: Assignment | undefined;
  serviceId?: string;
  clientId?: string;
  onClose: () => void;
}) {
  const { db } = useErp();
  const clients = useClientOptions();
  const f = useForm({
    serviceId: assignment?.serviceId ?? serviceId ?? "",
    clientId: assignment?.clientId ?? clientId ?? "",
    date: assignment?.date ?? todayIso(),
    status: assignment?.status ?? "Requested",
    notes: assignment?.notes ?? "",
  });
  const { v, set, errors } = f;
  return (
    <FormModal
      title={assignment ? "Update assigned service" : "Assign service to client"}
      submitLabel={assignment ? "Save changes" : "Assign service"}
      onClose={onClose}
      onSubmit={() => {
        const ok = f.check([
          ["serviceId", v.serviceId !== "", "Choose a service."],
          ["clientId", v.clientId !== "", "Choose a client."],
          ["date", v.date !== "", "Enter a date."],
        ]);
        if (
          ok &&
          saveAssignment({ ...v, id: assignment?.id ?? "", status: v.status as AssignmentStatus })
        ) {
          toast(assignment ? "Service status saved." : "Service assigned.");
          onClose();
        }
      }}
    >
      <FormGrid>
        <SelectField
          label="Service"
          required
          value={v.serviceId}
          onChange={set("serviceId")}
          options={db.services
            .filter((s) => s.status === "Active" || s.id === v.serviceId)
            .map((s) => ({ value: s.id, label: s.name }))}
          error={errors["serviceId"]}
        />
        <SelectField
          label="Client"
          required
          value={v.clientId}
          onChange={set("clientId")}
          options={clients}
          placeholder="Choose a client"
          error={errors["clientId"]}
        />
        <TextField
          label="Date"
          required
          type="date"
          value={v.date}
          onChange={set("date")}
          error={errors["date"]}
        />
        <SelectField
          label="Status"
          value={v.status}
          onChange={set("status")}
          options={toOptions(ASSIGNMENT_STATUSES)}
        />
        <TextField
          label="Notes"
          multiline
          className="sm:col-span-2"
          value={v.notes}
          onChange={set("notes")}
        />
      </FormGrid>
    </FormModal>
  );
}

/* ---------- Document upload ---------- */

export function DocumentForm({
  clientId,
  loanId,
  onClose,
}: {
  clientId?: string;
  loanId?: string;
  onClose: () => void;
}) {
  const { model } = useErp();
  const clients = useClientOptions();
  const [file, setFile] = useState<{ name: string; sizeKb: number; data: string } | null>(null);
  const f = useForm({
    title: "",
    category: "",
    clientId: clientId ?? "",
    loanId: loanId ?? "",
    file: "",
  });
  const { v, set, errors } = f;
  const loans = model.loans.filter((l) => !v.clientId || l.clientId === v.clientId);

  const pick = async (picked: File) => {
    const base = { name: picked.name, sizeKb: Math.max(1, Math.round(picked.size / 1024)) };
    // Pictures are shrunk and kept for preview; other files keep only their details.
    const data = picked.type.startsWith("image/")
      ? await imageToDataUrl(picked, 900).catch(() => "")
      : "";
    setFile({ ...base, data });
    set("file")(picked.name);
    if (!v.title) set("title")(picked.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "));
  };

  return (
    <FormModal
      title="Upload document"
      submitLabel="Save document"
      onClose={onClose}
      onSubmit={() => {
        const ok = f.check([
          ["file", file !== null, "Choose a file."],
          ["title", v.title.trim() !== "", "Enter a title."],
          ["category", v.category !== "", "Choose a category."],
          [
            "clientId",
            v.clientId !== "" || v.loanId !== "",
            "Link the document to a client or a loan.",
          ],
        ]);
        if (!ok || !file) return;
        const saved = addDocument({
          title: v.title.trim(),
          category: v.category,
          clientId: v.clientId || (model.loanById.get(v.loanId)?.clientId ?? ""),
          loanId: v.loanId,
          fileName: file.name,
          sizeKb: file.sizeKb,
          data: file.data,
        });
        if (saved) {
          toast("Document saved in this browser.");
          onClose();
        }
      }}
    >
      <Notice>
        Uploads are simulated. Nothing leaves this browser: pictures are kept for preview, other
        files keep only their name and size.
      </Notice>
      <div
        className={cn(
          "my-5 flex flex-col items-center gap-3 rounded-xl border-2 border-dashed px-4 py-6 text-center",
          errors["file"] && "border-danger",
        )}
      >
        {file ? (
          <p className="text-sm font-medium break-all">
            {file.name} <span className="text-muted-foreground">({file.sizeKb} KB)</span>
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">PDF, picture or office file</p>
        )}
        <FileButton
          label={file ? "Choose another file" : "Choose file"}
          onFile={(x) => void pick(x)}
        />
        {errors["file"] && <p className="text-xs text-danger-ink">{errors["file"]}</p>}
      </div>
      <FormGrid>
        <TextField
          label="Document title"
          required
          value={v.title}
          onChange={set("title")}
          error={errors["title"]}
        />
        <SelectField
          label="Category"
          required
          value={v.category}
          onChange={set("category")}
          options={toOptions(DOCUMENT_CATEGORIES)}
          error={errors["category"]}
        />
        <SelectField
          label="Client"
          value={v.clientId}
          onChange={(id) => {
            set("clientId")(id);
            if (model.loanById.get(v.loanId)?.clientId !== id) set("loanId")("");
          }}
          options={clients}
          placeholder="Choose a client"
          error={errors["clientId"]}
        />
        <SelectField
          label="Loan (optional)"
          value={v.loanId}
          onChange={set("loanId")}
          options={[
            { value: "", label: "Not linked to a loan" },
            ...loans.map((l) => ({
              value: l.id,
              label: l.id,
              hint: `${l.clientName} · ${l.type}`,
            })),
          ]}
        />
      </FormGrid>
    </FormModal>
  );
}

/* ---------- Employee ---------- */

export function PermissionGrid({
  value,
  onChange,
  disabled,
}: {
  value: string[];
  onChange: (value: string[]) => void;
  disabled?: boolean;
}) {
  const set = new Set(value);
  const toggle = (module: string, action: string, on: boolean) => {
    const key = `${module}.${action}`;
    const next = new Set(set);
    if (on) {
      next.add(key);
      // Working in a module needs access to its page.
      if (action !== "view" && action !== "all") next.add(`${module}.view`);
    } else {
      next.delete(key);
      if (action === "view")
        for (const p of value)
          if (p.startsWith(`${module}.`) && !p.endsWith(".all")) next.delete(p);
    }
    onChange([...next]);
  };
  return (
    <div className="divide-y rounded-lg border">
      {MODULES.map((m) => (
        <div key={m.key} className="gap-4 px-4 py-2 md:flex md:items-center">
          <p className="w-48 shrink-0 pt-1 text-sm font-medium md:pt-0">{m.label}</p>
          <div className="flex flex-wrap gap-x-5">
            {m.actions.map((a) => (
              <Checkbox
                key={a.key}
                label={a.label}
                disabled={!!disabled}
                checked={set.has(`${m.key}.${a.key}`)}
                onChange={(on) => toggle(m.key, a.key, on)}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function EmployeeForm({
  employee,
  onClose,
  onSaved,
}: {
  employee?: Employee | undefined;
  onClose: () => void;
  onSaved?: (id: string) => void;
}) {
  const { db, user, can } = useErp();
  const newId = peekId(db, "employee");
  const [permissions, setPermissions] = useState<string[] | null>(employee?.permissions ?? null);
  const f = useForm({
    name: employee?.name ?? "",
    email: employee?.email ?? "",
    password: employee?.password ?? "Welcome@123",
    mobile: employee?.mobile ?? "",
    address: employee?.address ?? "",
    joiningDate: employee?.joiningDate ?? todayIso(),
    department: employee?.department ?? "",
    designation: employee?.designation ?? "",
    role: employee?.role ?? "Employee",
    status: employee?.status ?? "Active",
    reportsTo: employee?.reportsTo ?? "",
  });
  const { v, set, errors } = f;
  const roles = user.role === "Super Admin" ? ROLES : ROLES.filter((r) => r !== "Super Admin");
  const role = v.role as Role;

  const submit = () => {
    const ok = f.check([
      ["name", v.name.trim().length > 2, "Enter the full name."],
      ["email", isEmail(v.email), "Enter a valid email address."],
      ["mobile", isMobile(v.mobile), "Enter a 10-digit mobile number."],
      ["joiningDate", v.joiningDate !== "", "Enter the joining date."],
      ["department", v.department !== "", "Choose a department."],
      ["designation", v.designation.trim() !== "", "Enter the designation."],
      ["password", v.password.length >= 8, "Use at least 8 characters."],
    ]);
    if (!ok) return;
    const problem = saveEmployee({
      ...v,
      name: v.name.trim(),
      id: employee?.id ?? "",
      role,
      status: v.status as Employee["status"],
      photo: employee?.photo ?? "",
      permissions: role === "Super Admin" ? null : permissions,
    });
    if (problem) {
      toast(problem, "error");
      return;
    }
    toast(employee ? "Employee details saved." : `${v.name.trim()} added as ${newId}.`);
    onClose();
    onSaved?.(employee?.id ?? newId);
  };

  return (
    <FormModal
      title={employee ? "Edit employee" : "Add employee"}
      description={`Employee ID ${employee?.id ?? `${newId} (automatic)`}`}
      size="lg"
      submitLabel={employee ? "Save changes" : "Add employee"}
      onClose={onClose}
      onSubmit={submit}
    >
      <FormSection title="Contact">
        <TextField
          label="Full name"
          required
          value={v.name}
          onChange={set("name")}
          error={errors["name"]}
        />
        <TextField
          label="Mobile number"
          required
          type="tel"
          maxLength={14}
          value={v.mobile}
          onChange={set("mobile")}
          error={errors["mobile"]}
        />
        <TextField
          label="Email"
          required
          type="email"
          value={v.email}
          onChange={set("email")}
          error={errors["email"]}
          hint="Used to log in to the demo."
        />
        <TextField
          label="Demo password"
          required
          value={v.password}
          onChange={set("password")}
          error={errors["password"]}
          hint="Stored in this browser. Do not use a real password."
        />
        <TextField
          label="Address"
          multiline
          className="sm:col-span-2"
          value={v.address}
          onChange={set("address")}
        />
      </FormSection>
      <FormSection title="Position">
        <TextField
          label="Joining date"
          required
          type="date"
          value={v.joiningDate}
          onChange={set("joiningDate")}
          error={errors["joiningDate"]}
        />
        <SelectField
          label="Department"
          required
          value={v.department}
          onChange={set("department")}
          options={toOptions(DEPARTMENTS)}
          error={errors["department"]}
        />
        <TextField
          label="Designation"
          required
          value={v.designation}
          onChange={set("designation")}
          error={errors["designation"]}
        />
        <SelectField
          label="Role"
          value={v.role}
          onChange={set("role")}
          options={toOptions(roles)}
        />
        <SelectField
          label="Reports to"
          value={v.reportsTo}
          onChange={set("reportsTo")}
          options={[
            { value: "", label: "Nobody" },
            ...db.employees
              .filter((e) => e.id !== employee?.id && e.status === "Active")
              .map((e) => ({ value: e.id, label: e.name, hint: e.designation })),
          ]}
          hint="Managers see the clients of people who report to them."
        />
        <SelectField
          label="Status"
          value={v.status}
          onChange={set("status")}
          options={toOptions(["Active", "Inactive"])}
        />
      </FormSection>
      {can("employees.permissions") && role !== "Super Admin" && (
        <fieldset>
          <legend className="mb-1 text-sm font-semibold text-brand">Permissions</legend>
          <Checkbox
            label="Set permissions for this employee only"
            checked={permissions !== null}
            onChange={(on) => setPermissions(on ? [...db.rolePermissions[role]] : null)}
          />
          {permissions ? (
            <div className="mt-2">
              <PermissionGrid value={permissions} onChange={setPermissions} />
            </div>
          ) : (
            <p className="text-[0.8125rem] text-muted-foreground">
              Follows the standard permissions of the {role} role.
            </p>
          )}
        </fieldset>
      )}
    </FormModal>
  );
}
