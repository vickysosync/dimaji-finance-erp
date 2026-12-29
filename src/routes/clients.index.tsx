import { createFileRoute } from "@tanstack/react-router";
import { NotBuilt } from "@/components/erp/not-built";

export const Route = createFileRoute("/clients/")({
  head: () => ({ meta: [{ title: "Clients | Dimaji ERP" }] }),
  component: () => <NotBuilt title="Clients" />,
});
