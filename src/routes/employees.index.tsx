import { createFileRoute } from "@tanstack/react-router";
import { NotBuilt } from "@/components/erp/not-built";

export const Route = createFileRoute("/employees/")({
  head: () => ({ meta: [{ title: "Employee Management | Dimaji ERP" }] }),
  component: () => <NotBuilt title="Employee Management" />,
});
