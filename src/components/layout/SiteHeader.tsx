import { getSessionUser } from "@/lib/auth/session";
import { SiteHeaderClient } from "./SiteHeaderClient";

export async function SiteHeader() {
  const user = await getSessionUser();
  return <SiteHeaderClient user={user} />;
}
