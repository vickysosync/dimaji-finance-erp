import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useErp } from "@/components/erp/context";
import { isMobile, useForm } from "@/components/erp/forms";
import { Avatar, Button, Card, Details, FileButton, FormGrid, PageHeader, TextField } from "@/components/erp/ui";
import { imageToDataUrl } from "@/lib/erp/files";
import { fmtDate } from "@/lib/erp/format";
import { saveProfile, toast } from "@/lib/erp/store";

export const Route = createFileRoute("/_erp/profile")({
  head: () => ({ meta: [{ title: "Profile settings | Dimaji ERP" }] }),
  component: Profile,
});

function Profile() {
  const { user, db } = useErp();
  const [photo, setPhoto] = useState(user.photo);
  const f = useForm({ name: user.name, mobile: user.mobile, address: user.address, current: "", password: "" });
  const { v, set, setV, errors } = f;
  const save = () => {
    const ok = f.check([
      ["name", v.name.trim().length > 2, "Enter your full name."],
      ["mobile", isMobile(v.mobile), "Enter a 10-digit mobile number."],
      ["current", !v.password || v.current === user.password, "Current password is incorrect."],
      ["password", !v.password || v.password.length >= 8, "Use at least 8 characters."],
    ]);
    if (!ok) return;
    saveProfile({ name: v.name.trim(), mobile: v.mobile, address: v.address, photo, password: v.password || user.password });
    setV({ ...v, current: "", password: "" });
    toast("Profile saved.");
  };
  return (
    <>
      <PageHeader title="Profile settings" description="Your own details, photo and demo password." />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card>
          <form noValidate onSubmit={(e) => { e.preventDefault(); save(); }}>
            <div className="mb-6 flex items-center gap-4">
              <Avatar name={v.name} photo={photo} className="size-16 text-lg" />
              <FileButton label="Change photo" accept="image/*" onFile={(file) => void imageToDataUrl(file, 200).then(setPhoto).catch((e: Error) => toast(e.message, "error"))} />
              {photo && <Button size="sm" variant="ghost" onClick={() => setPhoto("")}>Remove</Button>}
            </div>
            <FormGrid>
              <TextField label="Full name" required value={v.name} onChange={set("name")} error={errors["name"]} />
              <TextField label="Mobile number" required type="tel" maxLength={14} value={v.mobile} onChange={set("mobile")} error={errors["mobile"]} />
              <TextField label="Address" multiline value={v.address} onChange={set("address")} className="sm:col-span-2" />
              <TextField label="Current password" type="password" autoComplete="current-password" value={v.current} onChange={set("current")} error={errors["current"]} hint="Only needed to change the password." />
              <TextField label="New password" type="password" autoComplete="new-password" value={v.password} onChange={set("password")} error={errors["password"]} hint="Kept in this browser. Do not use a real password." />
            </FormGrid>
            <Button type="submit" className="mt-5">Save profile</Button>
          </form>
        </Card>
        <Card title="Your account" className="self-start">
          <Details
            items={[
              ["Employee ID", user.id],
              ["Role", user.role],
              ["Email", user.email],
              ["Designation", user.designation],
              ["Department", user.department],
              ["Joined", fmtDate(user.joiningDate)],
              ["Reports to", db.employees.find((e) => e.id === user.reportsTo)?.name],
            ]}
          />
        </Card>
      </div>
    </>
  );
}
