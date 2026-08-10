import { redirect } from "next/navigation";

/**
 * Registration is currently handled by the login flow — entering a new
 * phone number with a name creates the account automatically.
 */
export default function RegisterPage() {
  redirect("/login");
}
