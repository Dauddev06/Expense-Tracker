"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon, IconTile, type IconName } from "@/components/icons";

const QUICK_ACTIONS: { href: string; label: string; icon: IconName }[] = [
  { href: "/spendings/new", label: "Add spending", icon: "receipt" },
  { href: "/income/new", label: "Add income", icon: "banknote" },
  { href: "/money/move", label: "Move money", icon: "move" },
  { href: "/expected/new", label: "Add a bill", icon: "calendar" },
  { href: "/loans/new", label: "Add loan", icon: "users" },
];

// The "+" button and its quick menu of common actions.
//   placement="nav":    the big centre button inside the phone tab bar
//   placement="sidebar": a full-width "Add" button at the top of the laptop sidebar
export function FabMenu({ placement }: { placement: "nav" | "sidebar" }) {
  const [open, setOpen] = useState(false);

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
        className="relative z-50"
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
        }}
      >
        {open && (
          <ul
            id={menuId}
            className={`w-72 overflow-hidden rounded-3xl bg-surface p-1.5 shadow-xl ring-1 ring-line ${
              placement === "nav" ? "fixed inset-x-0 bottom-28 mx-auto" : "absolute top-full left-0 mt-2"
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
          aria-label={placement === "nav" ? (open ? "Close quick menu" : "Add something") : undefined}
          onClick={() => setOpen(!open)}
          className={
            placement === "nav"
              ? "flex size-14 items-center justify-center rounded-full bg-brand text-on-brand shadow-lg shadow-brand/35 transition hover:bg-brand-strong active:scale-95"
              : "btn-primary w-full"
          }
        >
          <Icon name={open ? "x" : "plus"} className={placement === "nav" ? "size-6" : "size-4"} />
          {placement === "sidebar" && (open ? "Close" : "Add")}
        </button>
      </div>
    </>
  );
}
