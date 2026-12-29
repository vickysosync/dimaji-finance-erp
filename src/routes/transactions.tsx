import { createFileRoute } from "@tanstack/react-router";
import { NotBuilt } from "@/components/erp/not-built";
import { pickSearch } from "@/lib/utils";

export const Route = createFileRoute("/transactions")({
  validateSearch: pickSearch("q"),
  head: () => ({ meta: [{ title: "Transactions | Dimaji ERP" }] }),
  component: () => <NotBuilt title="Transactions" />,
});
