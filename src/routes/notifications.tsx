import { createFileRoute } from "@tanstack/react-router";
import { NotBuilt } from "@/components/erp/not-built";

export const Route = createFileRoute("/notifications")({
  head: () => ({ meta: [{ title: "Notifications | Dimaji ERP" }] }),
  component: () => <NotBuilt title="Notifications" />,
});
