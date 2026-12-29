import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useErp } from "@/components/erp/context";
import { FilterBar, FilterSelect, SearchBox } from "@/components/erp/data-table";
import { DocumentForm, useClientOptions } from "@/components/erp/forms";
import { DocumentTable } from "@/components/erp/tables";
import { Button, Card, Notice, PageHeader, toOptions } from "@/components/erp/ui";
import { DOCUMENT_CATEGORIES } from "@/lib/erp/types";
import { mergeSearch, pickSearch } from "@/lib/utils";

export const Route = createFileRoute("/_erp/documents")({
  validateSearch: pickSearch("q", "category", "client", "loan"),
  head: () => ({ meta: [{ title: "Documents | Dimaji ERP" }] }),
  component: Documents,
});

function Documents() {
  const { db, model, can } = useErp();
  const s = Route.useSearch();
  const navigate = Route.useNavigate();
  const set = (patch: typeof s) =>
    void navigate({
      to: ".",
      search: (p) => mergeSearch(p, patch),
      replace: true,
      resetScroll: false,
    });
  const [upload, setUpload] = useState(false);
  const clients = useClientOptions();
  const mine = db.documents.filter((d) =>
    d.clientId ? model.clientById.has(d.clientId) : can("clients.all"),
  );
  const q = (s.q ?? "").toLowerCase();
  const rows = mine.filter(
    (d) =>
      (!s.category || d.category === s.category) &&
      (!s.client || d.clientId === s.client) &&
      (!s.loan || d.loanId === s.loan) &&
      [d.title, d.fileName, d.loanId, d.id, model.clientById.get(d.clientId)?.name]
        .join(" ")
        .toLowerCase()
        .includes(q),
  );
  return (
    <>
      <PageHeader
        title="Documents"
        description={`${mine.length} documents linked to clients and loans.`}
        actions={
          can("documents.create") && (
            <Button icon="upload" onClick={() => setUpload(true)}>
              Upload document
            </Button>
          )
        }
      />
      <div className="mb-4">
        <Notice>
          Document uploads are simulated in this demo. Files are never sent to a server; only their
          details stay in this browser.
        </Notice>
      </div>
      <Card flush>
        <FilterBar
          onClear={
            s.q || s.category || s.client || s.loan
              ? () => set({ q: "", category: "", client: "", loan: "" })
              : undefined
          }
        >
          <SearchBox
            value={s.q ?? ""}
            onChange={(v) => set({ q: v })}
            placeholder="Search documents"
          />
          <FilterSelect
            label="Category"
            all="All categories"
            value={s.category ?? ""}
            onChange={(v) => set({ category: v })}
            options={toOptions(DOCUMENT_CATEGORIES)}
          />
          <FilterSelect
            label="Client"
            all="All clients"
            value={s.client ?? ""}
            onChange={(v) => set({ client: v })}
            options={clients}
          />
          <FilterSelect
            label="Loan"
            all="All loans"
            value={s.loan ?? ""}
            onChange={(v) => set({ loan: v })}
            options={model.loans.map((l) => ({ value: l.id, label: l.id, hint: l.clientName }))}
          />
        </FilterBar>
        <DocumentTable key={JSON.stringify(s)} rows={rows} />
      </Card>
      {upload && <DocumentForm onClose={() => setUpload(false)} />}
    </>
  );
}
