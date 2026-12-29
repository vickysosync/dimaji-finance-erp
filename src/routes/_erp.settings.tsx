import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useErp } from "@/components/erp/context";
import { isEmail, PermissionGrid, useForm } from "@/components/erp/forms";
import { BrandMark } from "@/components/erp/icons";
import { Button, Card, ConfirmDialog, FileButton, FormGrid, IconButton, Notice, PageHeader, SelectField, Tabs, TextField, toOptions } from "@/components/erp/ui";
import { imageToDataUrl } from "@/lib/erp/files";
import { DEFAULT_ROLE_PERMISSIONS } from "@/lib/erp/permissions";
import { resetDemoData, saveRolePermissions, saveSettings, toast } from "@/lib/erp/store";
import { FREQUENCIES, ROLES, type Frequency, type Role } from "@/lib/erp/types";
import { mergeSearch, pickSearch } from "@/lib/utils";

export const Route = createFileRoute("/_erp/settings")({
  validateSearch: pickSearch("tab"),
  head: () => ({ meta: [{ title: "Settings | Dimaji ERP" }] }),
  component: SettingsPage,
});

function SettingsPage() {
  const { tab = "foundation" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { can } = useErp();
  return (
    <>
      <PageHeader title="Settings" description="Foundation details, loan rules and access." />
      <div className="mb-4">
        <Tabs
          label="Settings"
          value={tab}
          onChange={(t) => void navigate({ to: ".", search: (p) => mergeSearch(p, { tab: t }), replace: true, resetScroll: false })}
          tabs={[
            { key: "foundation", label: "Foundation" },
            { key: "lending", label: "Loans and EMI" },
            { key: "lists", label: "Services and payments" },
            { key: "roles", label: "Roles and permissions" },
            { key: "data", label: "Profile and demo data" },
          ]}
        />
      </div>
      {!can("settings.edit") && <div className="mb-4"><Notice>You can view these settings but not change them.</Notice></div>}
      {tab === "foundation" && <Foundation />}
      {tab === "lending" && <Lending />}
      {tab === "lists" && <Lists />}
      {tab === "roles" && <Roles />}
      {tab === "data" && <DemoData />}
    </>
  );
}

function Foundation() {
  const { db, can } = useErp();
  const s = db.settings;
  const [logo, setLogo] = useState(s.logo);
  const f = useForm({ name: s.name, founder: s.founder, address: s.address, phone: s.phone, whatsapp: s.whatsapp, instagram: s.instagram, email: s.email, hours: s.hours });
  const { v, set, errors } = f;
  const phone = (x: string) => /^\+?[\d\s-]{10,16}$/.test(x);
  return (
    <Card title="Foundation details" hint="Shown in the sidebar, on receipts and on the public page">
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          const ok = f.check([
            ["name", v.name.trim() !== "", "Enter the foundation name."],
            ["address", v.address.trim() !== "", "Enter the address."],
            ["phone", phone(v.phone), "Enter a phone number with its country code."],
            ["whatsapp", phone(v.whatsapp), "Enter a WhatsApp number with its country code."],
            ["instagram", /^[\w.]{1,30}$/.test(v.instagram), "Enter the username only, without @."],
            ["email", isEmail(v.email), "Enter a valid email address."],
          ]);
          if (ok && saveSettings({ ...v, logo }, "Foundation details")) toast("Foundation details saved.");
        }}
      >
        <div className="mb-6 flex flex-wrap items-center gap-4">
          {logo ? <img src={logo} alt="Foundation logo" width={64} height={64} className="size-16 rounded-xl border bg-card object-contain" /> : <BrandMark className="size-16" />}
          <FileButton label="Upload logo" accept="image/*" onFile={(file) => void imageToDataUrl(file, 256, "image/png").then(setLogo).catch((e: Error) => toast(e.message, "error"))} />
          {logo && <Button size="sm" variant="ghost" onClick={() => setLogo("")}>Use default mark</Button>}
        </div>
        <FormGrid>
          <TextField label="Foundation name" required value={v.name} onChange={set("name")} error={errors["name"]} />
          <TextField label="Founder" value={v.founder} onChange={set("founder")} />
          <TextField label="Address" required multiline value={v.address} onChange={set("address")} error={errors["address"]} className="sm:col-span-2" />
          <TextField label="Phone" required type="tel" value={v.phone} onChange={set("phone")} error={errors["phone"]} />
          <TextField label="WhatsApp number" required type="tel" value={v.whatsapp} onChange={set("whatsapp")} error={errors["whatsapp"]} />
          <TextField label="Email" required type="email" value={v.email} onChange={set("email")} error={errors["email"]} />
          <TextField label="Instagram username" required value={v.instagram} onChange={set("instagram")} error={errors["instagram"]} />
          <TextField label="Office hours" value={v.hours} onChange={set("hours")} />
        </FormGrid>
        <Button type="submit" className="mt-5" disabled={!can("settings.edit")}>Save details</Button>
      </form>
    </Card>
  );
}

function Lending() {
  const { db, can } = useErp();
  const s = db.settings;
  const edit = can("settings.edit");
  const [types, setTypes] = useState(s.loanTypes.map((t) => ({ name: t.name, rate: String(t.rate) })));
  const [typeError, setTypeError] = useState("");
  const f = useForm({ processingFeePct: String(s.processingFeePct), defaultFrequency: s.defaultFrequency as string, graceDays: String(s.graceDays), reminderDays: String(s.reminderDays) });
  const { v, set, errors } = f;
  const number = (x: string, max: number) => /^\d+(\.\d+)?$/.test(x) && Number(x) <= max;
  const whole = (x: string, min: number, max: number) => /^\d+$/.test(x) && Number(x) >= min && Number(x) <= max;
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Card title="Loan types and interest rates" hint="The rate is filled in when someone starts an application. Existing loans keep theirs.">
        <div className="space-y-2">
          {types.map((t, i) => (
            <div key={i} className="grid grid-cols-[minmax(0,1fr)_6rem_auto] items-end gap-2">
              <TextField label={`Loan type ${i + 1}`} value={t.name} disabled={!edit} onChange={(name) => setTypes(types.map((x, k) => (k === i ? { ...x, name } : x)))} />
              <TextField label="Rate %" inputMode="decimal" value={t.rate} disabled={!edit} onChange={(rate) => setTypes(types.map((x, k) => (k === i ? { ...x, rate } : x)))} />
              <IconButton icon="trash" tone="danger" label={`Remove ${t.name || "loan type"}`} disabled={!edit} onClick={() => setTypes(types.filter((_, k) => k !== i))} className="mb-0.5" />
            </div>
          ))}
        </div>
        {typeError && <p role="alert" className="mt-2 text-xs text-danger-ink">{typeError}</p>}
        <div className="mt-4 flex gap-2">
          <Button variant="outline" icon="plus" disabled={!edit} onClick={() => setTypes([...types, { name: "", rate: "15" }])}>Add loan type</Button>
          <Button
            disabled={!edit}
            onClick={() => {
              const names = types.map((t) => t.name.trim().toLowerCase());
              const problem = types.length === 0 ? "Keep at least one loan type." : names.includes("") ? "Every loan type needs a name." : new Set(names).size !== names.length ? "Two loan types have the same name." : types.some((t) => !number(t.rate, 60)) ? "Rates must be between 0 and 60." : "";
              setTypeError(problem);
              if (!problem && saveSettings({ loanTypes: types.map((t) => ({ name: t.name.trim(), rate: Number(t.rate) })) }, "Loan types and rates")) toast("Loan types saved.");
            }}
          >
            Save loan types
          </Button>
        </div>
      </Card>
      <Card title="EMI rules" className="self-start" hint="Interest is always charged on the reducing balance.">
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            const ok = f.check([
              ["processingFeePct", number(v.processingFeePct, 10), "Enter 0 to 10."],
              ["graceDays", whole(v.graceDays, 0, 30), "Enter 0 to 30 days."],
              ["reminderDays", whole(v.reminderDays, 1, 60), "Enter 1 to 60 days."],
            ]);
            if (ok && saveSettings({ processingFeePct: Number(v.processingFeePct), defaultFrequency: v.defaultFrequency as Frequency, graceDays: Number(v.graceDays), reminderDays: Number(v.reminderDays) }, "EMI rules")) toast("EMI rules saved.");
          }}
        >
          <FormGrid>
            <SelectField label="Default EMI frequency" value={v.defaultFrequency} onChange={set("defaultFrequency")} options={toOptions(FREQUENCIES)} disabled={!edit} />
            <TextField label="Processing fee (%)" inputMode="decimal" value={v.processingFeePct} onChange={set("processingFeePct")} error={errors["processingFeePct"]} disabled={!edit} />
            <TextField label="Grace period (days)" inputMode="numeric" value={v.graceDays} onChange={set("graceDays")} error={errors["graceDays"]} disabled={!edit} hint="Days after the due date before an EMI counts as overdue." />
            <TextField label="Upcoming EMI window (days)" inputMode="numeric" value={v.reminderDays} onChange={set("reminderDays")} error={errors["reminderDays"]} disabled={!edit} hint="How far ahead reminders and the dashboard look." />
          </FormGrid>
          <Button type="submit" className="mt-5" disabled={!edit}>Save EMI rules</Button>
        </form>
      </Card>
    </div>
  );
}

function ListEditor({ title, hint, word, values, locked = [], onSave }: { title: string; hint: string; word: string; values: string[]; locked?: string[]; onSave: (v: string[]) => boolean }) {
  const { can } = useErp();
  const edit = can("settings.edit");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  return (
    <Card title={title} hint={hint} className="self-start">
      <ul className="divide-y rounded-lg border">
        {values.map((x) => (
          <li key={x} className="flex min-h-11 items-center justify-between gap-2 py-1 pr-1.5 pl-3.5 text-sm">
            {x}
            {edit && !locked.includes(x) && values.length > 1 && (
              <IconButton icon="trash" tone="danger" label={`Remove ${x}`} onClick={() => { if (onSave(values.filter((v) => v !== x))) toast(`${x} removed.`); }} />
            )}
          </li>
        ))}
      </ul>
      {edit && (
        <form
          className="mt-4 flex items-start gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const value = text.trim();
            if (!value) return setError(`Enter a ${word}.`);
            if (values.some((v) => v.toLowerCase() === value.toLowerCase())) return setError("This is already in the list.");
            if (onSave([...values, value])) {
              toast(`${value} added.`);
              setText("");
            }
          }}
        >
          <TextField label={`New ${word}`} value={text} onChange={(v) => { setText(v); setError(""); }} error={error || undefined} className="flex-1" />
          <Button type="submit" variant="outline" className="mt-[1.625rem]">Add</Button>
        </form>
      )}
    </Card>
  );
}

function Lists() {
  const { db } = useErp();
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <ListEditor title="Financial service categories" hint="Offered when adding a service. Services already saved keep their category." word="category" values={db.settings.serviceCategories} onSave={(serviceCategories) => saveSettings({ serviceCategories }, "Service categories")} />
      <ListEditor title="Payment methods" hint="Cash goes to the cash balance, everything else to the bank balance." word="payment method" locked={["Cash"]} values={db.settings.paymentMethods} onSave={(paymentMethods) => saveSettings({ paymentMethods }, "Payment methods")} />
    </div>
  );
}

function Roles() {
  const { db, can } = useErp();
  const [role, setRole] = useState<Role>("Admin");
  const edit = can("employees.permissions");
  return (
    <Card title="Roles and permissions" hint={edit ? "Changes apply at once to everyone with the role." : "Only a Super Admin can change role permissions."}>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <SelectField label="Role" value={role} onChange={(r) => setRole(r as Role)} options={ROLES.map((r) => ({ value: r, label: r, hint: `${db.employees.filter((e) => e.role === r).length} employees` }))} className="w-full sm:w-64" />
        {edit && role !== "Super Admin" && (
          <Button variant="outline" onClick={() => { if (saveRolePermissions(role, DEFAULT_ROLE_PERMISSIONS[role])) toast(`${role} permissions are back to standard.`); }}>Restore standard</Button>
        )}
      </div>
      {role === "Super Admin" ? (
        <Notice>Super Admins always have full access, so nobody can be locked out of the ERP.</Notice>
      ) : (
        <PermissionGrid value={db.rolePermissions[role]} disabled={!edit} onChange={(p) => saveRolePermissions(role, p)} />
      )}
    </Card>
  );
}

function DemoData() {
  const { can } = useErp();
  const [ask, setAsk] = useState(false);
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card title="Profile settings" hint="Your name, photo and demo password" className="self-start">
        <Link to="/profile" className="text-sm font-medium text-brand hover:underline">Open profile settings</Link>
      </Card>
      <Card title="Demo data" hint="Everything is kept in this browser only" className="self-start">
        <p className="mb-4 text-sm text-muted-foreground">Start again with the original sample clients, loans and accounts, dated around today.</p>
        <Button variant="danger" disabled={!can("settings.edit")} onClick={() => setAsk(true)}>Reset demo data</Button>
      </Card>
      {ask && (
        <ConfirmDialog
          title="Reset all demo data?"
          text="Every change made in this browser is lost, including clients, payments, employees and settings."
          confirmLabel="Reset demo data"
          onClose={() => setAsk(false)}
          onConfirm={() => {
            if (resetDemoData()) toast("Demo data restored.");
            setAsk(false);
          }}
        />
      )}
    </div>
  );
}
