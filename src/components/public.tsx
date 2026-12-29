import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { Settings } from "@/lib/erp/types";
import { Icon, type IconName } from "./erp/icons";

/** A photo that leaves its coloured background in place when it cannot load. */
export function Photo({
  src,
  alt,
  width,
  height,
  className,
  first,
}: {
  src: string;
  alt: string;
  width: number;
  height: number;
  className?: string;
  /** The first image on the page loads before everything else. */
  first?: boolean;
}) {
  const ref = useRef<HTMLImageElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const img = ref.current;
    // The image may have failed before React attached its error handler.
    if (img?.complete && img.naturalWidth === 0) setFailed(true);
  }, []);
  return (
    <img
      ref={ref}
      src={src}
      alt={alt}
      width={width}
      height={height}
      {...(first ? { fetchPriority: "high" as const } : { loading: "lazy" as const })}
      onError={() => setFailed(true)}
      className={cn("bg-brand object-cover", failed && "invisible", className)}
    />
  );
}

export const contactLinks = (s: Settings) => ({
  instagram: `https://www.instagram.com/${encodeURIComponent(s.instagram)}/`,
  whatsapp: `https://wa.me/${s.whatsapp.replace(/\D/g, "")}`,
  call: `tel:${s.phone.replace(/[^\d+]/g, "")}`,
  email: `mailto:${s.email}`,
});

export function FloatingContacts({ settings }: { settings: Settings }) {
  const l = contactLinks(settings);
  const items: [IconName, string, string, string][] = [
    ["instagram", "Instagram", l.instagram, "bg-danger-ink"],
    ["whatsapp", "WhatsApp", l.whatsapp, "bg-success-ink"],
    ["phone", "Call us", l.call, "bg-brand"],
  ];
  return (
    <div className="fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 flex flex-col gap-2.5 md:right-6 md:bottom-6">
      {items.map(([icon, label, href, tone]) => (
        <a
          key={icon}
          href={href}
          aria-label={label}
          {...(icon === "phone" ? {} : { target: "_blank", rel: "noreferrer" })}
          className={cn(
            "group relative inline-flex size-12 items-center justify-center rounded-full border-2 border-card text-primary-foreground shadow-pop transition-transform duration-200 hover:-translate-y-0.5 hover:scale-105",
            tone,
          )}
        >
          <Icon name={icon} className="size-[1.375rem]" />
          <span className="pointer-events-none absolute right-full mr-2.5 hidden rounded-md bg-primary px-2.5 py-1 text-xs font-medium whitespace-nowrap opacity-0 transition-opacity group-hover:opacity-100 md:block">
            {label}
          </span>
        </a>
      ))}
    </div>
  );
}
