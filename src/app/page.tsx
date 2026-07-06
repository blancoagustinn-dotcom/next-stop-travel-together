import { redirect } from "next/navigation";

// La raíz redirige al planner. El middleware manda al login si no hay sesión.
export default function Home() {
  redirect("/planner");
}
