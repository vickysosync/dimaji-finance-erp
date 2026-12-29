import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { LoanLink, useErp } from "@/components/erp/context";
import { DataTable } from "@/components/erp/data-table";
import { AssignmentForm, ClientForm, DocumentForm, LoanForm } from "@/components/erp/forms";
import { DocumentTable, EmiTable, TxnTable } from "@/components/erp/tables";
import {
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Details,
  Empty,
  Stat,
  StatRow,
  Tabs,
} from "@/components/erp/ui";
import { total } from "@/lib/erp/calc";
import { fmtDate, inr, timeAgo } from "@/lib/erp/format";
import { deleteClient, saveClient, toast } from "@/lib/erp/store";
import type { ClientStatus } from "@/lib/erp/types";
import { mergeSearch, pickSearch } from "@/lib/utils";

export const Route = createFileRoute("/_erp/clients/$clientId")({
  validateSearch: pickSearch("tab"),
  head: () => ({ meta: [{ title: "Client profile | Dimaji ERP" }] }),
  component: ClientProfile,
});

function ClientProfile() {
  const { clientId } = Route.useParams();
  const { model, db, can } = useErp();
  const s = Route.useSearch();
  const navigate = Route.useNavigate();
  const go = useNavigate();
  const [dialog, setDialog] = useState<"edit" | "delete" | "loan" | "service" | "document" | null>(
    null,
  );
  const client = model.clientById.get(clientId);
  const close = () => setDialog(null);

  if (!client)
    return (
      <Card>
        <Empty
          title="Client not found"
          text="The client was deleted, or is not assigned to you."
          action={
            <Link to="/clients" className="font-medium text-brand underline">
              Back to clients
            </Link>
          }
        />
      </Card>
    );

  const loans = model.loans.filter((l) => l.clientId === clientId);
  const emis = model.emis
    .filter((e) => e.clientId === clientId)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const txns = model.txns.filter((t) => t.clientId === clientId);
  const services = db.assignments.filter((a) => a.clientId === clientId);
  const documents = db.documents.filter((d) => d.clientId === clientId);
  const activity = db.activities.filter((a) => a.clientId === clientId);
  const officer = db.employees.find((e) => e.id === client.assignedTo);
  const tab = s.tab ?? "overview";
  const next: ClientStatus = client.status === "Active" ? "Inactive" : "Active";

  return (
    <>
      <Link
        to="/clients"
        className="mb-3 inline-block text-[0.8125rem] font-medium text-brand hover:underline"
      >
        ← All clients
      </Link>
      <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar name={client.name} photo={client.photo} className="size-14 text-lg" />
          <div className="min-w-0">
            <h1 className="text-xl font-semibold tracking-tight md:text-2xl">{client.name}</h1>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              {client.id} · {client.city} <Badge>{client.status}</Badge>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {can("loans.create") && client.status === "Active" && (
            <Button icon="plus" onClick={() => setDialog("loan")}>
              New loan
            </Button>
          )}
          {can("clients.edit") && (
            <>
              <Button variant="outline" icon="edit" onClick={() => setDialog("edit")}>
                Edit
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  if (saveClient({ ...client, status: next }))
                    toast(`Client marked ${next.toLowerCase()}.`);
                }}
              >
                Mark {next.toLowerCase()}
              </Button>
            </>
          )}
          {can("clients.delete") && (
            <Button variant="outline" icon="trash" onClick={() => setDialog("delete")}>
              Delete
            </Button>
          )}
        </div>
      </div>
      <StatRow>
        <Stat label="Outstanding balance" value={inr(total(loans, (l) => l.outstanding))} />
        <Stat
          label="Overdue"
          value={inr(total(loans, (l) => l.overdue))}
          {...(total(loans, (l) => l.overdue) ? { tone: "danger" as const } : {})}
        />
        <Stat label="Total paid" value={inr(total(loans, (l) => l.paid))} />
        <Stat label="Loans taken" value={String(loans.filter((l) => l.disbursementDate).length)} />
      </StatRow>
      <Tabs
        label="Client profile"
        value={tab}
        onChange={(t) =>
          void navigate({
            to: ".",
            search: (p) => mergeSearch(p, { tab: t === "overview" ? "" : t }),
            replace: true,
            resetScroll: false,
          })
        }
        tabs={[
          { key: "overview", label: "Overview" },
          { key: "loans", label: "Loan history", count: loans.length },
          { key: "emi", label: "EMI history", count: emis.length },
          { key: "payments", label: "Payment history", count: txns.length },
          { key: "services", label: "Services", count: services.length },
          { key: "documents", label: "Documents", count: documents.length },
        ]}
      />
      <div className="mt-4">
        {tab === "overview" && (
          <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <Card title="Personal information">
              <Details
                items={[
                  ["Father's / Husband's name", client.guardian],
                  ["Date of birth", fmtDate(client.dob)],
                  ["Gender", client.gender],
                  ["Mobile", client.mobile],
                  ["Alternate mobile", client.altMobile],
                  ["Email", client.email],
                  ["Occupation", client.occupation],
                  ["Monthly income", inr(client.income)],
                  [
                    "Address",
                    `${client.address}, ${client.city}, ${client.district}, ${client.state} ${client.pin}`,
                  ],
                  ["Identity document", `${client.idType}, ${client.idNumber}`],
                  ["Registered on", fmtDate(client.regDate)],
                  ["Assigned to", officer?.name],
                ]}
              />
            </Card>
            <Card title="Recent activities">
              {activity.length === 0 ? (
                <Empty
                  title="No recorded activity"
                  text="Changes to this client will be listed here."
                />
              ) : (
                <ol className="space-y-4">
                  {activity.slice(0, 8).map((a) => (
                    <li key={a.id} className="border-l-2 border-accent pl-3 text-sm">
                      <p className="font-medium">{a.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {a.detail} · {timeAgo(a.at)}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </Card>
          </div>
        )}
        {tab === "loans" && (
          <Card flush>
            <DataTable
              label="Loans"
              rows={loans}
              rowKey={(l) => l.id}
              emptyTitle="No loans yet"
              emptyText="Applications by this client will be listed here."
              columns={[
                {
                  key: "id",
                  header: "Loan ID",
                  mobile: "title",
                  cell: (l) => <LoanLink id={l.id} />,
                },
                { key: "type", header: "Type", cell: (l) => l.type },
                { key: "amount", header: "Amount", align: "right", cell: (l) => inr(l.amount) },
                { key: "applied", header: "Applied", cell: (l) => fmtDate(l.applicationDate) },
                { key: "paid", header: "Paid", align: "right", cell: (l) => inr(l.paid) },
                {
                  key: "out",
                  header: "Outstanding",
                  align: "right",
                  cell: (l) => inr(l.outstanding),
                },
                {
                  key: "status",
                  header: "Status",
                  mobile: "side",
                  cell: (l) => <Badge>{l.status}</Badge>,
                },
              ]}
            />
          </Card>
        )}
        {tab === "emi" && (
          <Card flush>
            <EmiTable rows={emis} compact />
          </Card>
        )}
        {tab === "payments" && (
          <Card flush>
            <TxnTable rows={txns} compact />
          </Card>
        )}
        {tab === "services" && (
          <Card
            flush
            title="Financial service history"
            action={
              can("services.assign") && (
                <Button size="sm" variant="outline" onClick={() => setDialog("service")}>
                  Assign service
                </Button>
              )
            }
          >
            <DataTable
              label="Services"
              rows={services}
              rowKey={(a) => a.id}
              emptyTitle="No services assigned"
              emptyText="Assigned financial services will be listed here."
              columns={[
                {
                  key: "name",
                  header: "Service",
                  mobile: "title",
                  cell: (a) => (
                    <span className="font-medium">
                      {db.services.find((x) => x.id === a.serviceId)?.name}
                    </span>
                  ),
                },
                { key: "date", header: "Date", cell: (a) => fmtDate(a.date) },
                { key: "notes", header: "Notes", cell: (a) => a.notes || "—" },
                {
                  key: "status",
                  header: "Status",
                  mobile: "side",
                  cell: (a) => <Badge>{a.status}</Badge>,
                },
              ]}
            />
          </Card>
        )}
        {tab === "documents" && (
          <Card
            flush
            title="Uploaded documents"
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
      {dialog === "edit" && <ClientForm client={client} onClose={close} />}
      {dialog === "service" && <AssignmentForm clientId={clientId} onClose={close} />}
      {dialog === "document" && <DocumentForm clientId={clientId} onClose={close} />}
      {dialog === "loan" && (
        <LoanForm
          clientId={clientId}
          onClose={close}
          onSaved={(id) => void go({ to: "/loans/$loanId", params: { loanId: id } })}
        />
      )}
      {dialog === "delete" && (
        <ConfirmDialog
          title={`Delete ${client.name}?`}
          text={`This also deletes ${loans.length} loans, ${txns.length} transactions and ${documents.length} documents, and changes all totals. It cannot be undone.`}
          confirmLabel="Delete client"
          onClose={close}
          onConfirm={() => {
            if (deleteClient(clientId)) {
              toast(`${client.name} deleted.`);
              void go({ to: "/clients" });
            }
          }}
        />
      )}
    </>
  );
}
