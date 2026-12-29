import { createFileRoute } from "@tanstack/react-router";
import { NotBuilt } from "@/components/erp/not-built";

export const Route = createFileRoute("/emi")({
  head: () => ({ meta: [{ title: "EMI Management | Dimaji ERP" }] }),
  component: () => <NotBuilt title="EMI Management" />,
});
