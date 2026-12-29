import { useEffect, useRef } from "react";
import { createFileRoute, Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { ErpProvider, useErp } from "@/components/erp/context";
import { BrandMark, Icon } from "@/components/erp/icons";
import { PrintHost } from "@/components/erp/print";
import { Shell } from "@/components/erp/shell";
import { buttonClass, ToastHost } from "@/components/erp/ui";
import { permissionForPath } from "@/lib/erp/permissions";
import { currentUser, useSnapshot } from "@/lib/erp/store";

export const Route = createFileRoute("/_erp")({
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  component: ErpLayout,
});

function ErpLayout() {
  const snapshot = useSnapshot();
  const user = snapshot ? currentUser(snapshot) : undefined;
  const signedIn = useRef(false);
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    if (user) signedIn.current = true;
    else if (snapshot) {
      // A page opened without a session returns there after login; logging out does not.
      const search = signedIn.current || path === "/dashboard" ? {} : { next: path };
      void navigate({ to: "/login", search, replace: true });
    }
  }, [snapshot, user, path, navigate]);

  if (!snapshot || !user) {
    return (
      <div role="status" className="flex min-h-dvh flex-col items-center justify-center gap-3">
        <BrandMark className="size-12" />
        <p className="text-sm text-muted-foreground">Opening your workspace</p>
      </div>
    );
  }
  return (
    <ErpProvider db={snapshot.db} user={user}>
      <Shell>
        <Guarded path={path} />
      </Shell>
      <ToastHost />
      <PrintHost />
    </ErpProvider>
  );
}

function Guarded({ path }: { path: string }) {
  const { can, user } = useErp();
  const needed = permissionForPath(path);
  if (!needed || can(needed)) return <Outlet />;
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-20 text-center">
      <span className="mb-4 inline-flex size-12 items-center justify-center rounded-full bg-danger/10 text-danger-ink">
        <Icon name="lock" />
      </span>
      <h1 className="text-xl font-semibold tracking-tight">You do not have access to this page</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        The {user.role} role does not include this module. A Super Admin can change this in
        Settings.
      </p>
      <Link to="/dashboard" className={`${buttonClass()} mt-6`}>
        Back to dashboard
      </Link>
    </div>
  );
}
