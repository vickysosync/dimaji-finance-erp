import { createFileRoute } from "@tanstack/react-router";
import { NotBuilt } from "@/components/erp/not-built";

export const Route = createFileRoute("/services")({
  head: () => ({ meta: [{ title: "Financial Services | Dimaji ERP" }] }),
  component: () => <NotBuilt title="Financial Services" />,
});
