import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ClientLink, useErp } from "@/components/erp/context";
import { EmployeeForm, PermissionGrid } from "@/components/erp/forms";
import { Avatar, Badge, Button, Card, Details, Empty, Notice, Stat, StatRow } from "@/components/erp/ui";
import { isCollection, total } from "@/lib/erp/calc";
import { fmtDate, inr, num, timeAgo } from "@/lib/erp/format";
import { permissionsFor } from "@/lib/erp/permissions";

export const Route = createFileRoute("/_erp/employees/$employeeId")({
  head: () => ({ meta: [{ title: "Employee profile | Dimaji ERP" }] }),
  component: EmployeeProfile,
});

function EmployeeProfile() {
  const { employeeId } = Route.useParams();
  const { db, model, can, user } = useErp();
  const [edit, setEdit] = useState(false);
  const e = db.employees.find((x) => x.id === employeeId);
  if (!e)
    return (
      <Card>
        <Empty title="Employee not found" text="This employee record was deleted." action={<Link to="/employees" className="font-medium text-brand underline">Back to employees</Link>} />
      </Card>
    );
  const clients = model.clients.filter((c) => c.assignedTo === e.id);
  const receipts = model.txns.filter((t) => isCollection(t) && t.createdBy === e.id);
  const activity = db.activities.filter((a) => a.userId === e.id);
  const editable = can("employees.edit") && (user.role === "Super Admin" || e.role !== "Super Admin");
  return (
    <>
      <Link to="/employees" className="mb-3 inline-block text-[0.8125rem] font-medium text-brand hover:underline">← All employees</Link>
      <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar name={e.name} photo={e.photo} className="size-14 text-lg" />
          <div className="min-w-0">
            <h1 className="text-xl font-semibold tracking-tight md:text-2xl">{e.name}</h1>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              {e.id} · {e.designation} <Badge>{e.status}</Badge>
            </p>
          </div>
        </div>
        {editable && <Button icon="edit" variant="outline" onClick={() => setEdit(true)}>Edit employee</Button>}
      </div>
      <StatRow>
        <Stat label="Assigned clients" value={num(clients.length)} />
        <Stat label="Payments collected" value={num(receipts.length)} />
        <Stat label="Amount collected" value={inr(total(receipts, (t) => t.amount))} />
      </StatRow>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <Card title="Employee details">
            <Details
              items={[
                ["Email", e.email],
                ["Mobile", e.mobile],
                ["Address", e.address],
                ["Joining date", fmtDate(e.joiningDate)],
                ["Department", e.department],
                ["Designation", e.designation],
                ["Role", e.role],
                ["Reports to", db.employees.find((x) => x.id === e.reportsTo)?.name],
              ]}
            />
          </Card>
          <Card title="Access permissions" hint={e.permissions ? "Set for this employee only" : `Standard permissions of the ${e.role} role`}>
            {e.role === "Super Admin" ? <Notice>Super Admins have full access to every module.</Notice> : <PermissionGrid disabled value={[...permissionsFor(e, db.rolePermissions)]} onChange={() => {}} />}
          </Card>
        </div>
        <div className="space-y-4">
          <Card title="Activity history">
            {activity.length === 0 ? (
              <Empty title="No activity yet" />
            ) : (
              <ol className="space-y-4">
                {activity.slice(0, 15).map((a) => (
                  <li key={a.id} className="border-l-2 border-accent pl-3 text-sm">
                    <p className="font-medium">{a.title}</p>
                    <p className="text-xs text-muted-foreground">{a.detail} · {timeAgo(a.at)}</p>
                  </li>
                ))}
              </ol>
            )}
          </Card>
          <Card title="Assigned clients">
            {clients.length === 0 ? (
              <Empty title="No clients assigned" />
            ) : (
              <ul className="space-y-2 text-sm">
                {clients.map((c) => (
                  <li key={c.id} className="flex justify-between gap-3"><ClientLink id={c.id} /><span className="text-muted-foreground">{c.city}</span></li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
      {edit && <EmployeeForm employee={e} onClose={() => setEdit(false)} />}
    </>
  );
}
