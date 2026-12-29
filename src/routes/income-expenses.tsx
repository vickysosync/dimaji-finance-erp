import { createFileRoute } from "@tanstack/react-router";
import { NotBuilt } from "@/components/erp/not-built";

export const Route = createFileRoute("/income-expenses")({
  head: () => ({ meta: [{ title: "Income & Expenses | Dimaji ERP" }] }),
  component: () => <NotBuilt title="Income & Expenses" />,
});
