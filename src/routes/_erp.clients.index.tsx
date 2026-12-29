import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ClientLink, useErp } from "@/components/erp/context";
import { DataTable, FilterBar, FilterSelect, SearchBox } from "@/components/erp/data-table";
import { ClientForm } from "@/components/erp/forms";
import { Icon } from "@/components/erp/icons";
import {
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  IconButton,
  PageHeader,
  Stat,
  StatRow,
  toOptions,
} from "@/components/erp/ui";
import { exportCsv } from "@/lib/erp/files";
import { fmtDate, inr, monthKey, num } from "@/lib/erp/format";
import { deleteClient, toast } from "@/lib/erp/store";
import type { Client } from "@/lib/erp/types";
import { mergeSearch, pickSearch } from "@/lib/utils";

export const Route = createFileRoute("/_erp/clients/")({
  validateSearch: pickSearch("q", "status", "city", "new"),
  head: () => ({ meta: [{ title: "Clients | Dimaji ERP" }] }),
  component: Clients,
});

function Clients() {
  const { model, can, db } = useErp();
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
  const [edit, setEdit] = useState<Client>();
  const [remove, setRemove] = useState<Client>();

  const q = (s.q ?? "").toLowerCase();
  const rows = model.clients
    .filter(
      (c) =>
        (!s.status || c.status === s.status) &&
        (!s.city || c.city === s.city) &&
        [c.name, c.id, c.mobile, c.email, c.occupation, c.city].join(" ").toLowerCase().includes(q),
    )
    .sort((a, b) => b.id.localeCompare(a.id, undefined, { numeric: true }));
  const balance = new Map<string, number>();
  for (const l of model.loans)
    balance.set(l.clientId, (balance.get(l.clientId) ?? 0) + l.outstanding);
  const staff = (id: string) => db.employees.find((e) => e.id === id)?.name ?? "Unassigned";
  const month = monthKey(model.today);
  const linked = (id: string) => ({
    loans: model.loans.filter((l) => l.clientId === id).length,
    txns: model.txns.filter((t) => t.clientId === id).length,
  });

  return (
    <>
      <PageHeader
        title="Clients"
        description={
          can("clients.all")
            ? "Everyone registered with the foundation."
            : "Clients assigned to you or your team."
        }
        actions={
          <>
            <Button
              variant="outline"
              icon="download"
              onClick={() =>
                exportCsv(`clients-${model.today}`, [
                  [
                    "Client ID",
                    "Name",
                    "Father's / Husband's name",
                    "Mobile",
                    "Alternate mobile",
                    "Email",
                    "Date of birth",
                    "Gender",
                    "Address",
                    "City",
                    "District",
                    "State",
                    "PIN",
                    "Occupation",
                    "Monthly income",
                    "Registered",
                    "Status",
                    "Assigned to",
                    "Outstanding",
                  ],
                  ...rows.map((c) => [
                    c.id,
                    c.name,
                    c.guardian,
                    c.mobile,
                    c.altMobile,
                    c.email,
                    c.dob,
                    c.gender,
                    c.address,
                    c.city,
                    c.district,
                    c.state,
                    c.pin,
                    c.occupation,
                    c.income,
                    c.regDate,
                    c.status,
                    staff(c.assignedTo),
                    balance.get(c.id) ?? 0,
                  ]),
                ])
              }
            >
              Export CSV
            </Button>
            {can("clients.create") && (
              <Button icon="plus" onClick={() => set({ new: "1" })}>
                Register client
              </Button>
            )}
          </>
        }
      />
      <StatRow>
        <Stat label="Registered" value={num(model.clients.length)} />
        <Stat
          label="Active"
          value={num(model.clients.filter((c) => c.status === "Active").length)}
        />
        <Stat
          label="New this month"
          value={num(model.clients.filter((c) => monthKey(c.regDate) === month).length)}
        />
        <Stat
          label="With a balance"
          value={num([...balance.values()].filter((b) => b > 0).length)}
        />
      </StatRow>
      <Card flush>
        <FilterBar
          onClear={
            s.q || s.status || s.city ? () => set({ q: "", status: "", city: "" }) : undefined
          }
        >
          <SearchBox
            value={s.q ?? ""}
            onChange={(v) => set({ q: v })}
            placeholder="Search name, ID or mobile"
          />
          <FilterSelect
            label="Status"
            all="All statuses"
            value={s.status ?? ""}
            onChange={(v) => set({ status: v })}
            options={toOptions(["Active", "Inactive", "Suspended"])}
          />
          <FilterSelect
            label="City"
            all="All cities"
            value={s.city ?? ""}
            onChange={(v) => set({ city: v })}
            options={toOptions([...new Set(model.clients.map((c) => c.city))].sort())}
          />
        </FilterBar>
        <DataTable
          key={JSON.stringify(s)}
          label="Clients"
          rows={rows}
          rowKey={(c) => c.id}
          columns={[
            {
              key: "name",
              header: "Client",
              mobile: "title",
              sort: (c) => c.name,
              cell: (c) => (
                <span className="flex items-center gap-3">
                  <Avatar name={c.name} photo={c.photo} />
                  <span className="min-w-0">
                    <ClientLink id={c.id} />
                    <span className="block text-xs font-normal text-muted-foreground">{c.id}</span>
                  </span>
                </span>
              ),
            },
            {
              key: "mobile",
              header: "Mobile",
              cell: (c) => <span className="tabular-nums">{c.mobile}</span>,
            },
            { key: "city", header: "City", cell: (c) => c.city, sort: (c) => c.city },
            {
              key: "reg",
              header: "Registered",
              cell: (c) => fmtDate(c.regDate),
              sort: (c) => c.regDate,
            },
            {
              key: "balance",
              header: "Outstanding",
              align: "right",
              cell: (c) => inr(balance.get(c.id) ?? 0),
              sort: (c) => balance.get(c.id) ?? 0,
            },
            {
              key: "status",
              header: "Status",
              mobile: "side",
              cell: (c) => <Badge>{c.status}</Badge>,
              sort: (c) => c.status,
            },
          ]}
          actions={(c) => (
            <>
              <Link
                to="/clients/$clientId"
                params={{ clientId: c.id }}
                aria-label={`View ${c.name}`}
                title="View"
                className="inline-flex size-10 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-brand md:size-8"
              >
                <Icon name="eye" className="size-[1.125rem]" />
              </Link>
              {can("clients.edit") && (
                <IconButton icon="edit" label={`Edit ${c.name}`} onClick={() => setEdit(c)} />
              )}
              {can("clients.delete") && (
                <IconButton
                  icon="trash"
                  tone="danger"
                  label={`Delete ${c.name}`}
                  onClick={() => setRemove(c)}
                />
              )}
            </>
          )}
        />
      </Card>
      {s.new && can("clients.create") && (
        <ClientForm
          onClose={() => set({ new: "" })}
          onSaved={(id) => void go({ to: "/clients/$clientId", params: { clientId: id } })}
        />
      )}
      {edit && <ClientForm client={edit} onClose={() => setEdit(undefined)} />}
      {remove && (
        <ConfirmDialog
          title={`Delete ${remove.name}?`}
          text={`This also deletes ${linked(remove.id).loans} loans, ${linked(remove.id).txns} transactions and their documents, and changes all totals. It cannot be undone.`}
          confirmLabel="Delete client"
          onClose={() => setRemove(undefined)}
          onConfirm={() => {
            if (deleteClient(remove.id)) toast(`${remove.name} deleted.`);
            setRemove(undefined);
          }}
        />
      )}
    </>
  );
}
