import { createFileRoute } from "@tanstack/react-router";
import { NotBuilt } from "@/components/erp/not-built";

export const Route = createFileRoute("/employees/$employeeId")({
  head: () => ({ meta: [{ title: "Employee profile | Dimaji ERP" }] }),
  component: () => <NotBuilt title="Employee profile" />,
});
