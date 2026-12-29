import { useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ClientLink, LoanLink, useErp } from "@/components/erp/context";
import { Icon, type IconName } from "@/components/erp/icons";
import { Button, Card, Empty, Notice, PageHeader, Tabs } from "@/components/erp/ui";
import { timeAgo } from "@/lib/erp/format";
import { buildNotifications, NOTICE_LABEL, type NoticeKind } from "@/lib/erp/notifications";
import { markRead, markUnread } from "@/lib/erp/store";
import { cn, mergeSearch, pickSearch } from "@/lib/utils";

export const Route = createFileRoute("/_erp/notifications")({
  validateSearch: pickSearch("kind"),
  head: () => ({ meta: [{ title: "Notifications | Dimaji ERP" }] }),
  component: Notifications,
});

const LOOK: Record<NoticeKind, [IconName, string]> = {
  overdue: ["alert", "bg-danger/10 text-danger-ink"],
  upcoming: ["clock", "bg-warning/15 text-warning-ink"],
  client: ["user", "bg-brand/10 text-brand"],
  loan: ["loans", "bg-brand/10 text-brand"],
  payment: ["payments", "bg-success/12 text-success-ink"],
  employee: ["employees", "bg-muted text-muted-foreground"],
};

function Notifications() {
  const { db, model, user, can } = useErp();
  const { kind = "" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const all = useMemo(() => buildNotifications(db, model, user, can), [db, model, user, can]);
  const unread = all.filter((n) => !n.read);
  const rows = kind === "unread" ? unread : kind ? all.filter((n) => n.kind === kind) : all;
  const kinds = (Object.keys(LOOK) as NoticeKind[]).filter((k) => all.some((n) => n.kind === k));
  return (
    <>
      <PageHeader
        title="Notifications"
        description={`${unread.length} unread of ${all.length}.`}
        actions={<Button variant="outline" icon="check" disabled={unread.length === 0} onClick={() => markRead(unread.map((n) => n.id))}>Mark all as read</Button>}
      />
      <div className="mb-4">
        <Notice>Reminders appear only inside this demo. No SMS, WhatsApp or email is sent.</Notice>
      </div>
      <Card flush>
        <div className="px-4 pt-1 md:px-5">
          <Tabs
            label="Notification types"
            value={kind}
            onChange={(k) => void navigate({ to: ".", search: (p) => mergeSearch(p, { kind: k }), replace: true, resetScroll: false })}
            tabs={[
              { key: "", label: "All" },
              { key: "unread", label: "Unread", count: unread.length },
              ...kinds.map((k) => ({ key: k as string, label: NOTICE_LABEL[k], count: all.filter((n) => n.kind === k).length })),
            ]}
          />
        </div>
        <ul className="divide-y">
          {rows.map((n) => {
            const [icon, tone] = LOOK[n.kind];
            return (
              <li key={n.id} className={cn("grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 px-4 py-3.5 sm:grid-cols-[auto_minmax(0,1fr)_auto] md:px-5", !n.read && "bg-accent/6")}>
                <span className={cn("inline-flex size-9 items-center justify-center rounded-lg", tone)}><Icon name={icon} className="size-4" /></span>
                <div className="min-w-0 text-sm">
                  <p className={n.read ? "" : "font-semibold"}>{n.title}</p>
                  <p className="text-[0.8125rem] text-muted-foreground">{n.detail}{n.at && ` · ${timeAgo(n.at)}`}</p>
                  {(n.loanId || n.clientId) && (
                    <p className="mt-0.5 flex flex-wrap gap-x-3 text-[0.8125rem]">
                      {model.clientById.has(n.clientId) && <ClientLink id={n.clientId} />}
                      {model.loanById.has(n.loanId) && <LoanLink id={n.loanId} />}
                    </p>
                  )}
                </div>
                <Button size="sm" variant="ghost" className="col-start-2 justify-self-start sm:col-start-3" onClick={() => (n.read ? markUnread(n.id) : markRead([n.id]))}>
                  {n.read ? "Mark as unread" : "Mark as read"}
                </Button>
              </li>
            );
          })}
        </ul>
        {rows.length === 0 && <Empty title="No notifications here" />}
      </Card>
    </>
  );
}
