import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import { initials } from "@/lib/erp/format";
import { dismissToast, useToasts } from "@/lib/erp/store";
import { Icon, type IconName } from "./icons";

/* ---------- Buttons ---------- */

const BUTTON = {
  primary: "bg-primary text-primary-foreground hover:bg-brand",
  accent: "bg-accent-ink text-primary-foreground hover:bg-primary",
  outline: "border border-input bg-card text-foreground hover:border-brand hover:bg-muted",
  ghost: "text-brand hover:bg-muted",
  danger: "bg-danger text-primary-foreground hover:bg-danger-ink",
};
const SIZE = {
  md: "min-h-11 px-4 text-sm md:min-h-10",
  sm: "min-h-10 px-3 text-sm md:min-h-8 md:text-[0.8125rem]",
};

export const buttonClass = (
  variant: keyof typeof BUTTON = "primary",
  size: keyof typeof SIZE = "md",
) =>
  cn(
    "inline-flex shrink-0 items-center justify-center gap-2 rounded-md font-medium whitespace-nowrap transition-colors duration-150 disabled:opacity-50",
    BUTTON[variant],
    SIZE[size],
  );

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof BUTTON;
  size?: keyof typeof SIZE;
  icon?: IconName;
}
export function Button({ variant, size, icon, className, children, ...rest }: ButtonProps) {
  return (
    <button type="button" {...rest} className={cn(buttonClass(variant, size), className)}>
      {icon && <Icon name={icon} className="size-4" />}
      {children}
    </button>
  );
}

export function IconButton({
  icon,
  label,
  tone,
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: IconName;
  label: string;
  tone?: "danger";
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...rest}
      className={cn(
        "inline-flex size-10 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted md:size-8",
        tone === "danger" ? "hover:text-danger-ink" : "hover:text-brand",
        className,
      )}
    >
      <Icon name={icon} className="size-[1.125rem]" />
    </button>
  );
}

/* ---------- Surfaces ---------- */

export function Card({
  title,
  hint,
  action,
  children,
  className,
  flush,
}: {
  title?: string;
  hint?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Content runs to the card's edges, as tables do. */
  flush?: boolean;
}) {
  return (
    <section className={cn("min-w-0 rounded-xl border bg-card shadow-card", className)}>
      {title && (
        <header className="flex items-start justify-between gap-3 px-4 pt-4 md:px-5">
          <div className="min-w-0">
            <h2 className="text-[0.9375rem] font-semibold">{title}</h2>
            {hint && <p className="mt-0.5 text-[0.8125rem] text-muted-foreground">{hint}</p>}
          </div>
          {action}
        </header>
      )}
      <div className={flush ? (title ? "pt-3" : "") : "p-4 md:p-5"}>{children}</div>
    </section>
  );
}

export function PageHeader({
  title,
  description,
  actions,
  back,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  back?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {back}
        <h1 className="text-xl font-semibold tracking-tight md:text-2xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

const TONES = {
  success: "bg-success/12 text-success-ink",
  warning: "bg-warning/15 text-warning-ink",
  danger: "bg-danger/10 text-danger-ink",
  info: "bg-brand/10 text-brand",
  neutral: "bg-muted text-muted-foreground",
};
type Tone = keyof typeof TONES;
const STATUS_TONE: Record<string, Tone> = {
  Active: "success",
  Paid: "success",
  Success: "success",
  Completed: "info",
  Approved: "info",
  "In Progress": "info",
  Pending: "warning",
  Requested: "warning",
  "Under Review": "warning",
  "Partially Paid": "warning",
  Overdue: "danger",
  Rejected: "danger",
  Failed: "danger",
  Suspended: "danger",
  Reversed: "neutral",
  Inactive: "neutral",
  Cancelled: "neutral",
};

export function Badge({ children, tone }: { children: string; tone?: Tone }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        TONES[tone ?? STATUS_TONE[children] ?? "neutral"],
      )}
    >
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {children}
    </span>
  );
}

export function Avatar({
  name,
  photo,
  className,
}: {
  name: string;
  photo: string;
  className?: string;
}) {
  const size = className ?? "size-9 text-xs";
  return photo ? (
    <img
      src={photo}
      alt=""
      width={96}
      height={96}
      className={cn("shrink-0 rounded-full bg-muted object-cover", size)}
    />
  ) : (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-brand/12 font-semibold text-brand",
        size,
      )}
    >
      {initials(name)}
    </span>
  );
}

export function Stat({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint?: ReactNode;
  tone?: "success" | "danger" | "warning";
}) {
  const color = {
    success: "text-success-ink",
    danger: "text-danger-ink",
    warning: "text-warning-ink",
  };
  return (
    <div className="min-w-0 rounded-xl border bg-card p-4 shadow-card">
      <p className="text-[0.8125rem] text-muted-foreground">{label}</p>
      <p
        className={cn(
          "mt-1 truncate text-lg font-semibold tracking-tight tabular-nums md:text-xl",
          tone && color[tone],
        )}
      >
        {value}
      </p>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function StatRow({ children }: { children: ReactNode }) {
  return (
    <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-[repeat(auto-fit,minmax(11rem,1fr))] md:gap-4">
      {children}
    </div>
  );
}

export function Empty({
  title,
  text,
  action,
}: {
  title: string;
  text?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      <p className="font-medium">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Notice({ children, tone = "info" }: { children: ReactNode; tone?: Tone }) {
  return (
    <p className={cn("rounded-lg px-3.5 py-2.5 text-[0.8125rem] leading-relaxed", TONES[tone])}>
      {children}
    </p>
  );
}

/** Label and value pairs. */
export function Details({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3.5 sm:grid-cols-2">
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="mt-0.5 text-sm font-medium break-words">{value || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
}: {
  tabs: { key: T; label: string; count?: number }[];
  value: T;
  onChange: (key: T) => void;
  label: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className="scroll-thin flex gap-1 overflow-x-auto border-b"
    >
      {tabs.map((t) => (
        <button
          key={t.key}
          type="button"
          role="tab"
          aria-selected={t.key === value}
          onClick={() => onChange(t.key)}
          className={cn(
            "-mb-px flex min-h-11 items-center gap-2 border-b-2 px-3 text-sm font-medium whitespace-nowrap transition-colors",
            t.key === value
              ? "border-accent text-foreground"
              : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          {t.label}
          {t.count !== undefined && (
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground tabular-nums">
              {t.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

/* ---------- Form fields ---------- */

function FieldShell({
  id,
  label,
  required,
  error,
  hint,
  className,
  children,
}: {
  id: string;
  label: string;
  required?: boolean | undefined;
  error?: string | undefined;
  hint?: string | undefined;
  className?: string | undefined;
  children: ReactNode;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <label htmlFor={id} className="mb-1.5 block text-[0.8125rem] font-medium">
        {label}
        {required && (
          <span className="text-danger-ink" aria-hidden="true">
            {" "}
            *
          </span>
        )}
      </label>
      {children}
      {error ? (
        <p id={`${id}-note`} className="mt-1 text-xs text-danger-ink">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-note`} className="mt-1 text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

interface FieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  error?: string | undefined;
  hint?: string;
  className?: string;
  disabled?: boolean;
  placeholder?: string;
}

export function TextField({
  label,
  value,
  onChange,
  required,
  error,
  hint,
  className,
  type = "text",
  multiline,
  suffix,
  ...input
}: FieldProps & {
  type?: "text" | "email" | "tel" | "number" | "date" | "password";
  multiline?: boolean;
  inputMode?: "numeric" | "decimal" | "tel";
  autoComplete?: string;
  maxLength?: number;
  min?: string | number;
  max?: string | number;
  step?: string | number;
  suffix?: ReactNode;
}) {
  const id = useId();
  const common = {
    ...input,
    id,
    value,
    "aria-invalid": !!error,
    "aria-required": !!required,
    ...(error || hint ? { "aria-describedby": `${id}-note` } : {}),
  };
  return (
    <FieldShell {...{ id, label, required, error, hint, className }}>
      {multiline ? (
        <textarea
          {...common}
          rows={3}
          onChange={(e) => onChange(e.target.value)}
          className="control"
        />
      ) : (
        <div className="relative">
          <input
            {...common}
            type={type}
            onChange={(e) => onChange(e.target.value)}
            className={cn("control", suffix ? "pr-11" : "")}
          />
          {suffix && <div className="absolute inset-y-0 right-1 flex items-center">{suffix}</div>}
        </div>
      )}
    </FieldShell>
  );
}

export interface Option {
  value: string;
  label: string;
  hint?: string;
}
export const toOptions = (values: readonly string[]): Option[] =>
  values.map((v) => ({ value: v, label: v }));

/** List picker with keyboard support; long lists can be searched by typing. */
export function Select({
  id,
  value,
  onChange,
  options,
  placeholder = "Select",
  disabled,
  invalid,
  ariaLabel,
  describedBy,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: Option[];
  placeholder?: string | undefined;
  disabled?: boolean | undefined;
  invalid?: boolean;
  ariaLabel?: string;
  describedBy?: string | undefined;
}) {
  const listId = useId();
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [box, setBox] = useState({ left: 0, width: 0, top: 0, bottom: 0, up: false, max: 280 });
  const searchable = options.length > 8;
  const selected = options.find((o) => o.value === value);
  const q = query.trim().toLowerCase();
  const shown = q
    ? options.filter((o) => `${o.label} ${o.hint ?? ""}`.toLowerCase().includes(q))
    : options;

  const place = () => {
    const r = button.current?.getBoundingClientRect();
    if (!r) return;
    const below = window.innerHeight - r.bottom - 12;
    const up = below < 220 && r.top > below;
    const width = Math.max(r.width, 200);
    setBox({
      left: Math.max(8, Math.min(r.left, window.innerWidth - width - 8)),
      width,
      top: r.bottom + 4,
      bottom: window.innerHeight - r.top + 4,
      up,
      max: Math.min(300, up ? r.top - 12 : below),
    });
  };

  useLayoutEffect(() => {
    if (!open) return;
    place();
    const outside = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!panel.current?.contains(t) && !button.current?.contains(t)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);

  useEffect(() => {
    if (open) document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [open, active, listId]);

  const show = () => {
    if (disabled) return;
    setQuery("");
    setActive(
      Math.max(
        0,
        options.findIndex((o) => o.value === value),
      ),
    );
    setOpen(true);
  };
  const choose = (o: Option | undefined) => {
    if (!o) return;
    onChange(o.value);
    setOpen(false);
    button.current?.focus();
  };

  const onKey = (e: KeyboardEvent) => {
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        show();
      }
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      button.current?.focus();
    } else if (e.key === "Tab") {
      setOpen(false);
      if (searchable) {
        e.preventDefault();
        button.current?.focus();
      }
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((a) => (a + step + shown.length) % Math.max(1, shown.length));
    } else if (e.key === "Enter" || (e.key === " " && !searchable)) {
      e.preventDefault();
      choose(shown[active]);
    } else if (!searchable && e.key.length === 1) {
      const i = options.findIndex((o) => o.label.toLowerCase().startsWith(e.key.toLowerCase()));
      if (i >= 0) setActive(i);
    }
  };

  return (
    <>
      <button
        ref={button}
        type="button"
        id={id}
        role="combobox"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open && !searchable ? `${listId}-${active}` : undefined}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKey}
        className="control flex items-center justify-between gap-2 text-left"
      >
        <span className={cn("truncate", !selected && "text-muted-foreground")}>
          {selected?.label ?? placeholder}
        </span>
        <Icon name="chevron-down" className="size-4 text-muted-foreground" />
      </button>
      {open &&
        createPortal(
          <div
            ref={panel}
            onKeyDown={onKey}
            style={{
              left: box.left,
              width: box.width,
              maxHeight: box.max,
              ...(box.up ? { bottom: box.bottom } : { top: box.top }),
            }}
            className="fixed z-[70] flex flex-col overflow-hidden rounded-lg border bg-popover shadow-pop"
          >
            {searchable && (
              <input
                autoFocus
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
                role="combobox"
                aria-expanded="true"
                aria-controls={listId}
                aria-activedescendant={shown[active] ? `${listId}-${active}` : undefined}
                aria-label="Search the list"
                placeholder="Type to search"
                className="w-full shrink-0 border-b bg-transparent px-3 py-2.5 text-base outline-hidden md:text-sm"
              />
            )}
            <div role="listbox" id={listId} className="scroll-thin overflow-y-auto p-1">
              {shown.map((o, i) => (
                <div
                  key={o.value}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={o.value === value}
                  onPointerMove={() => setActive(i)}
                  onClick={() => choose(o)}
                  className={cn(
                    "flex min-h-10 items-center justify-between gap-3 rounded-md px-2.5 py-1.5 text-sm md:min-h-9",
                    i === active && "bg-muted",
                  )}
                >
                  <span className="min-w-0">
                    <span className="block truncate">{o.label}</span>
                    {o.hint && (
                      <span className="block truncate text-xs text-muted-foreground">{o.hint}</span>
                    )}
                  </span>
                  {o.value === value && <Icon name="check" className="size-4 text-accent-ink" />}
                </div>
              ))}
              {shown.length === 0 && (
                <p className="px-3 py-4 text-sm text-muted-foreground">No match found.</p>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

export function SelectField({
  label,
  required,
  error,
  hint,
  className,
  value,
  onChange,
  options,
  placeholder,
  disabled,
}: FieldProps & { options: Option[] }) {
  const id = useId();
  return (
    <FieldShell {...{ id, label, required, error, hint, className }}>
      <Select
        id={id}
        value={value}
        onChange={onChange}
        options={options}
        placeholder={placeholder}
        disabled={disabled}
        invalid={!!error}
        describedBy={error || hint ? `${id}-note` : undefined}
      />
    </FieldShell>
  );
}

export function Checkbox({
  label,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label
      className={cn(
        "inline-flex min-h-9 cursor-pointer items-center gap-2.5 text-sm",
        disabled && "cursor-not-allowed text-muted-foreground",
      )}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="size-4 shrink-0 accent-accent-ink"
      />
      {label}
    </label>
  );
}

export function FileButton({
  label,
  accept,
  onFile,
}: {
  label: string;
  accept?: string;
  onFile: (file: File) => void;
}) {
  return (
    <label
      className={cn(
        buttonClass("outline", "sm"),
        "cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring",
      )}
    >
      <Icon name="upload" className="size-4" />
      {label}
      <input
        type="file"
        accept={accept}
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFile(file);
          e.target.value = "";
        }}
      />
    </label>
  );
}

/* ---------- Dialogs ---------- */

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

export function Modal({
  title,
  description,
  onClose,
  children,
  footer,
  size = "md",
}: {
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
}) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const first = ref.current?.querySelector<HTMLElement>(
      "[data-body] input:not([disabled]):not([type=file]),[data-body] button:not([disabled]),[data-body] textarea",
    );
    (first ?? ref.current)?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = overflow;
      before?.focus({ preventScroll: true });
    };
  }, []);

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      onClose();
    }
    if (e.key !== "Tab" || !ref.current) return;
    const items = [...ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
    const first = items[0];
    const last = items.at(-1);
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last?.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first?.focus();
    }
  };

  const width = { sm: "sm:max-w-md", md: "sm:max-w-2xl", lg: "sm:max-w-4xl" };
  return createPortal(
    <div
      onKeyDown={onKey}
      className="fixed inset-0 z-[60] flex animate-fade items-end justify-center bg-primary/50 sm:items-center sm:p-6"
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cn(
          "flex max-h-[94dvh] w-full animate-rise flex-col rounded-t-2xl bg-card shadow-pop outline-hidden sm:max-h-[88dvh] sm:rounded-2xl",
          width[size],
        )}
      >
        <header className="flex items-start justify-between gap-4 border-b px-4 py-3.5 sm:px-6">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-semibold tracking-tight">
              {title}
            </h2>
            {description && <p className="text-sm text-muted-foreground">{description}</p>}
          </div>
          <IconButton icon="close" label="Close" onClick={onClose} className="-mr-2" />
        </header>
        <div data-body className="scroll-thin min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
          {children}
        </div>
        {footer && (
          <footer className="flex flex-wrap justify-end gap-2 border-t px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
            {footer}
          </footer>
        )}
      </div>
    </div>,
    document.body,
  );
}

/** A dialog whose footer submits the form inside it. */
export function FormModal({
  submitLabel,
  onSubmit,
  children,
  ...modal
}: {
  title: string;
  description?: string;
  onClose: () => void;
  size?: "sm" | "md" | "lg";
  submitLabel: string;
  onSubmit: () => void;
  children: ReactNode;
}) {
  const formId = useId();
  return (
    <Modal
      {...modal}
      footer={
        <>
          <Button variant="outline" onClick={modal.onClose}>
            Cancel
          </Button>
          <Button type="submit" form={formId}>
            {submitLabel}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onSubmit();
          // Bring the first problem into view once errors have rendered.
          const form = e.currentTarget;
          requestAnimationFrame(() =>
            form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
          );
        }}
      >
        {children}
      </form>
    </Modal>
  );
}

export function FormGrid({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2">{children}</div>;
}
export function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="mb-6 last:mb-0">
      <legend className="mb-3 text-sm font-semibold text-brand">{title}</legend>
      <FormGrid>{children}</FormGrid>
    </fieldset>
  );
}

export function ConfirmDialog({
  title,
  text,
  confirmLabel,
  onConfirm,
  onClose,
}: {
  title: string;
  text: string;
  confirmLabel: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal
      title={title}
      onClose={onClose}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="danger" onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-sm leading-relaxed text-muted-foreground">{text}</p>
    </Modal>
  );
}

export function ToastHost() {
  const toasts = useToasts();
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 top-4 z-[80] flex flex-col items-center gap-2 sm:left-auto sm:items-end"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto flex w-full max-w-sm animate-rise items-start gap-2.5 rounded-lg border bg-card py-2.5 pr-1.5 pl-3.5 text-sm shadow-pop"
        >
          <Icon
            name={t.tone === "success" ? "check" : "alert"}
            className={cn("mt-0.5 size-4", t.tone === "success" ? "text-success" : "text-danger")}
          />
          <span className="min-w-0 flex-1">{t.text}</span>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => dismissToast(t.id)}
            className="rounded p-1 text-muted-foreground hover:bg-muted"
          >
            <Icon name="close" className="size-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
