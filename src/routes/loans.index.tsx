import { createFileRoute } from "@tanstack/react-router";
import { NotBuilt } from "@/components/erp/not-built";

export const Route = createFileRoute("/loans/")({
  head: () => ({ meta: [{ title: "Loan Management | Dimaji ERP" }] }),
  component: () => <NotBuilt title="Loan Management" />,
});
