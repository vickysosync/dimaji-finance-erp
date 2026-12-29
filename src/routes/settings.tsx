import { createFileRoute } from "@tanstack/react-router";
import { NotBuilt } from "@/components/erp/not-built";

export const Route = createFileRoute("/settings")({
  head: () => ({ meta: [{ title: "Settings | Dimaji ERP" }] }),
  component: () => <NotBuilt title="Settings" />,
});
