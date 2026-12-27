"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Trees, Users, Search, LayoutDashboard, BookOpen, CalendarDays, Calendar, MessagesSquare, Wallet, Bell, ScrollText, Shield, Clock3, MapPinned, ChartColumn, Download, Scroll, Library, Newspaper } from "lucide-react";
import { cn } from "@/lib/utils";

const links = [
  { href: "/espace", label: "Tableau de bord", icon: LayoutDashboard },
  { href: "/espace/administration", label: "Administration", icon: Shield, adminOnly: true },
  { href: "/espace/redaction", label: "Rédaction", icon: Newspaper, editorOnly: true },
  { href: "/espace/personnes", label: "Personnes", icon: Users },
  { href: "/espace/arbre", label: "Arbre", icon: Trees },
  { href: "/espace/reunions", label: "Réunions", icon: CalendarDays },
  { href: "/espace/evenements", label: "Événements", icon: Calendar },
  { href: "/espace/discussions", label: "Discussions", icon: MessagesSquare },
  { href: "/espace/caisse", label: "Caisse", icon: Wallet },
  { href: "/espace/notifications", label: "Notifications", icon: Bell },
  { href: "/espace/heritage", label: "Héritage", icon: ScrollText },
  { href: "/espace/chronologie", label: "Chronologie", icon: Clock3 },
  { href: "/espace/carte", label: "Carte", icon: MapPinned },
  { href: "/espace/statistiques", label: "Statistiques", icon: ChartColumn },
  { href: "/espace/publications", label: "Publications", icon: Library },
  { href: "/espace/export", label: "Export", icon: Download },
  { href: "/espace/audit", label: "Audit", icon: Scroll, committeeOnly: true },
  { href: "/espace/recherche", label: "Recherche", icon: Search },
  { href: "/histoire", label: "Site public", icon: BookOpen },
];

function isActive(href: string, pathname: string) {
  if (href === "/espace") return pathname === "/espace";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function FamilyNavLinks({
  variant,
  includeAdmin = false,
  includeCommittee = false,
  includeEditor = false,
}: {
  variant: "sidebar" | "scroll";
  includeAdmin?: boolean;
  includeCommittee?: boolean;
  includeEditor?: boolean;
}) {
  const pathname = usePathname();
  const visibleLinks = links.filter((link) => {
    if ("adminOnly" in link && link.adminOnly && !includeAdmin) return false;
    if ("committeeOnly" in link && link.committeeOnly && !includeCommittee) return false;
    if ("editorOnly" in link && link.editorOnly && !includeEditor) return false;
    return true;
  });

  if (variant === "scroll") {
    return (
      <nav className="flex gap-2 overflow-x-auto px-3 pb-3" aria-label="Espace authentifié">
        {visibleLinks.map((link) => {
          const active = isActive(link.href, pathname);
          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full px-3 text-sm",
                active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
              )}
            >
              <link.icon className="size-4" />
              {link.label}
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <nav className="mt-6 grid gap-1" aria-label="Espace authentifié">
      {visibleLinks.map((link) => {
        const active = isActive(link.href, pathname);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm transition-colors",
              active ? "bg-muted font-medium text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <link.icon className="size-4" />
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
