import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ClientLink, useErp } from "@/components/erp/context";
import { DataTable, FilterBar, FilterSelect, SearchBox } from "@/components/erp/data-table";
import { AssignmentForm, ASSIGNMENT_STATUSES, isAmount, useForm } from "@/components/erp/forms";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Details,
  Empty,
  FormGrid,
  FormModal,
  IconButton,
  Modal,
  PageHeader,
  SelectField,
  Tabs,
  TextField,
  toOptions,
} from "@/components/erp/ui";
import { fmtDate, inr } from "@/lib/erp/format";
import { deleteAssignment, deleteService, saveService, toast } from "@/lib/erp/store";
import type { Assignment, Service } from "@/lib/erp/types";
import { mergeSearch, pickSearch } from "@/lib/utils";

export const Route = createFileRoute("/_erp/services")({
  validateSearch: pickSearch("tab", "q", "status", "service"),
  head: () => ({ meta: [{ title: "Financial Services | Dimaji ERP" }] }),
  component: Services,
});

function ServiceForm({ service, onClose }: { service?: Service; onClose: () => void }) {
  const { db } = useErp();
  const f = useForm({
    name: service?.name ?? "",
    category: service?.category ?? "",
    description: service?.description ?? "",
    eligibility: service?.eligibility ?? "",
    maxAmount: service ? String(service.maxAmount) : "",
    status: service?.status ?? "Active",
  });
  const { v, set, errors } = f;
  return (
    <FormModal
      title={service ? "Edit service" : "Add financial service"}
      submitLabel={service ? "Save changes" : "Add service"}
      onClose={onClose}
      onSubmit={() => {
        const ok = f.check([
          ["name", v.name.trim() !== "", "Enter a service name."],
          ["category", v.category !== "", "Choose a category."],
          ["description", v.description.trim() !== "", "Describe the service."],
          ["eligibility", v.eligibility.trim() !== "", "Enter who can apply."],
          ["maxAmount", isAmount(v.maxAmount), "Enter the limit in rupees."],
        ]);
        if (
          ok &&
          saveService({
            ...v,
            id: service?.id ?? "",
            maxAmount: Number(v.maxAmount),
            status: v.status as Service["status"],
          })
        ) {
          toast(service ? "Service saved." : "Service added.");
          onClose();
        }
      }}
    >
      <FormGrid>
        <TextField
          label="Service name"
          required
          value={v.name}
          onChange={set("name")}
          error={errors["name"]}
          className="sm:col-span-2"
        />
        <SelectField
          label="Category"
          required
          value={v.category}
          onChange={set("category")}
          options={toOptions([
            ...new Set([...db.settings.serviceCategories, ...(service ? [service.category] : [])]),
          ])}
          error={errors["category"]}
        />
        <SelectField
          label="Status"
          value={v.status}
          onChange={set("status")}
          options={toOptions(["Active", "Inactive"])}
        />
        <TextField
          label="Description"
          required
          multiline
          value={v.description}
          onChange={set("description")}
          error={errors["description"]}
          className="sm:col-span-2"
        />
        <TextField
          label="Eligibility"
          required
          multiline
          value={v.eligibility}
          onChange={set("eligibility")}
          error={errors["eligibility"]}
          className="sm:col-span-2"
        />
        <TextField
          label="Maximum amount (₹)"
          required
          inputMode="numeric"
          value={v.maxAmount}
          onChange={set("maxAmount")}
          error={errors["maxAmount"]}
        />
      </FormGrid>
    </FormModal>
  );
}

function Services() {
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
  const [form, setForm] = useState<{ service?: Service }>();
  const [view, setView] = useState<Service>();
  const [remove, setRemove] = useState<Service>();
  const [assign, setAssign] = useState<{ assignment?: Assignment; serviceId?: string }>();
  const [unassign, setUnassign] = useState<Assignment>();
  const tab = s.tab === "assigned" ? "assigned" : "services";
  const q = (s.q ?? "").toLowerCase();
  const assignments = db.assignments.filter((a) => model.clientById.has(a.clientId));
  const nameOf = (id: string) => db.services.find((x) => x.id === id)?.name ?? "";
  const services = db.services.filter(
    (x) =>
      `${x.name} ${x.category} ${x.description}`.toLowerCase().includes(q) &&
      (!s.status || x.status === s.status),
  );
  const assigned = assignments.filter(
    (a) =>
      (!s.status || a.status === s.status) &&
      (!s.service || a.serviceId === s.service) &&
      `${model.clientById.get(a.clientId)?.name} ${nameOf(a.serviceId)}`.toLowerCase().includes(q),
  );
  const using = (id: string) => assignments.filter((a) => a.serviceId === id);

  return (
    <>
      <PageHeader
        title="Financial Services"
        description="What the foundation offers, and which clients use it."
        actions={
          <>
            {can("services.assign") && (
              <Button variant="outline" onClick={() => setAssign({})}>
                Assign to client
              </Button>
            )}
            {can("services.create") && (
              <Button icon="plus" onClick={() => setForm({})}>
                Add service
              </Button>
            )}
          </>
        }
      />
      <Card flush>
        <div className="px-4 pt-1 md:px-5">
          <Tabs
            label="Services"
            value={tab}
            onChange={(t) =>
              set({ tab: t === "services" ? "" : t, status: "", service: "", q: "" })
            }
            tabs={[
              { key: "services", label: "Services", count: db.services.length },
              { key: "assigned", label: "Assigned to clients", count: assignments.length },
            ]}
          />
        </div>
        <FilterBar
          onClear={
            s.q || s.status || s.service ? () => set({ q: "", status: "", service: "" }) : undefined
          }
        >
          <SearchBox
            value={s.q ?? ""}
            onChange={(v) => set({ q: v })}
            placeholder={tab === "services" ? "Search services" : "Search client or service"}
          />
          <FilterSelect
            label="Status"
            all="All statuses"
            value={s.status ?? ""}
            onChange={(v) => set({ status: v })}
            options={toOptions(tab === "services" ? ["Active", "Inactive"] : ASSIGNMENT_STATUSES)}
          />
          {tab === "assigned" && (
            <FilterSelect
              label="Service"
              all="All services"
              value={s.service ?? ""}
              onChange={(v) => set({ service: v })}
              options={db.services.map((x) => ({ value: x.id, label: x.name }))}
            />
          )}
        </FilterBar>
        {tab === "services" ? (
          services.length === 0 ? (
            <Empty title="No services found" text="Try another search." />
          ) : (
            <ul className="divide-y border-t">
              {services.map((x) => (
                <li
                  key={x.id}
                  className="grid gap-3 px-4 py-4 md:grid-cols-[minmax(0,1fr)_auto] md:px-5"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-semibold">{x.name}</h2>
                      <Badge>{x.status}</Badge>
                    </div>
                    <p className="mt-1 max-w-3xl text-sm text-muted-foreground">{x.description}</p>
                    <p className="mt-2 text-[0.8125rem] text-muted-foreground">
                      Up to <span className="font-medium text-foreground">{inr(x.maxAmount)}</span>{" "}
                      · {using(x.id).length} clients
                    </p>
                  </div>
                  <div className="-ml-2 flex items-center gap-0.5 md:ml-0">
                    {can("services.assign") && x.status === "Active" && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="mr-1"
                        onClick={() => setAssign({ serviceId: x.id })}
                      >
                        Assign
                      </Button>
                    )}
                    <IconButton icon="eye" label={`View ${x.name}`} onClick={() => setView(x)} />
                    {can("services.edit") && (
                      <IconButton
                        icon="edit"
                        label={`Edit ${x.name}`}
                        onClick={() => setForm({ service: x })}
                      />
                    )}
                    {can("services.delete") && (
                      <IconButton
                        icon="trash"
                        tone="danger"
                        label={`Delete ${x.name}`}
                        onClick={() => setRemove(x)}
                      />
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )
        ) : (
          <DataTable
            key={JSON.stringify(s)}
            label="Assigned services"
            rows={assigned}
            rowKey={(a) => a.id}
            emptyTitle="No assigned services"
            columns={[
              {
                key: "client",
                header: "Client",
                mobile: "title",
                cell: (a) => <ClientLink id={a.clientId} />,
              },
              {
                key: "service",
                header: "Service",
                cell: (a) => nameOf(a.serviceId),
                sort: (a) => nameOf(a.serviceId),
              },
              { key: "date", header: "Date", cell: (a) => fmtDate(a.date), sort: (a) => a.date },
              { key: "notes", header: "Notes", cell: (a) => a.notes || "—" },
              {
                key: "status",
                header: "Status",
                mobile: "side",
                cell: (a) => <Badge>{a.status}</Badge>,
                sort: (a) => a.status,
              },
            ]}
            {...(can("services.assign")
              ? {
                  actions: (a: Assignment) => (
                    <>
                      <IconButton
                        icon="edit"
                        label={`Update ${a.id}`}
                        onClick={() => setAssign({ assignment: a })}
                      />
                      <IconButton
                        icon="trash"
                        tone="danger"
                        label={`Remove ${a.id}`}
                        onClick={() => setUnassign(a)}
                      />
                    </>
                  ),
                }
              : {})}
          />
        )}
      </Card>
      {form && <ServiceForm {...form} onClose={() => setForm(undefined)} />}
      {assign && <AssignmentForm {...assign} onClose={() => setAssign(undefined)} />}
      {view && (
        <Modal title={view.name} description={view.id} onClose={() => setView(undefined)}>
          <p className="mb-5 text-sm leading-relaxed">{view.description}</p>
          <Details
            items={[
              ["Category", view.category],
              ["Status", <Badge key="s">{view.status}</Badge>],
              ["Eligibility", view.eligibility],
              ["Maximum amount", inr(view.maxAmount)],
            ]}
          />
          <h3 className="mt-6 mb-2 text-sm font-semibold">Clients using this service</h3>
          {using(view.id).length === 0 ? (
            <Empty title="No clients yet" />
          ) : (
            <ul className="divide-y rounded-lg border">
              {using(view.id).map((a) => (
                <li
                  key={a.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
                >
                  <ClientLink id={a.clientId} />
                  <Badge>{a.status}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Modal>
      )}
      {remove && (
        <ConfirmDialog
          title={`Delete ${remove.name}?`}
          text={`It is removed from ${db.assignments.filter((a) => a.serviceId === remove.id).length} clients and from the public page. Loans are not affected.`}
          confirmLabel="Delete service"
          onClose={() => setRemove(undefined)}
          onConfirm={() => {
            if (deleteService(remove.id)) toast("Service deleted.");
            setRemove(undefined);
          }}
        />
      )}
      {unassign && (
        <ConfirmDialog
          title="Remove this service from the client?"
          text={`${nameOf(unassign.serviceId)}, ${model.clientById.get(unassign.clientId)?.name ?? ""}`}
          confirmLabel="Remove"
          onClose={() => setUnassign(undefined)}
          onConfirm={() => {
            if (deleteAssignment(unassign.id)) toast("Service removed from the client.");
            setUnassign(undefined);
          }}
        />
      )}
    </>
  );
}
