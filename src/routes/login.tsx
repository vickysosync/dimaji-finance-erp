import { createFileRoute } from "@tanstack/react-router";
import { LoginScreen } from "@/components/erp/login-screen";
import { pickSearch } from "@/lib/utils";

export const Route = createFileRoute("/login")({
  validateSearch: pickSearch("next"),
  head: () => ({
    meta: [
      { title: "Login | Dimaji Welfare Foundation ERP" },
      {
        name: "description",
        content: "Log in to the Dimaji Welfare Foundation financial management ERP demo.",
      },
      { property: "og:title", content: "Login | Dimaji Welfare Foundation ERP" },
      { property: "og:description", content: "Log in to the financial management ERP demo." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Login,
});

function Login() {
  const { next } = Route.useSearch();
  return <LoginScreen next={next} />;
}
