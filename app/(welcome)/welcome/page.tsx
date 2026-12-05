import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { hasOpeningBalances } from "@/lib/services/ledger.service";
import { getSettings } from "@/lib/services/settings.service";
import { getBalances } from "@/lib/services/balance.service";
import { currentChapter } from "@/lib/dates";
import { WelcomeFlow } from "@/components/welcome-flow";


export const metadata = { title: "Welcome" };
export default async function WelcomePage({ searchParams }: PageProps<"/welcome">) {
  const { step } = await searchParams;
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  // Step 1 saves the starting balances. The flow puts ?step=2 / ?step=3 in
  // the URL as it moves on, so a reload in the middle comes back to the same
  // step instead of skipping the Sadqa and income steps.
  const started = await hasOpeningBalances(user.id);
  const resumeStep = step === "2" ? 2 : step === "3" ? 3 : null;
  // Already set up (and not in the middle of the flow)? Nothing to welcome.
  if (started && !resumeStep) redirect("/home");

  const [settings, balances] = await Promise.all([getSettings(user.id), started ? getBalances(user.id) : null]);
  return (
    <WelcomeFlow
      name={user.name}
      chapter={currentChapter()}
      sadqaPercent={settings.sadqaPercent}
      initialStep={started && resumeStep ? resumeStep : 1}
      initialBalances={balances ?? undefined}
    />
  );
}
