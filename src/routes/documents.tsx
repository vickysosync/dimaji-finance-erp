import { createFileRoute } from "@tanstack/react-router";
import { NotBuilt } from "@/components/erp/not-built";

export const Route = createFileRoute("/documents")({
  head: () => ({ meta: [{ title: "Documents | Dimaji ERP" }] }),
  component: () => <NotBuilt title="Documents" />,
});
