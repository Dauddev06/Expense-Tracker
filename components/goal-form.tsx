"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { savingsAccountsOf, type Balances } from "@/lib/accounts";
import { applyServerErrors, sendJson } from "@/lib/client-fetch";
import { useAccounts } from "@/components/accounts-context";
import { useToast } from "@/components/toast";
import { AmountField, amountRules } from "@/components/form/amount-field";
import { AccountPicker } from "@/components/form/account-picker";
import { FormError } from "@/components/form/form-error";

export type GoalFormValues = { name: string; target: number; account: string; targetDate: string };

// Add or change a savings goal. Progress comes from the linked account's
// balance, so there is nothing to update by hand afterwards.
export function GoalForm({
  goalId,
  defaultValues,
  balances,
}: {
  goalId?: string;
  defaultValues?: GoalFormValues;
  balances: Balances;
}) {
  const router = useRouter();
  const showToast = useToast();
  const accounts = useAccounts();
  const options = savingsAccountsOf(accounts);
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    control,
    handleSubmit,
    setError,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<GoalFormValues>({
    defaultValues: defaultValues ?? {
      name: "",
      target: undefined as unknown as number,
      account: "savings",
      targetDate: "",
    },
  });

  async function onSubmit(values: GoalFormValues) {
    setServerError(null);
    const { ok, data } = await sendJson(goalId ? `/api/goals/${goalId}` : "/api/goals", goalId ? "PATCH" : "POST", {
      ...values,
      targetDate: values.targetDate || null,
    });
    if (!ok) {
      setServerError(applyServerErrors(data, setError, Object.keys(getValues())));
      return;
    }
    showToast(goalId ? "Goal saved" : "Goal added");
    router.push("/insights");
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      <FormError message={serverError} />
      <div>
        <label htmlFor="name" className="label">
          What are you saving for?
        </label>
        <input
          id="name"
          autoFocus
          className={`input ${errors.name ? "input-error" : ""}`}
          placeholder="e.g. Umrah, new laptop, emergency fund"
          {...register("name", {
            required: "Give the goal a name",
            maxLength: { value: 60, message: "Keep it under 60 characters" },
          })}
        />
        {errors.name && <p className="error-text">{errors.name.message}</p>}
      </div>

      <AmountField id="target" label="How much do you need?" registration={register("target", amountRules())} error={errors.target?.message} />

      <Controller
        name="account"
        control={control}
        render={({ field }) => (
          <AccountPicker
            label="Saved in"
            value={field.value}
            onChange={field.onChange}
            options={options}
            balances={balances}
            error={errors.account?.message}
          />
        )}
      />

      <div>
        <label htmlFor="targetDate" className="label">
          By when? <span className="font-normal text-muted">(optional)</span>
        </label>
        <input id="targetDate" type="date" className="input" {...register("targetDate")} />
        <p className="hint-text">With a date, we show how much to put away each month.</p>
      </div>

      <div className="form-actions">
        <button type="submit" disabled={isSubmitting} className="btn-primary flex-1 sm:flex-none">
          {isSubmitting ? "Saving..." : goalId ? "Save goal" : "Add goal"}
        </button>
        <button type="button" onClick={() => router.back()} className="btn-secondary">
          Cancel
        </button>
      </div>
    </form>
  );
}
