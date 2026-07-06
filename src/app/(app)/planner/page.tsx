import { createClient } from "@/lib/supabase/server";
import { currentMonth } from "@/lib/constants";
import PlannerClient from "@/components/planner/PlannerClient";

export const dynamic = "force-dynamic";

export default async function PlannerPage() {
  const supabase = createClient();
  const { data } = await supabase.from("reels").select("month");

  const months = Array.from(new Set((data ?? []).map((r) => r.month))).sort(
    (a, b) => b.localeCompare(a),
  );
  const initialMonth = months[0] ?? currentMonth();

  return (
    <PlannerClient initialMonth={initialMonth} initialMonths={months} />
  );
}
