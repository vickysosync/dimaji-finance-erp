import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import { fmtDate, inr, timeAgo } from "@/lib/erp/format";
import { buildNotifications } from "@/lib/erp/notifications";
import { logout, markRead } from "@/lib/erp/store";
import { useErp } from "./context";
import { BrandMark, Icon, type IconName } from "./icons";
import { Avatar, IconButton } from "./ui";

export const NAV = [
  {
    group: "Overview",
    items: [{ to: "/dashboard", label: "Dashboard", short: "Home", icon: "dashboard" }],
  },
  {
    group: "Lending",
    items: [
      { to: "/clients", label: "Clients", short: "Clients", icon: "clients" },
      { to: "/loans", label: "Loan Management", short: "Loans", icon: "loans" },
      { to: "/services", label: "Financial Services", short: "Services", icon: "services" },
      { to: "/emi", label: "EMI Management", short: "EMI", icon: "emi" },
      { to: "/payments", label: "Payment Collection", short: "Collect", icon: "payments" },
    ],
  },
  {
    group: "Finance",
    items: [
      { to: "/transactions", label: "Transactions", short: "Transactions", icon: "transactions" },
      {
        to: "/income-expenses",
        label: "Income & Expenses",
        short: "Income",
        icon: "income-expenses",
      },
      { to: "/accounts", label: "Accounts", short: "Accounts", icon: "accounts" },
    ],
  },
  {
    group: "Office",
    items: [
      { to: "/documents", label: "Documents", short: "Documents", icon: "documents" },
      { to: "/reports", label: "Reports & Analytics", short: "Reports", icon: "reports" },
      { to: "/employees", label: "Employee Management", short: "Employees", icon: "employees" },
      { to: "/settings", label: "Settings", short: "Settings", icon: "settings" },
    ],
  },
] as const;

type NavItem = (typeof NAV)[number]["items"][number];
const allowed = (item: NavItem, can: (p: string) => boolean) =>
  item.to === "/dashboard" || can(`${item.to.slice(1)}.view`);

const usePath = () => useRouterState({ select: (s) => s.location.pathname });
const within = (path: string, to: string) => path === to || path.startsWith(`${to}/`);

function Brand({ collapsed }: { collapsed: boolean }) {
  const { db } = useErp();
  return (
    <Link
      to="/dashboard"
      aria-label={`${db.settings.name}, dashboard`}
      className="flex min-w-0 items-center gap-3"
    >
      {db.settings.logo ? (
        <img
          src={db.settings.logo}
          alt=""
          width={36}
          height={36}
          className="size-9 shrink-0 rounded-lg bg-card object-contain"
        />
      ) : (
        <BrandMark />
      )}
      {!collapsed && (
        <span className="min-w-0 text-[0.8125rem] leading-tight font-semibold text-primary-foreground">
          {db.settings.name}
        </span>
      )}
    </Link>
  );
}

function Navigation({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const { can } = useErp();
  const path = usePath();
  return (
    <nav
      aria-label="Modules"
      className="scroll-thin flex-1 overflow-x-hidden overflow-y-auto px-3 pb-4"
    >
      {NAV.map((g) => {
        const items = g.items.filter((i) => allowed(i, can));
        if (items.length === 0) return null;
        return (
          <div key={g.group} className="mt-4 first:mt-1">
            {collapsed ? (
              <div className="mx-2 mb-2 border-t border-primary-foreground/10" />
            ) : (
              <p className="mb-1 px-3 text-[0.6875rem] font-medium text-sidebar-foreground/70">
                {g.group}
              </p>
            )}
            {items.map((item) => {
              const active = within(path, item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  aria-label={collapsed ? item.label : undefined}
                  title={collapsed ? item.label : undefined}
                  className={cn(
                    "relative mb-0.5 flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm transition-colors lg:min-h-10",
                    collapsed && "justify-center px-0",
                    active
                      ? "bg-sidebar-active font-medium text-primary-foreground"
                      : "text-sidebar-foreground hover:bg-sidebar-active/60 hover:text-primary-foreground",
                  )}
                >
                  <Icon
                    name={item.icon}
                    className={cn("size-[1.125rem]", active && "text-accent")}
                  />
                  {!collapsed && item.label}
                </Link>
              );
            })}
          </div>
        );
      })}
    </nav>
  );
}

/** Closes a popover on outside press or Escape. */
function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const latest = useRef(close);
  latest.current = close;
  useEffect(() => {
    if (!open) return;
    const press = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) latest.current();
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && latest.current();
    document.addEventListener("pointerdown", press);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", press);
      document.removeEventListener("keydown", key);
    };
  }, [open]);
  return ref;
}

function GlobalSearch({ autoFocus, onDone }: { autoFocus?: boolean; onDone?: () => void }) {
  const { model, can, db } = useErp();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const ref = useDismiss(open, () => setOpen(false));
  const text = q.trim().toLowerCase();

  const results = useMemo(() => {
    if (text.length < 2) return [];
    const has = (...v: string[]) => v.join(" ").toLowerCase().includes(text);
    const out: { key: string; icon: IconName; title: string; sub: string; go: () => void }[] = [];
    for (const g of NAV)
      for (const i of g.items)
        if (allowed(i, can) && has(i.label))
          out.push({
            key: i.to,
            icon: i.icon,
            title: i.label,
            sub: "Page",
            go: () => void navigate({ to: i.to }),
          });
    if (can("clients.view"))
      for (const c of model.clients.filter((x) => has(x.name, x.id, x.mobile, x.city)).slice(0, 5))
        out.push({
          key: c.id,
          icon: "user",
          title: c.name,
          sub: `${c.id} · ${c.mobile} · ${c.city}`,
          go: () => void navigate({ to: "/clients/$clientId", params: { clientId: c.id } }),
        });
    if (can("loans.view"))
      for (const l of model.loans.filter((x) => has(x.id, x.clientName, x.type)).slice(0, 5))
        out.push({
          key: l.id,
          icon: "loans",
          title: `${l.id}, ${l.clientName}`,
          sub: `${l.type} · ${inr(l.amount)} · ${l.status}`,
          go: () => void navigate({ to: "/loans/$loanId", params: { loanId: l.id } }),
        });
    if (can("transactions.view"))
      for (const t of model.txns.filter((x) => has(x.id, x.reference, x.party)).slice(0, 4))
        out.push({
          key: t.id,
          icon: "transactions",
          title: `${t.id}, ${t.party}`,
          sub: `${t.category} · ${inr(t.amount)} · ${fmtDate(t.date)}`,
          go: () => void navigate({ to: "/transactions", search: { q: t.id } }),
        });
    if (can("employees.view"))
      for (const e of db.employees.filter((x) => has(x.name, x.id, x.email)).slice(0, 4))
        out.push({
          key: e.id,
          icon: "employees",
          title: e.name,
          sub: `${e.designation} · ${e.role}`,
          go: () => void navigate({ to: "/employees/$employeeId", params: { employeeId: e.id } }),
        });
    return out.slice(0, 12);
  }, [text, model, can, db.employees, navigate]);

  const pick = (i: number) => {
    const r = results[i];
    if (!r) return;
    r.go();
    setQ("");
    setOpen(false);
    onDone?.();
  };

  return (
    <div ref={ref} className="relative w-full max-w-md">
      <Icon
        name="search"
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <input
        type="search"
        role="combobox"
        aria-label="Search the ERP"
        aria-expanded={open && text.length >= 2}
        aria-controls="global-results"
        autoFocus={autoFocus}
        value={q}
        placeholder="Search clients, loans, receipts"
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQ(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => Math.min(a + 1, results.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === "Enter") pick(active);
        }}
        className="control bg-background pl-9"
      />
      {open && text.length >= 2 && (
        <div
          id="global-results"
          role="listbox"
          className="scroll-thin absolute inset-x-0 top-full z-50 mt-1.5 max-h-[60vh] overflow-y-auto rounded-xl border bg-popover p-1.5 shadow-pop"
        >
          {results.length === 0 && (
            <p className="px-3 py-5 text-center text-sm text-muted-foreground">
              Nothing found for “{q.trim()}”.
            </p>
          )}
          {results.map((r, i) => (
            <div
              key={r.key}
              role="option"
              aria-selected={i === active}
              onPointerMove={() => setActive(i)}
              onClick={() => pick(i)}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2",
                i === active && "bg-muted",
              )}
            >
              <Icon name={r.icon} className="size-4 text-brand" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{r.title}</span>
                <span className="block truncate text-xs text-muted-foreground">{r.sub}</span>
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function NotificationMenu() {
  const { db, model, user, can } = useErp();
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  const items = useMemo(() => buildNotifications(db, model, user, can), [db, model, user, can]);
  const unread = items.filter((i) => !i.read);
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={`Notifications, ${unread.length} unread`}
        className="relative inline-flex size-11 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground md:size-10"
      >
        <Icon name="bell" />
        {unread.length > 0 && (
          <span className="absolute top-1 right-0.5 min-w-4.5 rounded-full bg-danger px-1 text-center text-[0.6875rem] leading-4.5 font-semibold text-primary-foreground tabular-nums">
            {unread.length > 99 ? "99+" : unread.length}
          </span>
        )}
      </button>
      {open && (
        <div className="fixed inset-x-3 top-16 z-50 animate-rise overflow-hidden rounded-xl border bg-popover shadow-pop sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-96">
          <div className="flex items-center justify-between border-b px-4 py-2.5">
            <p className="text-sm font-semibold">Notifications</p>
            <button
              type="button"
              disabled={unread.length === 0}
              onClick={() => markRead(unread.map((n) => n.id))}
              className="min-h-9 text-[0.8125rem] font-medium text-brand hover:underline disabled:text-muted-foreground disabled:no-underline"
            >
              Mark all as read
            </button>
          </div>
          <ul className="scroll-thin max-h-80 divide-y overflow-y-auto">
            {unread.slice(0, 7).map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => markRead([n.id])}
                  title="Mark as read"
                  className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-muted"
                >
                  <span
                    className={cn(
                      "mt-1.5 size-2 shrink-0 rounded-full",
                      n.kind === "overdue"
                        ? "bg-danger"
                        : n.kind === "upcoming"
                          ? "bg-warning"
                          : "bg-accent",
                    )}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{n.title}</span>
                    <span className="block text-xs text-muted-foreground">
                      {n.detail}
                      {n.at && ` · ${timeAgo(n.at)}`}
                    </span>
                  </span>
                </button>
              </li>
            ))}
            {unread.length === 0 && (
              <li className="px-4 py-8 text-center text-sm text-muted-foreground">
                You have read everything.
              </li>
            )}
          </ul>
          <Link
            to="/notifications"
            onClick={() => setOpen(false)}
            className="block border-t px-4 py-3 text-center text-sm font-medium text-brand hover:bg-muted"
          >
            Open notification centre
          </Link>
        </div>
      )}
    </div>
  );
}

function UserMenu() {
  const { user, can } = useErp();
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  const item = "flex min-h-11 w-full items-center gap-2.5 px-4 text-sm hover:bg-muted md:min-h-10";
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={`Account menu for ${user.name}`}
        className="flex min-h-11 items-center gap-2.5 rounded-lg px-1.5 hover:bg-muted md:min-h-10"
      >
        <Avatar name={user.name} photo={user.photo} className="size-8 text-xs" />
        <span className="hidden text-left lg:block">
          <span className="block max-w-40 truncate text-[0.8125rem] leading-tight font-medium">
            {user.name}
          </span>
          <span className="block text-xs text-muted-foreground">{user.role}</span>
        </span>
        <Icon name="chevron-down" className="hidden size-4 text-muted-foreground sm:block" />
      </button>
      {open && (
        <div className="absolute top-full right-0 z-50 mt-2 w-60 animate-rise overflow-hidden rounded-xl border bg-popover shadow-pop">
          <div className="border-b px-4 py-3">
            <p className="truncate text-sm font-medium">{user.name}</p>
            <p className="truncate text-xs text-muted-foreground">
              {user.role} · {user.email}
            </p>
          </div>
          <Link to="/profile" onClick={() => setOpen(false)} className={item}>
            <Icon name="user" className="size-4" />
            Profile settings
          </Link>
          {can("settings.view") && (
            <Link to="/settings" onClick={() => setOpen(false)} className={item}>
              <Icon name="settings" className="size-4" />
              ERP settings
            </Link>
          )}
          <button type="button" onClick={logout} className={cn(item, "border-t text-danger-ink")}>
            <Icon name="logout" className="size-4" />
            Log out
          </button>
        </div>
      )}
    </div>
  );
}

const COLLAPSE_KEY = "dimaji-erp-sidebar";

export function Shell({ children }: { children: ReactNode }) {
  const { can, model } = useErp();
  const path = usePath();
  const [drawer, setDrawer] = useState(false);
  const [searching, setSearching] = useState(false);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === "1");
  const drawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!drawer) return;
    const before = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    drawerRef.current?.focus();
    const key = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    document.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", key);
      before?.focus();
    };
  }, [drawer]);

  const toggle = () => {
    localStorage.setItem(COLLAPSE_KEY, collapsed ? "0" : "1");
    setCollapsed(!collapsed);
  };

  const order = ["/dashboard", "/clients", "/emi", "/payments", "/transactions", "/reports"];
  const bar = NAV.flatMap((g): readonly NavItem[] => g.items)
    .filter((i) => order.includes(i.to) && allowed(i, can))
    .sort((a, b) => order.indexOf(a.to) - order.indexOf(b.to))
    .slice(0, 4);

  return (
    <div className="flex min-h-dvh">
      <a
        href="#main"
        className="sr-only z-[90] rounded-md bg-card px-4 py-2 text-sm font-medium shadow-pop focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <aside
        className={cn(
          "sticky top-0 hidden h-dvh shrink-0 flex-col bg-sidebar transition-[width] duration-200 lg:flex",
          collapsed ? "w-[4.5rem]" : "w-64",
        )}
      >
        <div className={cn("flex h-16 items-center", collapsed ? "justify-center" : "px-5")}>
          <Brand collapsed={collapsed} />
        </div>
        <Navigation collapsed={collapsed} />
        <button
          type="button"
          onClick={toggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className={cn(
            "flex h-12 items-center gap-3 border-t border-primary-foreground/10 px-6 text-[0.8125rem] text-sidebar-foreground hover:text-primary-foreground",
            collapsed && "justify-center px-0",
          )}
        >
          <Icon name={collapsed ? "chevron-right" : "chevron-left"} className="size-4" />
          {!collapsed && "Collapse"}
        </button>
      </aside>

      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 animate-fade bg-primary/50"
            onClick={() => setDrawer(false)}
          />
          <div
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            tabIndex={-1}
            className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] animate-drawer flex-col bg-sidebar outline-hidden"
          >
            <div className="flex h-16 shrink-0 items-center justify-between gap-2 pr-2 pl-5">
              <Brand collapsed={false} />
              <IconButton
                icon="close"
                label="Close menu"
                onClick={() => setDrawer(false)}
                className="text-sidebar-foreground hover:bg-sidebar-active hover:text-primary-foreground"
              />
            </div>
            <Navigation collapsed={false} onNavigate={() => setDrawer(false)} />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 flex h-16 items-center gap-2 border-b bg-card px-3 md:px-6">
          <button
            type="button"
            onClick={() => setDrawer(true)}
            aria-label="Open menu"
            className="inline-flex size-11 items-center justify-center rounded-lg hover:bg-muted lg:hidden"
          >
            <Icon name="menu" />
          </button>
          <div className="hidden flex-1 md:block">
            <GlobalSearch />
          </div>
          {searching ? (
            <div className="flex flex-1 items-center gap-1 md:hidden">
              <GlobalSearch autoFocus onDone={() => setSearching(false)} />
              <IconButton icon="close" label="Close search" onClick={() => setSearching(false)} />
            </div>
          ) : (
            <div className="flex flex-1 justify-end md:hidden">
              <button
                type="button"
                aria-label="Search"
                onClick={() => setSearching(true)}
                className="inline-flex size-11 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
              >
                <Icon name="search" />
              </button>
            </div>
          )}
          {!searching && (
            <>
              <p className="hidden px-2 text-[0.8125rem] whitespace-nowrap text-muted-foreground tabular-nums sm:block">
                {new Date().toLocaleDateString("en-IN", { weekday: "short" })},{" "}
                {fmtDate(model.today)}
              </p>
              <NotificationMenu />
              <UserMenu />
            </>
          )}
        </header>
        <main
          id="main"
          key={path}
          className="mx-auto w-full max-w-[90rem] min-w-0 flex-1 animate-fade px-4 pt-5 pb-28 md:px-6 md:pt-6 lg:pb-10"
        >
          {children}
        </main>
      </div>

      <nav
        aria-label="Quick navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid border-t bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
        style={{ gridTemplateColumns: `repeat(${bar.length + 1}, minmax(0, 1fr))` }}
      >
        {bar.map((i) => {
          const active = within(path, i.to);
          return (
            <Link
              key={i.to}
              to={i.to}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-15 flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium",
                active ? "text-accent-ink" : "text-muted-foreground",
              )}
            >
              <Icon name={i.icon} />
              {i.short}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setDrawer(true)}
          className="flex h-15 flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium text-muted-foreground"
        >
          <Icon name="menu" />
          More
        </button>
      </nav>
    </div>
  );
}
