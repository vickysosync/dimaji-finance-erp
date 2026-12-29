import { createContext, useContext, useMemo, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { buildModel, computeTotals, type Model, type Totals } from "@/lib/erp/calc";
import { todayIso } from "@/lib/erp/format";
import { permissionsFor } from "@/lib/erp/permissions";
import type { Db, Employee } from "@/lib/erp/types";

interface Erp {
  db: Db;
  user: Employee;
  /** Records this person may see, with live balances and statuses. */
  model: Model;
  totals: Totals;
  can: (permission: string) => boolean;
}

const Context = createContext<Erp | null>(null);

export function ErpProvider({
  db,
  user,
  children,
}: {
  db: Db;
  user: Employee;
  children: ReactNode;
}) {
  const today = todayIso();
  const value = useMemo((): Erp => {
    const granted = permissionsFor(user, db.rolePermissions);
    const model = buildModel(db, user, today);
    return {
      db,
      user,
      model,
      totals: computeTotals(model, db.settings.reminderDays),
      can: (p) => granted.has(p),
    };
  }, [db, user, today]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useErp(): Erp {
  const value = useContext(Context);
  if (!value) throw new Error("useErp must be used inside the ERP layout");
  return value;
}

const linkClass = "font-medium text-foreground hover:text-brand hover:underline underline-offset-2";

/** Client name; a link only for people who can open client profiles. */
export function ClientLink({ id, name }: { id: string; name?: string }) {
  const { can, model } = useErp();
  const client = model.clientById.get(id);
  const text = name ?? client?.name ?? "—";
  if (!client || !can("clients.view")) return <span className="font-medium">{text}</span>;
  return (
    <Link to="/clients/$clientId" params={{ clientId: id }} className={linkClass}>
      {text}
    </Link>
  );
}

export function LoanLink({ id }: { id: string }) {
  const { can, model } = useErp();
  if (!id) return <span className="text-muted-foreground">—</span>;
  if (!model.loanById.has(id) || !can("loans.view")) return <span>{id}</span>;
  return (
    <Link to="/loans/$loanId" params={{ loanId: id }} className={linkClass}>
      {id}
    </Link>
  );
}
