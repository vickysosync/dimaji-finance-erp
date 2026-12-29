import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { BrandMark, Icon } from "@/components/erp/icons";
import { isEmail, useForm } from "@/components/erp/forms";
import { Button, Checkbox, IconButton, TextField } from "@/components/erp/ui";
import { permissionForPath, permissionsFor } from "@/lib/erp/permissions";
import { DEFAULT_SETTINGS } from "@/lib/erp/seed";
import { currentUser, login, rememberedEmail, useSnapshot } from "@/lib/erp/store";

/* Accounts of the demo book. They hold sample data only. */
const DEMO = [
  { role: "Super Admin", email: "superadmin@dimaji.com", password: "Super@123" },
  { role: "Admin", email: "admin@dimaji.com", password: "Admin@123" },
  { role: "Manager", email: "manager@dimaji.com", password: "Manager@123" },
  { role: "Accountant", email: "accountant@dimaji.com", password: "Accountant@123" },
  { role: "Employee", email: "employee@dimaji.com", password: "Employee@123" },
];

export function LoginScreen({ next }: { next?: string | undefined }) {
  const snapshot = useSnapshot();
  const navigate = useNavigate();
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(true);
  const [failure, setFailure] = useState("");
  const f = useForm({ email: "", password: "" });
  const { v, set, setV, errors } = f;
  const settings = snapshot?.db.settings ?? DEFAULT_SETTINGS;
  const user = snapshot ? currentUser(snapshot) : undefined;

  const loaded = useRef(false);
  useEffect(() => {
    if (loaded.current) return;
    loaded.current = true;
    const email = rememberedEmail();
    if (email) setV((x) => (x.email ? x : { ...x, email }));
  }, [setV]);

  // Runs after a successful login, and for people who are already signed in.
  useEffect(() => {
    if (!user || !snapshot) return;
    const needed = next ? permissionForPath(next) : undefined;
    const open =
      next?.startsWith("/") &&
      !next.startsWith("//") &&
      !next.startsWith("/login") &&
      (!needed || permissionsFor(user, snapshot.db.rolePermissions).has(needed));
    void navigate({ to: open && next ? next : "/dashboard", replace: true });
  }, [user, snapshot, next, navigate]);

  const fill = (d: (typeof DEMO)[number]) => {
    setV({ email: d.email, password: d.password });
    f.setErrors({});
    setFailure("");
  };

  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1fr)]">
      <aside className="flex flex-col justify-between gap-10 bg-primary px-5 py-6 text-primary-foreground lg:p-12">
        <div className="flex items-center gap-3">
          {settings.logo ? (
            <img
              src={settings.logo}
              alt=""
              width={40}
              height={40}
              className="size-10 rounded-lg bg-card object-contain"
            />
          ) : (
            <BrandMark className="size-10" />
          )}
          <div className="min-w-0">
            <span className="block font-semibold">{settings.name}</span>
            <span className="block text-xs text-sidebar-foreground">
              Founder: {settings.founder} · Kolhapur
            </span>
          </div>
        </div>
        <div className="hidden max-w-md lg:block">
          <h2 className="text-3xl leading-tight font-semibold tracking-tight">
            Every loan, EMI and receipt in one place.
          </h2>
          <ul className="mt-8 space-y-4 text-sm text-sidebar-foreground">
            {[
              "EMI schedules and balances update with each payment",
              "Cash, bank, income and expenses stay in step",
              "Each role sees only the work assigned to it",
            ].map((x) => (
              <li key={x} className="flex gap-3">
                <Icon name="check" className="mt-0.5 size-4 text-accent" />
                {x}
              </li>
            ))}
          </ul>
        </div>
        <div className="hidden space-y-1 text-xs text-sidebar-foreground lg:block">
          <p>Demo with sample data. Everything stays in this browser.</p>
          <p className="text-sidebar-foreground/80">Designed and development by SOSynch Ai Tech</p>
        </div>
      </aside>
      <main className="flex items-start justify-center px-5 py-8 lg:items-center lg:py-12">
        <div className="w-full max-w-md">
          <h1 className="text-2xl font-semibold tracking-tight">Log in to the ERP</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Use a demo account below, or your own.
          </p>
          <form
            noValidate
            className="mt-6 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const ok = f.check([
                ["email", v.email.trim() !== "", "Enter your email."],
                ["email", isEmail(v.email.trim()), "Enter a valid email address."],
                ["password", v.password !== "", "Enter your password."],
              ]);
              if (ok) setFailure(login(v.email, v.password, remember) ?? "");
            }}
          >
            <TextField
              label="Email"
              required
              type="email"
              autoComplete="username"
              value={v.email}
              onChange={set("email")}
              error={errors["email"]}
            />
            <TextField
              label="Password"
              required
              type={show ? "text" : "password"}
              autoComplete="current-password"
              value={v.password}
              onChange={set("password")}
              error={errors["password"]}
              suffix={
                <IconButton
                  icon={show ? "eye-off" : "eye"}
                  label={show ? "Hide password" : "Show password"}
                  onClick={() => setShow(!show)}
                />
              }
            />
            <Checkbox label="Remember me" checked={remember} onChange={setRemember} />
            {failure && (
              <p
                role="alert"
                className="rounded-lg bg-danger/10 px-3.5 py-2.5 text-sm text-danger-ink"
              >
                {failure}
              </p>
            )}
            <Button type="submit" className="w-full" disabled={!snapshot}>
              Log in
            </Button>
          </form>
          <section aria-label="Demo accounts" className="mt-8">
            <h2 className="mb-2 text-sm font-semibold">Demo accounts</h2>
            <ul className="divide-y rounded-xl border bg-card">
              {DEMO.map((d) => (
                <li key={d.role} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                  <div className="min-w-0 text-sm">
                    <p className="font-medium">{d.role}</p>
                    <p className="text-xs break-all text-muted-foreground">
                      {d.email}
                      <br />
                      {d.password}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    aria-label={`Auto-fill ${d.role} credentials`}
                    onClick={() => fill(d)}
                  >
                    Auto-fill
                  </Button>
                </li>
              ))}
            </ul>
          </section>
          <p className="mt-6 text-xs text-muted-foreground lg:hidden">
            Designed and development by SOSynch Ai Tech
          </p>
        </div>
      </main>
    </div>
  );
}
