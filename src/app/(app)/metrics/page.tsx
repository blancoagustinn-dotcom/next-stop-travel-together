import { createClient } from "@/lib/supabase/server";
import { currentMonth } from "@/lib/constants";
import MetricsClient from "@/components/metrics/MetricsClient";

export const dynamic = "force-dynamic";

export default async function MetricsPage() {
  const supabase = createClient();
  const { data } = await supabase.from("reels").select("month");

  const months = Array.from(new Set((data ?? []).map((r) => r.month))).sort(
    (a, b) => b.localeCompare(a),
  );
  const initialMonth = months[0] ?? currentMonth();

  return <MetricsClient initialMonth={initialMonth} initialMonths={months} />;
}
