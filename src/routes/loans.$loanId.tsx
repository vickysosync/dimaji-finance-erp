import { createFileRoute } from "@tanstack/react-router";
import { NotBuilt } from "@/components/erp/not-built";

export const Route = createFileRoute("/loans/$loanId")({
  head: () => ({ meta: [{ title: "Loan profile | Dimaji ERP" }] }),
  component: () => <NotBuilt title="Loan profile" />,
});
