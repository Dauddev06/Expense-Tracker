"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Icon, IconTile, type IconName } from "@/components/icons";

const QUICK_ACTIONS: { href: string; label: string; icon: IconName }[] = [
  { href: "/spendings/new", label: "Add spending", icon: "receipt" },
  { href: "/income/new", label: "Add income", icon: "banknote" },
  { href: "/money/move", label: "Move money", icon: "move" },
  { href: "/expected/new", label: "Add a bill or expected expense", icon: "calendar" },
  { href: "/loans/new", label: "Add loan", icon: "users" },
];

// The floating "+" button on laptops is only shown on the main list pages
const MAIN_PAGES = ["/home", "/spendings", "/expected", "/income", "/loans", "/accounts", "/insights"];

// The "+" button and its quick menu of common actions.
//   placement="nav":    the big centre button inside the phone tab bar
//   placement="corner": a round button in the bottom-right corner (laptops)
export function FabMenu({ placement }: { placement: "nav" | "corner" }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const isAccountPage = /^\/accounts\/(current|savings|pocket|sadqa|sv_[a-z0-9]+)$/.test(pathname);
  if (placement === "corner" && !MAIN_PAGES.includes(pathname) && !isAccountPage) return null;

  const menuId = `quick-menu-${placement}`;
  return (
    <>
      {open && (
        // Tapping anywhere outside the menu closes it
        <button
          type="button"
          aria-label="Close menu"
          tabIndex={-1}
          className="fixed inset-0 z-40 cursor-default bg-overlay"
          onClick={() => setOpen(false)}
        />
      )}
      <div
        className={placement === "corner" ? "fixed right-8 bottom-8 z-50 hidden flex-col items-end gap-3 lg:flex" : "relative z-50"}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
        }}
      >
        {open && (
          <ul
            id={menuId}
            className={`w-72 overflow-hidden rounded-3xl bg-surface p-1.5 shadow-xl ring-1 ring-line ${
              placement === "nav" ? "fixed inset-x-0 bottom-28 mx-auto" : ""
            }`}
          >
            {QUICK_ACTIONS.map((action) => (
              <li key={action.href}>
                <Link
                  href={action.href}
                  onClick={() => setOpen(false)}
                  className="flex min-h-12 items-center gap-3 rounded-2xl px-2.5 py-2 font-medium text-ink hover:bg-surface-2"
                >
                  <IconTile name={action.icon} tone="bg-brand-soft text-brand-ink" size="sm" />
                  {action.label}
                </Link>
              </li>
            ))}
          </ul>
        )}
        <button
          type="button"
          aria-expanded={open}
          aria-controls={menuId}
          aria-label={open ? "Close quick menu" : "Add something"}
          onClick={() => setOpen(!open)}
          className={`flex items-center justify-center bg-brand text-on-brand shadow-lg shadow-brand/35 transition hover:bg-brand-strong active:scale-95 ${
            placement === "nav" ? "size-14 rounded-full" : "size-14 rounded-2xl"
          }`}
        >
          <Icon name={open ? "x" : "plus"} className="size-6" />
        </button>
      </div>
    </>
  );
}
