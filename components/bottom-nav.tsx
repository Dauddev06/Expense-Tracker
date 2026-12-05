"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/icons";
import { isActive } from "@/components/nav-links";
import { FabMenu } from "@/components/fab-menu";

type Tab = { href: string; label: string; icon: IconName };
const LEFT_TABS: Tab[] = [
  { href: "/home", label: "Home", icon: "home" },
  { href: "/spendings", label: "Spendings", icon: "receipt" },
];
const RIGHT_TABS: Tab[] = [
  { href: "/expected", label: "Bills", icon: "calendar" },
  { href: "/more", label: "More", icon: "menu" },
];
// Pages reached through "More"
const MORE_PAGES = ["/more", "/accounts", "/money", "/income", "/loans", "/insights", "/settings", "/movements"];

function TabLink({ tab, pathname }: { tab: Tab; pathname: string }) {
  const active =
    tab.href === "/more" ? MORE_PAGES.some((href) => isActive(pathname, href)) : isActive(pathname, tab.href);
  return (
    <Link
      href={tab.href}
      aria-current={active ? "page" : undefined}
      className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-medium transition ${
        active ? "text-brand-ink" : "text-muted hover:text-ink"
      }`}
    >
      <span
        className={`flex h-8 w-12 items-center justify-center rounded-full transition ${active ? "bg-brand-soft" : ""}`}
      >
        <Icon name={tab.icon} className="size-[22px]" />
      </span>
      {tab.label}
    </Link>
  );
}

// Phone navigation: a floating bar near the bottom of the screen, easy to
// reach with your thumb, with the big "+" in the middle.
// Hidden on laptop screens (lg and up), which have the sidebar.
export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-md rounded-[26px] bg-surface/95 px-2 py-1 shadow-[0_10px_30px_rgb(24_24_27/0.12)] ring-1 ring-line backdrop-blur lg:hidden"
    >
      <div className="flex items-center gap-1">
        {LEFT_TABS.map((tab) => (
          <TabLink key={tab.href} tab={tab} pathname={pathname} />
        ))}
        <div className="flex flex-1 justify-center">
          <FabMenu placement="nav" />
        </div>
        {RIGHT_TABS.map((tab) => (
          <TabLink key={tab.href} tab={tab} pathname={pathname} />
        ))}
      </div>
    </nav>
  );
}
