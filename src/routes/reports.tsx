import { createFileRoute } from "@tanstack/react-router";
import { NotBuilt } from "@/components/erp/not-built";

export const Route = createFileRoute("/reports")({
  head: () => ({ meta: [{ title: "Reports & Analytics | Dimaji ERP" }] }),
  component: () => <NotBuilt title="Reports & Analytics" />,
});
