"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/dashboard", label: "Overview" },
  { href: "/discover", label: "Discover" },
  { href: "/storefront/manage", label: "Storefront" },
  { href: "/enquiries", label: "Enquiries" },
  { href: "/orders", label: "Orders" },
  { href: "/settings/organization", label: "Organization" },
];

export function AppNavigation() {
  const pathname = usePathname();

  return (
    <nav className="app-navigation" aria-label="Main navigation">
      <div className="app-navigation-inner">
        {items.map((item) => {
          const active = pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <Link
              key={item.href}
              href={item.href}
              className={active ? "app-nav-link active" : "app-nav-link"}
              aria-current={active ? "page" : undefined}
            >
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
