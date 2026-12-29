import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { permissionForPath } from "@/lib/erp/permissions";
import { routeTree } from "@/routeTree.gen";

const ROUTES = [
  "/",
  "/login",
  "/dashboard",
  "/clients",
  "/clients/CL-1001",
  "/loans",
  "/loans/LN-2001",
  "/services",
  "/emi",
  "/payments",
  "/transactions",
  "/income-expenses",
  "/accounts",
  "/documents",
  "/reports",
  "/employees",
  "/employees/EMP-101",
  "/settings",
  "/notifications",
  "/profile",
];

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a distinct route for every ERP page instead of falling back to not found or dashboard", () => {
    const router = createRouter({ routeTree });
    const matchedIds = new Set<string>();

    for (const path of ROUTES) {
      const matches = router.matchRoutes(path);
      const leaf = matches.at(-1)?.routeId;
      expect(leaf, `Route ${path} should resolve`).toBeDefined();
      expect(leaf, `Route ${path} should not fall back to root`).not.toBe(rootRouteId);
      if (leaf) matchedIds.add(leaf);
    }

    expect(matchedIds.size).toBe(ROUTES.length);
  });

  it("maps every protected ERP module route to its view permission", () => {
    expect(permissionForPath("/dashboard")).toBeUndefined();
    expect(permissionForPath("/notifications")).toBeUndefined();
    expect(permissionForPath("/profile")).toBeUndefined();
    expect(permissionForPath("/clients")).toBe("clients.view");
    expect(permissionForPath("/clients/CL-1001")).toBe("clients.view");
    expect(permissionForPath("/loans")).toBe("loans.view");
    expect(permissionForPath("/loans/LN-2001")).toBe("loans.view");
    expect(permissionForPath("/services")).toBe("services.view");
    expect(permissionForPath("/emi")).toBe("emi.view");
    expect(permissionForPath("/payments")).toBe("payments.view");
    expect(permissionForPath("/transactions")).toBe("transactions.view");
    expect(permissionForPath("/income-expenses")).toBe("income-expenses.view");
    expect(permissionForPath("/accounts")).toBe("accounts.view");
    expect(permissionForPath("/documents")).toBe("documents.view");
    expect(permissionForPath("/reports")).toBe("reports.view");
    expect(permissionForPath("/employees")).toBe("employees.view");
    expect(permissionForPath("/employees/EMP-101")).toBe("employees.view");
    expect(permissionForPath("/settings")).toBe("settings.view");
  });
});
