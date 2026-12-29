import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Icon } from "./icons";
import { Button, Empty, Select, type Option } from "./ui";

export interface Column<T> {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  align?: "right";
  sort?: (row: T) => string | number;
  /** Place on the phone card: heading, top-right corner, or left out. Default is a detail line. */
  mobile?: "title" | "side" | "hide";
}

const query = "(max-width: 767px)";
const watch = (l: () => void) => {
  const m = window.matchMedia(query);
  m.addEventListener("change", l);
  return () => m.removeEventListener("change", l);
};
const useIsPhone = () =>
  useSyncExternalStore(
    watch,
    () => window.matchMedia(query).matches,
    () => false,
  );

/** A table on wide screens and a list of cards on phones. */
export function DataTable<T>({
  rows,
  columns,
  rowKey,
  actions,
  emptyTitle = "Nothing to show",
  emptyText = "Try changing the search or filters.",
  pageSize = 10,
  label,
}: {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  actions?: (row: T) => ReactNode;
  emptyTitle?: string;
  emptyText?: string;
  pageSize?: number;
  label: string;
}) {
  const [sort, setSort] = useState<{ key: string; desc: boolean } | null>(null);
  const [page, setPage] = useState(1);
  const phone = useIsPhone();

  const by = columns.find((c) => c.key === sort?.key)?.sort;
  const sorted = by
    ? [...rows].sort((a, b) => {
        const x = by(a);
        const y = by(b);
        const order =
          typeof x === "number" && typeof y === "number"
            ? x - y
            : String(x).localeCompare(String(y));
        return sort?.desc ? -order : order;
      })
    : rows;
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, pages);
  const shown = sorted.slice((current - 1) * pageSize, current * pageSize);

  if (rows.length === 0) return <Empty title={emptyTitle} text={emptyText} />;

  const title = columns.find((c) => c.mobile === "title");
  const side = columns.find((c) => c.mobile === "side");
  const details = columns.filter((c) => !c.mobile);

  return (
    <div>
      {phone ? (
        <ul aria-label={label} className="divide-y border-t">
          {shown.map((row) => (
            <li key={rowKey(row)} className="px-4 py-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 text-[0.9375rem] font-medium">{title?.cell(row)}</div>
                <div className="shrink-0 text-right">{side?.cell(row)}</div>
              </div>
              <dl className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-2">
                {details.map((c) => (
                  <div key={c.key} className="min-w-0">
                    <dt className="text-xs text-muted-foreground">{c.header}</dt>
                    <dd className="text-sm break-words tabular-nums">{c.cell(row)}</dd>
                  </div>
                ))}
              </dl>
              {actions && (
                <div className="mt-2 -ml-2 flex flex-wrap items-center gap-1">{actions(row)}</div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <div className="scroll-thin overflow-x-auto">
          <table aria-label={label} className="w-full text-sm">
            <thead>
              <tr className="border-y bg-muted/60 text-left text-xs text-muted-foreground">
                {columns.map((c) => (
                  <th
                    key={c.key}
                    scope="col"
                    aria-sort={
                      sort?.key === c.key ? (sort.desc ? "descending" : "ascending") : undefined
                    }
                    className={cn(
                      "px-3 py-2.5 font-medium whitespace-nowrap first:pl-5 last:pr-5",
                      c.align === "right" && "text-right",
                    )}
                  >
                    {c.sort ? (
                      <button
                        type="button"
                        onClick={() =>
                          setSort(
                            sort?.key === c.key && sort.desc
                              ? null
                              : { key: c.key, desc: sort?.key === c.key },
                          )
                        }
                        className={cn(
                          "inline-flex items-center gap-1 hover:text-foreground",
                          sort?.key === c.key && "text-foreground",
                        )}
                      >
                        {c.header}
                        <Icon name="sort" className="size-3" />
                      </button>
                    ) : (
                      c.header
                    )}
                  </th>
                ))}
                {actions && (
                  <th scope="col" className="px-3 py-2.5 pr-5 text-right font-medium">
                    Action
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y">
              {shown.map((row) => (
                <tr key={rowKey(row)} className="transition-colors hover:bg-background">
                  {columns.map((c) => (
                    <td
                      key={c.key}
                      className={cn(
                        "px-3 py-2.5 first:pl-5 last:pr-5",
                        c.align === "right" && "text-right whitespace-nowrap tabular-nums",
                      )}
                    >
                      {c.cell(row)}
                    </td>
                  ))}
                  {actions && (
                    <td className="py-1.5 pr-4 pl-3">
                      <div className="flex items-center justify-end gap-0.5">{actions(row)}</div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {rows.length > pageSize && (
        <div className="flex items-center justify-between gap-3 border-t px-4 py-3 text-[0.8125rem] text-muted-foreground md:px-5">
          <span className="tabular-nums">
            {(current - 1) * pageSize + 1} to {Math.min(current * pageSize, rows.length)} of{" "}
            {rows.length}
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={current === 1}
              onClick={() => setPage(current - 1)}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={current === pages}
              onClick={() => setPage(current + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- Filters ---------- */

export function SearchBox({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  // Typing stays local and reaches the address bar after a short pause.
  const [text, setText] = useState(value);
  const sent = useRef(value);
  const send = useRef(onChange);
  send.current = onChange;
  useEffect(() => {
    if (value !== sent.current) {
      sent.current = value;
      setText(value);
    }
  }, [value]);
  useEffect(() => {
    if (text === sent.current) return;
    const t = setTimeout(() => {
      sent.current = text;
      send.current(text);
    }, 200);
    return () => clearTimeout(t);
  }, [text]);
  return (
    <div className="relative col-span-2 md:w-72">
      <Icon
        name="search"
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <input
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-label={placeholder}
        placeholder={placeholder}
        className="control pl-9"
      />
    </div>
  );
}

export function FilterBar({
  children,
  onClear,
}: {
  children: ReactNode;
  /** Pass only while a filter is set. */
  onClear?: (() => void) | undefined;
}) {
  return (
    <div className="grid grid-cols-2 items-end gap-2.5 p-4 md:flex md:flex-wrap md:px-5">
      {children}
      {onClear && (
        <Button variant="ghost" onClick={onClear}>
          Clear filters
        </Button>
      )}
    </div>
  );
}

export function FilterSelect({
  label,
  value,
  onChange,
  options,
  all,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Option[];
  all: string;
}) {
  return (
    <div className="min-w-0 md:w-44">
      <Select
        ariaLabel={label}
        value={value}
        onChange={onChange}
        options={[{ value: "", label: all }, ...options]}
      />
    </div>
  );
}

export function FilterDate({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="min-w-0 text-xs text-muted-foreground">
      <span className="mb-1 block">{label}</span>
      <input
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="control md:w-40"
      />
    </label>
  );
}
