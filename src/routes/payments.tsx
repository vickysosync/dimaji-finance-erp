import { createFileRoute } from "@tanstack/react-router";
import { NotBuilt } from "@/components/erp/not-built";

export const Route = createFileRoute("/payments")({
  head: () => ({ meta: [{ title: "Payment Collection | Dimaji ERP" }] }),
  component: () => <NotBuilt title="Payment Collection" />,
});
