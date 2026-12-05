"use client";

import { CATEGORIES, type CategoryId } from "@/lib/categories";
import { Icon } from "@/components/icons";

// Tappable category chips. Use it inside RHF's <Controller>.
export function CategoryPicker({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (category: CategoryId) => void;
  error?: string;
}) {
  return (
    <fieldset>
      <legend className="label">Category</legend>
      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((c) => {
          const selected = value === c.value;
          return (
            <button
              key={c.value}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(c.value)}
              className={`pill min-h-10 ${selected ? "border-brand bg-brand text-on-brand hover:bg-brand-strong" : ""}`}
            >
              <Icon name={c.icon} className="size-4" />
              {c.short}
            </button>
          );
        })}
      </div>
      {error && <p className="error-text">{error}</p>}
    </fieldset>
  );
}
