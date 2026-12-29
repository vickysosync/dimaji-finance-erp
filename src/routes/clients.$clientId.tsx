import { createFileRoute } from "@tanstack/react-router";
import { NotBuilt } from "@/components/erp/not-built";

export const Route = createFileRoute("/clients/$clientId")({
  head: () => ({ meta: [{ title: "Client profile | Dimaji ERP" }] }),
  component: () => <NotBuilt title="Client profile" />,
});
