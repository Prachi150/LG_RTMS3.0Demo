// IOsense session token for this browser tab only (sessionStorage), never baked into the build.
import { ENDPOINTS, IOSENSE } from "./iosense.config";

const KEY = "rtms.iosense.accessToken";

export function getToken(): string | null {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string) {
  try {
    sessionStorage.setItem(KEY, token.trim().replace(/^Bearer\s+/i, ""));
  } catch {
    // storage blocked: the token then lives only until the page reloads
  }
}

export function clearToken() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // nothing stored
  }
}

// An IOsense error body looks like {"success":false,"errors":["…"]}.
export function iosenseError(json: unknown, fallback: string): string {
  const j = json as { errors?: unknown; message?: unknown } | null;
  if (Array.isArray(j?.errors) && j.errors.length) return j.errors.map(String).join("; ");
  if (typeof j?.message === "string" && j.message) return j.message;
  return fallback;
}

// Trade an SSO token (IOsense Profile → Generate Token) for a session token and keep it for this tab.
export async function signInWithSso(ssoToken: string): Promise<void> {
  const sso = ssoToken.trim();
  let res: Response;
  try {
    res = await fetch(`${IOSENSE.apiUrl}${ENDPOINTS.retrieveSsoToken(sso)}`, {
      headers: { Accept: "application/json", organisation: IOSENSE.organisation, "ngsw-bypass": "true" },
    });
  } catch {
    throw new Error(
      `Could not reach IOsense at ${IOSENSE.apiUrl}. Open the dashboard from inside the LG network over http.`
    );
  }
  const json = (await res.json().catch(() => null)) as { success?: boolean; token?: string } | null;
  if (!res.ok || !json?.success || typeof json.token !== "string") {
    throw new Error(`SSO token was not accepted: ${iosenseError(json, `HTTP ${res.status}`)}. Generate a new one and try again.`);
  }
  setToken(json.token);
}

// Session tokens from the IOsense web app are JWE strings ("eyJ…"); SSO tokens are 64 hex characters.
export const looksLikeSessionToken = (v: string) => /^(Bearer\s+)?eyJ/i.test(v.trim());

// Reads a one-time "?token=<ssoToken>" from the address bar (the IOsense SSO link format) and removes it
// so it is not kept in history. Other query parameters and the hash are left as they are.
export function takeSsoFromUrl(): string | null {
  if (typeof window === "undefined" || !window.location.search) return null;
  const params = new URLSearchParams(window.location.search);
  const sso = params.get("token");
  if (!sso) return null;
  params.delete("token");
  const rest = params.toString();
  window.history.replaceState(null, "", window.location.pathname + (rest ? `?${rest}` : "") + window.location.hash);
  return sso;
}
