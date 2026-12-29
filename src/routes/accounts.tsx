import { createFileRoute } from "@tanstack/react-router";
import { NotBuilt } from "@/components/erp/not-built";

export const Route = createFileRoute("/accounts")({
  head: () => ({ meta: [{ title: "Accounts | Dimaji ERP" }] }),
  component: () => <NotBuilt title="Accounts" />,
});
