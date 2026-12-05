import type { IconName } from "@/components/icons";

// What a spending was for. Stored in spendings.category (varchar 30).
// Spendings saved before categories came back are all "other".
// `color` is a fixed hex: it paints chart slices and budget bars, and works
// on both the light and the dark theme.
export const CATEGORIES = [
  { value: "food", label: "Food & eating out", short: "Food", icon: "utensils", color: "#4f46e5" },
  { value: "groceries", label: "Groceries", short: "Groceries", icon: "cart", color: "#0ea5e9" },
  { value: "transport", label: "Transport & fuel", short: "Transport", icon: "car", color: "#10b981" },
  { value: "bills", label: "Bills & utilities", short: "Bills", icon: "bolt", color: "#f59e0b" },
  { value: "shopping", label: "Shopping", short: "Shopping", icon: "bag", color: "#ec4899" },
  { value: "health", label: "Health", short: "Health", icon: "pill", color: "#ef4444" },
  { value: "education", label: "Education", short: "Education", icon: "book", color: "#8b5cf6" },
  { value: "family", label: "Family & gifts", short: "Family", icon: "gift", color: "#14b8a6" },
  { value: "fun", label: "Fun & outings", short: "Fun", icon: "film", color: "#f97316" },
  { value: "other", label: "Other", short: "Other", icon: "tag", color: "#a1a1aa" },
] as const satisfies readonly {
  value: string;
  label: string;
  short: string;
  icon: IconName;
  color: string;
}[];

export type CategoryId = (typeof CATEGORIES)[number]["value"];
export type CategoryInfo = (typeof CATEGORIES)[number];

export const CATEGORY_IDS: CategoryId[] = CATEGORIES.map((c) => c.value);

export function isCategory(value: unknown): value is CategoryId {
  return typeof value === "string" && (CATEGORY_IDS as string[]).includes(value);
}

// Unknown values (old rows, typos) show as "Other"
export function categoryInfo(value: string): CategoryInfo {
  return CATEGORIES.find((c) => c.value === value) ?? CATEGORIES[CATEGORIES.length - 1];
}
