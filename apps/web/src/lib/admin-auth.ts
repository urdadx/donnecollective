import { SERVER_URL } from "./shop";

// Admin sign-in is one shared password; the API answers with a signed session cookie.
export async function adminLogin(password: string): Promise<void> {
  const response = await fetch(`${SERVER_URL}/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
    credentials: "include",
  });
  if (!response.ok) {
    const result = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(result.error ?? "Sign-in failed. Please try again.");
  }
}

export async function adminLogout(): Promise<void> {
  await fetch(`${SERVER_URL}/admin/logout`, { method: "POST", credentials: "include" });
}
