"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CATEGORIES } from "@/lib/categories";
import { formatMoney } from "@/lib/constants";
import { sendJson } from "@/lib/client-fetch";
import { useToast } from "@/components/toast";
import { FormError } from "@/components/form/form-error";
import { Icon } from "@/components/icons";

// One amount box per category. Empty = no budget for it.
// `spent` shows what last month cost, as a hint for a sensible limit.
export function BudgetsForm({
  current,
  lastMonth,
}: {
  current: Record<string, number>;
  lastMonth: Record<string, number>;
}) {
  const router = useRouter();
  const showToast = useToast();
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(CATEGORIES.map((c) => [c.value, current[c.value] ? String(current[c.value]) : ""])),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setServerError(null);
    const budgets: Record<string, number> = {};
    const found: Record<string, string> = {};
    for (const [category, text] of Object.entries(values)) {
      const clean = text.replace(/[,\s]/g, "");
      if (clean === "") continue;
      const amount = Number(clean);
      if (!Number.isFinite(amount) || amount < 0) found[category] = "Enter an amount, like 15000";
      else if (amount > 0) budgets[category] = amount;
    }
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    const { ok, data } = await sendJson("/api/budgets", "PUT", { budgets });
    setSaving(false);
    if (!ok) {
      const fieldErrors = Object.fromEntries(Object.entries(data.fieldErrors ?? {}).map(([k, v]) => [k, v[0]]));
      setErrors(fieldErrors);
      setServerError(Object.keys(fieldErrors).length ? null : (data.message ?? "Could not save. Please try again."));
      return;
    }
    showToast("Budgets saved");
    router.push("/insights");
  }

  return (
    <form onSubmit={save} noValidate className="space-y-4">
      <FormError message={serverError} />
      <ul className="divide-y divide-line-soft">
        {CATEGORIES.map((c) => (
          <li key={c.value} className="flex items-center gap-3 py-3">
            <span
              className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl"
              style={{ background: `${c.color}1f`, color: c.color }}
            >
              <Icon name={c.icon} className="size-5" />
            </span>
            <label htmlFor={`budget-${c.value}`} className="min-w-0 flex-1">
              <span className="block font-medium text-ink">{c.label}</span>
              <span className="block text-xs text-muted">
                {lastMonth[c.value] ? `Last month: ${formatMoney(lastMonth[c.value])}` : "Nothing last month"}
              </span>
            </label>
            <div className="w-36">
              <input
                id={`budget-${c.value}`}
                inputMode="decimal"
                autoComplete="off"
                placeholder="No limit"
                value={values[c.value]}
                onChange={(e) => setValues({ ...values, [c.value]: e.target.value })}
                aria-invalid={errors[c.value] ? true : undefined}
                aria-describedby={errors[c.value] ? `budget-${c.value}-error` : undefined}
                className={`input min-h-11 text-right font-num ${errors[c.value] ? "input-error" : ""}`}
              />
              {errors[c.value] && (
                <p id={`budget-${c.value}-error`} className="error-text text-xs">
                  {errors[c.value]}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
      <div className="form-actions">
        <button type="submit" disabled={saving} className="btn-primary flex-1 sm:flex-none">
          {saving ? "Saving..." : "Save budgets"}
        </button>
        <button type="button" onClick={() => router.back()} className="btn-secondary">
          Cancel
        </button>
      </div>
    </form>
  );
}
