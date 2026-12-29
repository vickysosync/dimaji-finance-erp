import { createFileRoute } from "@tanstack/react-router";
import { NotBuilt } from "@/components/erp/not-built";

export const Route = createFileRoute("/profile")({
  head: () => ({ meta: [{ title: "Profile settings | Dimaji ERP" }] }),
  component: () => <NotBuilt title="Profile settings" />,
});
