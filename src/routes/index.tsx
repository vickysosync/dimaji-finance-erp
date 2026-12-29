import { createFileRoute, Link } from "@tanstack/react-router";
import artisan from "@/assets/kolhapur-artisan.jpg";
import hero from "@/assets/hero-foundation.jpg";
import { BrandMark, Icon, type IconName } from "@/components/erp/icons";
import { contactLinks, FloatingContacts, Photo } from "@/components/public";
import { DEFAULT_SERVICES, DEFAULT_SETTINGS } from "@/lib/erp/seed";
import { useSnapshot } from "@/lib/erp/store";
import { cn } from "@/lib/utils";

const title = "Dimaji Welfare Foundation, Kolhapur";
const description =
  "Personal, small business and microfinance assistance for families in Kolhapur, founded by Jagdish Mudevar.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const SECTIONS = [
  ["about", "About"],
  ["services", "Services"],
  ["mission", "Mission"],
  ["contact", "Contact"],
] as const;

const loginClass =
  "inline-flex min-h-11 items-center gap-2 rounded-md bg-accent-ink px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-brand";

function Landing() {
  const db = useSnapshot()?.db;
  const s = db?.settings ?? DEFAULT_SETTINGS;
  const services = (db?.services ?? DEFAULT_SERVICES).filter((x) => x.status === "Active");
  const links = contactLinks(s);
  const contacts: [IconName, string, string, string?][] = [
    ["phone", "Phone", s.phone, links.call],
    ["mail", "Email", s.email, links.email],
    ["pin", "Office", s.address],
    ["clock", "Hours", s.hours],
  ];
  const wrap = "mx-auto w-full max-w-6xl px-5 md:px-8";

  return (
    <div className="bg-card">
      <header className="sticky top-0 z-40 border-b bg-card">
        <div className={cn(wrap, "flex h-16 items-center justify-between gap-4")}>
          <Link to="/" className="flex min-w-0 items-center gap-3">
            {s.logo ? <img src={s.logo} alt="" width={36} height={36} className="size-9 rounded-lg object-contain" /> : <BrandMark />}
            <span className="truncate text-sm font-semibold sm:text-base">{s.name}</span>
          </Link>
          <nav aria-label="Page sections" className="hidden items-center gap-6 text-sm md:flex">
            {SECTIONS.map(([id, label]) => (
              <a key={id} href={`#${id}`} className="text-muted-foreground hover:text-foreground">{label}</a>
            ))}
          </nav>
          <Link to="/login" className="shrink-0 rounded-md border border-input px-4 py-2 text-sm font-medium hover:border-brand hover:bg-muted">Login</Link>
        </div>
      </header>

      <main>
        <section className="relative isolate bg-primary text-primary-foreground">
          <Photo
            first
            src={hero}
            width={1792}
            height={1008}
            alt="A foundation officer going through a repayment schedule with a client"
            className="h-60 w-full object-[85%_30%] sm:h-72 md:absolute md:inset-0 md:-z-20 md:h-full md:object-[75%_30%]"
          />
          <div aria-hidden="true" className="absolute inset-0 -z-10 hidden bg-linear-to-r from-primary via-primary/85 via-45% to-primary/5 md:block" />
          <div className={cn(wrap, "py-10 md:py-24 lg:py-32")}>
            <div className="max-w-xl md:max-w-md lg:max-w-xl">
              <h1 className="text-4xl leading-[1.08] font-semibold tracking-tight lg:text-6xl">{s.name}</h1>
              <p className="mt-5 max-w-md text-base leading-relaxed text-primary-foreground/90">
                Fair, clearly explained financial help for families, artisans and small businesses
                in Kolhapur.
              </p>
              <p className="mt-4 text-sm text-primary-foreground/80">
                Founder: {s.founder}<br />Kolhapur, Maharashtra
              </p>
              <Link to="/login" className={cn(loginClass, "mt-8")}>
                Login to ERP <Icon name="arrow" className="size-4" />
              </Link>
            </div>
          </div>
        </section>

        <section id="about" className="scroll-mt-16">
          <div className={cn(wrap, "grid items-center gap-8 py-14 md:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)] md:gap-14 md:py-20")}>
            <div>
              <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">About the foundation</h2>
              <p className="mt-4 leading-relaxed text-muted-foreground">
                {s.name} was founded by {s.founder} to make small, responsible loans easier to reach
                for people who earn their living in and around Kolhapur.
              </p>
              <p className="mt-4 leading-relaxed text-muted-foreground">
                Every client gets a written schedule before the first instalment, a receipt for
                every payment, and one officer who knows their case.
              </p>
            </div>
            <Photo src={artisan} width={800} height={1000} alt="A craftsman stitching Kolhapuri chappals in his workshop" className="aspect-[4/3] w-full rounded-2xl md:aspect-[4/5] md:max-h-[28rem]" />
          </div>
        </section>

        <section id="services" className="scroll-mt-16 bg-background">
          <div className={cn(wrap, "py-14 md:py-20")}>
            <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">Financial services</h2>
            <dl className="mt-8 border-t border-input">
              {services.map((x) => (
                <div key={x.id} className="grid gap-1.5 border-b border-input py-5 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)] md:gap-10">
                  <dt className="font-semibold">{x.name}</dt>
                  <dd className="text-sm leading-relaxed text-muted-foreground">{x.description}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section id="mission" className="scroll-mt-16 bg-brand text-primary-foreground">
          <div className={cn(wrap, "py-14 md:py-20")}>
            <h2 className="text-sm font-medium text-primary-foreground/80">Our mission</h2>
            <p className="mt-4 max-w-3xl text-2xl leading-snug font-semibold tracking-tight text-balance md:text-4xl">
              To help hardworking families borrow with dignity, repay with confidence and build
              something of their own.
            </p>
          </div>
        </section>

        <section id="contact" className="scroll-mt-16">
          <div className={cn(wrap, "py-14 md:py-20")}>
            <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">Contact information</h2>
            <ul className="mt-8 grid gap-6 pr-14 sm:grid-cols-2 lg:grid-cols-4 lg:pr-0">
              {contacts.map(([icon, label, value, href]) => (
                <li key={label}>
                  <Icon name={icon} className="size-5 text-accent-ink" />
                  <p className="mt-2 text-sm text-muted-foreground">{label}</p>
                  {href ? <a href={href} className="font-medium break-words hover:text-brand hover:underline">{value}</a> : <p className="font-medium">{value}</p>}
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <footer className="bg-primary text-sm text-sidebar-foreground">
        <div className={cn(wrap, "grid gap-8 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]")}>
          <div>
            <p className="font-semibold text-primary-foreground">{s.name}</p>
            <p className="mt-2 max-w-xs leading-relaxed">Founded by {s.founder}. Financial assistance for families and small businesses in Kolhapur.</p>
          </div>
          <div>
            <h2 className="font-semibold text-primary-foreground">Contact</h2>
            <p className="mt-2 leading-relaxed">{s.phone}<br /><span className="break-all">{s.email}</span><br />{s.address}</p>
          </div>
          <nav aria-label="Quick links">
            <h2 className="font-semibold text-primary-foreground">Quick links</h2>
            <ul className="mt-2 space-y-1.5">
              {SECTIONS.map(([id, label]) => <li key={id}><a href={`#${id}`} className="hover:text-primary-foreground hover:underline">{label}</a></li>)}
              <li><Link to="/login" className="font-medium text-primary-foreground hover:underline">Admin Login</Link></li>
            </ul>
          </nav>
          <div>
            <h2 className="font-semibold text-primary-foreground">Follow us</h2>
            <ul className="mt-2 space-y-1.5">
              <li><a href={links.instagram} target="_blank" rel="noreferrer" className="hover:text-primary-foreground hover:underline">Instagram</a></li>
              <li><a href={links.whatsapp} target="_blank" rel="noreferrer" className="hover:text-primary-foreground hover:underline">WhatsApp</a></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-primary-foreground/15">
          <p className={cn(wrap, "py-5 pr-20 text-xs")}>Designed and development by SOSynch Ai Tech</p>
        </div>
      </footer>
      <FloatingContacts settings={s} />
    </div>
  );
}
