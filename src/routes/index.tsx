import { createFileRoute } from "@tanstack/react-router";
import { LoginScreen } from "@/components/erp/login-screen";
import { pickSearch } from "@/lib/utils";

export const Route = createFileRoute("/")({
  validateSearch: pickSearch("next"),
  head: () => ({
    meta: [
      { title: "Dimaji Welfare Foundation ERP" },
      {
        name: "description",
        content: "Financial management ERP demo for Dimaji Welfare Foundation, Kolhapur.",
      },
      { property: "og:title", content: "Dimaji Welfare Foundation ERP" },
      {
        property: "og:description",
        content: "Financial management ERP demo for Dimaji Welfare Foundation, Kolhapur.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: IndexLogin,
});

function IndexLogin() {
  const { next } = Route.useSearch();
  return <LoginScreen next={next} />;
}
