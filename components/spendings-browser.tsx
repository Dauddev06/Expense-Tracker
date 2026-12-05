"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { SpendingDTO } from "@/lib/services/spending.service";
import { accountLabel, type AccountInfo } from "@/lib/accounts";
import { categoryInfo } from "@/lib/categories";
import { formatMoney } from "@/lib/constants";
import { Icon } from "@/components/icons";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// "Fri 5 Dec" (with "Today" / "Yesterday" in front when it is)
function dayHeading(date: string, today: string, yesterday: string) {
  const [y, m, d] = date.split("-").map(Number);
  const weekday = DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  const text = `${weekday} ${d} ${MONTHS[m - 1]}`;
  if (date === today) return `Today · ${text}`;
  if (date === yesterday) return `Yesterday · ${text}`;
  return text;
}

type Sort = "newest" | "biggest";

// The month's spendings with search, a filter per account and per category,
// and a choice of order. Everything happens in the browser: the month's list
// is already here, so filtering is instant.
export function SpendingsBrowser({
  spendings,
  accounts,
  today,
  yesterday,
}: {
  spendings: SpendingDTO[];
  accounts: AccountInfo[];
  today: string;
  yesterday: string;
}) {
  // Opened from a bar of the Dashboard chart (/spendings#day-2026-12-04):
  // scroll to that day and make it glow for a moment.
  useEffect(() => {
    function showDay() {
      if (!window.location.hash.startsWith("#day-")) return;
      const el = document.getElementById(window.location.hash.slice(1));
      if (!el) return;
      el.scrollIntoView({ block: "start" });
      el.classList.remove("day-flash");
      void el.offsetWidth; // restart the animation
      el.classList.add("day-flash");
      el.addEventListener("animationend", () => el.classList.remove("day-flash"), { once: true });
    }
    showDay();
    window.addEventListener("hashchange", showDay);
    return () => window.removeEventListener("hashchange", showDay);
  }, []);

  const [query, setQuery] = useState("");
  const [account, setAccount] = useState<string | null>(null);
  const [category, setCategory] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>("newest");

  // Only offer filters that would show something
  const usedAccounts = accounts.filter((a) => spendings.some((s) => s.account === a.value));
  const usedCategories = [...new Set(spendings.map((s) => s.category))].map(categoryInfo);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    // "> 5000" or "<500" filters by amount
    const amountMatch = q.match(/^([<>])\s*([\d,]+)$/);
    const list = spendings.filter((s) => {
      if (account && s.account !== account) return false;
      if (category && s.category !== category) return false;
      if (!q) return true;
      if (amountMatch) {
        const limit = Number(amountMatch[2].replace(/,/g, ""));
        return amountMatch[1] === ">" ? s.amount > limit : s.amount < limit;
      }
      return (
        s.title.toLowerCase().includes(q) ||
        (s.note ?? "").toLowerCase().includes(q) ||
        categoryInfo(s.category).label.toLowerCase().includes(q)
      );
    });
    return sort === "biggest" ? [...list].sort((a, b) => b.amount - a.amount) : list;
  }, [spendings, query, account, category, sort]);

  // Newest first: grouped by day, each day with its own total
  const groups = useMemo(() => {
    if (sort === "biggest") return [{ day: null as string | null, items: shown }];
    const map = new Map<string, SpendingDTO[]>();
    for (const s of shown) map.set(s.spentOn, [...(map.get(s.spentOn) ?? []), s]);
    return [...map.entries()].map(([day, items]) => ({ day: day as string | null, items }));
  }, [shown, sort]);

  const shownTotal = shown.reduce((sum, s) => sum + s.amount, 0);
  const filtering = query.trim() !== "" || account !== null || category !== null;

  return (
    <div className="space-y-4">
      <label className="flex min-h-12 items-center gap-2.5 rounded-2xl bg-surface px-3.5 ring-1 ring-line focus-within:ring-2 focus-within:ring-brand">
        <Icon name="search" className="size-5 text-muted" />
        <span className="sr-only">Search spendings</span>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search, e.g. “lunch” or “> 5000”"
          className="min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-faint [&::-webkit-search-cancel-button]:appearance-none"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="Clear search"
            className="-mr-1.5 flex size-8 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-surface-2 hover:text-ink"
          >
            <Icon name="x" className="size-4" />
          </button>
        )}
      </label>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Filter and order">
        <button
          type="button"
          aria-pressed={!account && !category && sort === "newest"}
          onClick={() => {
            setAccount(null);
            setCategory(null);
            setSort("newest");
          }}
          className={`pill ${!account && !category && sort === "newest" ? "pill-selected" : ""}`}
        >
          All
        </button>
        <button
          type="button"
          aria-pressed={sort === "biggest"}
          onClick={() => setSort(sort === "biggest" ? "newest" : "biggest")}
          className={`pill ${sort === "biggest" ? "pill-selected" : ""}`}
        >
          Biggest first
        </button>
        {usedAccounts.length > 1 &&
          usedAccounts.map((a) => (
            <button
              key={a.value}
              type="button"
              aria-pressed={account === a.value}
              onClick={() => setAccount(account === a.value ? null : a.value)}
              className={`pill ${account === a.value ? "pill-selected" : ""}`}
            >
              {a.label}
            </button>
          ))}
        {usedCategories.length > 1 &&
          usedCategories.map((c) => (
            <button
              key={c.value}
              type="button"
              aria-pressed={category === c.value}
              onClick={() => setCategory(category === c.value ? null : c.value)}
              className={`pill ${category === c.value ? "pill-selected" : ""}`}
            >
              <span aria-hidden="true" className="size-2 rounded-full" style={{ background: c.color }} />
              {c.short}
            </button>
          ))}
      </div>

      {filtering && (
        <p className="px-1 text-sm text-muted" aria-live="polite">
          {shown.length === 1 ? "1 spending" : `${shown.length} spendings`} · {formatMoney(shownTotal)}
        </p>
      )}

      {shown.length === 0 ? (
        <p className="card text-center text-muted">Nothing matches. Try another word or filter.</p>
      ) : (
        groups.map((group) => (
          <section
            key={group.day ?? "all"}
            id={group.day ? `day-${group.day}` : undefined}
            className="scroll-mt-20 rounded-2xl"
            aria-label={group.day ? dayHeading(group.day, today, yesterday) : "Biggest first"}>
            {group.day && (
              <h2 className="group-label mb-2">
                <span>{dayHeading(group.day, today, yesterday)}</span>
                <span className="amount">−{formatMoney(group.items.reduce((s, i) => s + i.amount, 0))}</span>
              </h2>
            )}
            <ul className="card divide-y divide-line-soft px-4 py-1 sm:px-5 sm:py-1">
              {group.items.map((s) => {
                const c = categoryInfo(s.category);
                return (
                  <li key={s.id}>
                    <Link href={`/spendings/${s.id}`} className="list-row -mx-2 min-h-16 rounded-xl px-2 hover:bg-surface-2">
                      <span
                        className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl"
                        style={{ background: `${c.color}1f`, color: c.color }}
                      >
                        <Icon name={c.icon} className="size-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="row-title block truncate">{s.title}</span>
                        <span className="row-meta block truncate">
                          {c.short} · {accountLabel(s.account, accounts)}
                          {group.day ? "" : ` · ${dayHeading(s.spentOn, today, yesterday)}`}
                        </span>
                      </span>
                      <span className="amount text-ink">−{formatMoney(s.amount)}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
