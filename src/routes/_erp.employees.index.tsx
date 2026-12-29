import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useErp } from "@/components/erp/context";
import { DataTable, FilterBar, FilterSelect, SearchBox } from "@/components/erp/data-table";
import { EmployeeForm } from "@/components/erp/forms";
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
import { fmtDate, num } from "@/lib/erp/format";
import { deleteEmployee, saveEmployee, toast } from "@/lib/erp/store";
import { DEPARTMENTS, ROLES, type Employee } from "@/lib/erp/types";
import { mergeSearch, pickSearch } from "@/lib/utils";

export const Route = createFileRoute("/_erp/employees/")({
  validateSearch: pickSearch("q", "role", "department", "status", "new"),
  head: () => ({ meta: [{ title: "Employee Management | Dimaji ERP" }] }),
  component: Employees,
});

function Employees() {
  const { db, can, user, model } = useErp();
  const s = Route.useSearch();
  const navigate = Route.useNavigate();
  const set = (patch: typeof s) =>
    void navigate({
      to: ".",
      search: (p) => mergeSearch(p, patch),
      replace: true,
      resetScroll: false,
    });
  const [edit, setEdit] = useState<Employee>();
  const [remove, setRemove] = useState<Employee>();
  const [toggle, setToggle] = useState<Employee>();
  const q = (s.q ?? "").toLowerCase();
  const rows = db.employees.filter(
    (e) =>
      (!s.role || e.role === s.role) &&
      (!s.department || e.department === s.department) &&
      (!s.status || e.status === s.status) &&
      [e.name, e.id, e.email, e.mobile, e.designation].join(" ").toLowerCase().includes(q),
  );
  const editable = (e: Employee) =>
    can("employees.edit") && (user.role === "Super Admin" || e.role !== "Super Admin");
  const clients = (id: string) => db.clients.filter((c) => c.assignedTo === id).length;

  return (
    <>
      <PageHeader
        title="Employee Management"
        description="Staff, their roles and what they can open."
        actions={
          <>
            <Button
              variant="outline"
              icon="download"
              onClick={() =>
                exportCsv(`employees-${model.today}`, [
                  [
                    "Employee ID",
                    "Name",
                    "Email",
                    "Mobile",
                    "Address",
                    "Joined",
                    "Department",
                    "Designation",
                    "Role",
                    "Status",
                  ],
                  ...rows.map((e) => [
                    e.id,
                    e.name,
                    e.email,
                    e.mobile,
                    e.address,
                    e.joiningDate,
                    e.department,
                    e.designation,
                    e.role,
                    e.status,
                  ]),
                ])
              }
            >
              Export CSV
            </Button>
            {can("employees.create") && (
              <Button icon="plus" onClick={() => set({ new: "1" })}>
                Add employee
              </Button>
            )}
          </>
        }
      />
      <StatRow>
        <Stat label="Employees" value={num(db.employees.length)} />
        <Stat
          label="Active"
          value={num(db.employees.filter((e) => e.status === "Active").length)}
        />
        <Stat
          label="Departments"
          value={num(new Set(db.employees.map((e) => e.department)).size)}
        />
      </StatRow>
      <Card flush>
        <FilterBar
          onClear={
            s.q || s.role || s.department || s.status
              ? () => set({ q: "", role: "", department: "", status: "" })
              : undefined
          }
        >
          <SearchBox
            value={s.q ?? ""}
            onChange={(v) => set({ q: v })}
            placeholder="Search name, ID or email"
          />
          <FilterSelect
            label="Role"
            all="All roles"
            value={s.role ?? ""}
            onChange={(v) => set({ role: v })}
            options={toOptions(ROLES)}
          />
          <FilterSelect
            label="Department"
            all="All departments"
            value={s.department ?? ""}
            onChange={(v) => set({ department: v })}
            options={toOptions(DEPARTMENTS)}
          />
          <FilterSelect
            label="Status"
            all="All statuses"
            value={s.status ?? ""}
            onChange={(v) => set({ status: v })}
            options={toOptions(["Active", "Inactive"])}
          />
        </FilterBar>
        <DataTable
          key={JSON.stringify(s)}
          label="Employees"
          rows={rows}
          rowKey={(e) => e.id}
          emptyTitle="No employees found"
          columns={[
            {
              key: "name",
              header: "Employee",
              mobile: "title",
              sort: (e) => e.name,
              cell: (e) => (
                <span className="flex items-center gap-3">
                  <Avatar name={e.name} photo={e.photo} />
                  <span className="min-w-0">
                    <Link
                      to="/employees/$employeeId"
                      params={{ employeeId: e.id }}
                      className="font-medium hover:text-brand hover:underline"
                    >
                      {e.name}
                    </Link>
                    <span className="block text-xs font-normal text-muted-foreground">{e.id}</span>
                  </span>
                </span>
              ),
            },
            {
              key: "designation",
              header: "Designation",
              cell: (e) => e.designation,
              sort: (e) => e.designation,
            },
            {
              key: "department",
              header: "Department",
              cell: (e) => e.department,
              sort: (e) => e.department,
            },
            { key: "role", header: "Role", cell: (e) => e.role, sort: (e) => e.role },
            {
              key: "mobile",
              header: "Mobile",
              cell: (e) => <span className="tabular-nums">{e.mobile}</span>,
            },
            {
              key: "joined",
              header: "Joined",
              cell: (e) => <span className="whitespace-nowrap">{fmtDate(e.joiningDate)}</span>,
              sort: (e) => e.joiningDate,
            },
            {
              key: "status",
              header: "Status",
              mobile: "side",
              cell: (e) => <Badge>{e.status}</Badge>,
              sort: (e) => e.status,
            },
          ]}
          actions={(e) => (
            <>
              <Link
                to="/employees/$employeeId"
                params={{ employeeId: e.id }}
                aria-label={`View ${e.name}`}
                title="View"
                className="inline-flex size-10 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-brand md:size-8"
              >
                <Icon name="eye" className="size-[1.125rem]" />
              </Link>
              {editable(e) && (
                <IconButton icon="edit" label={`Edit ${e.name}`} onClick={() => setEdit(e)} />
              )}
              {editable(e) && e.id !== user.id && (
                <IconButton
                  icon={e.status === "Active" ? "lock" : "check"}
                  label={`${e.status === "Active" ? "Deactivate" : "Reactivate"} ${e.name}`}
                  onClick={() => setToggle(e)}
                />
              )}
              {can("employees.delete") && e.id !== user.id && (
                <IconButton
                  icon="trash"
                  tone="danger"
                  label={`Delete ${e.name}`}
                  onClick={() => setRemove(e)}
                />
              )}
            </>
          )}
        />
      </Card>
      {s.new && can("employees.create") && <EmployeeForm onClose={() => set({ new: "" })} />}
      {edit && <EmployeeForm employee={edit} onClose={() => setEdit(undefined)} />}
      {toggle && (
        <ConfirmDialog
          title={`${toggle.status === "Active" ? "Deactivate" : "Reactivate"} ${toggle.name}?`}
          text={
            toggle.status === "Active"
              ? "They will not be able to log in. Their records and clients stay as they are."
              : "They will be able to log in again."
          }
          confirmLabel={toggle.status === "Active" ? "Deactivate" : "Reactivate"}
          onClose={() => setToggle(undefined)}
          onConfirm={() => {
            const problem = saveEmployee({
              ...toggle,
              status: toggle.status === "Active" ? "Inactive" : "Active",
            });
            toast(problem ?? "Employee status changed.", problem ? "error" : "success");
            setToggle(undefined);
          }}
        />
      )}
      {remove && (
        <ConfirmDialog
          title={`Delete ${remove.name}?`}
          text={`Their ${clients(remove.id)} clients move to the person they report to. This cannot be undone.`}
          confirmLabel="Delete employee"
          onClose={() => setRemove(undefined)}
          onConfirm={() => {
            const problem = deleteEmployee(remove.id);
            toast(problem ?? `${remove.name} deleted.`, problem ? "error" : "success");
            setRemove(undefined);
          }}
        />
      )}
    </>
  );
}
