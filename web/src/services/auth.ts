// SPDX-License-Identifier: Apache-2.0
import Keycloak from "keycloak-js";

const REFRESH_EVERY = 30_000;
const RETRY_AFTER = 5_000;
const HOME = `${location.origin}/apps/calendar/`;
const SILENT_CHECK = `${HOME}silent-check-sso.html`;

export const ACCOUNT_PAGE = `${location.origin}/auth/realms/saigonos/account/`;
export const USER_ROLE = "calendar.nguoi-dung";
export const ADMIN_ROLE = "calendar.quan-tri";

export const keycloak = new Keycloak({ url: `${location.origin}/auth`, realm: "saigonos", clientId: "calendar" });

const listeners = new Set<() => void>();
let expired = false;

export function onExpired(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function expire(): void {
  if (!expired) {
    expired = true;
    listeners.forEach((listener) => listener());
  }
}

async function refresh(retry: boolean): Promise<void> {
  try {
    await keycloak.updateToken(-1);
  } catch {
    if (retry && keycloak.authenticated) {
      setTimeout(() => void refresh(false), RETRY_AFTER);
    } else {
      expire();
    }
  }
}

export async function start(): Promise<void> {
  const signedIn = await keycloak.init({
    onLoad: "check-sso",
    silentCheckSsoRedirectUri: SILENT_CHECK,
    pkceMethod: "S256",
    checkLoginIframe: false,
  });
  if (!signedIn) {
    await keycloak.login({ redirectUri: location.href });
    await new Promise(() => undefined);
  }
  setInterval(() => void refresh(true), REFRESH_EVERY);
}

export async function token(): Promise<string> {
  try {
    await keycloak.updateToken(30);
  } catch {
    expire();
  }
  return keycloak.token ?? "";
}

export function roles(): string[] {
  return keycloak.tokenParsed?.realm_access?.roles ?? [];
}

export function hasAppRole(): boolean {
  return roles().some((role) => role === USER_ROLE || role === ADMIN_ROLE);
}

export function isAdmin(): boolean {
  return roles().includes(ADMIN_ROLE);
}

export function username(): string {
  return (keycloak.tokenParsed?.preferred_username as string | undefined) ?? "";
}

export function fullName(): string {
  const claims = keycloak.tokenParsed as { family_name?: string; given_name?: string } | undefined;
  const parts = [claims?.family_name, claims?.given_name].filter(Boolean);
  return parts.length > 0 ? parts.join(" ") : username();
}

export function verifiedEmail(): string | undefined {
  const claims = keycloak.tokenParsed as { email?: string; email_verified?: boolean } | undefined;
  return claims?.email_verified ? claims.email : undefined;
}

export function login(): void {
  void keycloak.login({ redirectUri: HOME });
}

export function logout(): void {
  void keycloak.logout({ redirectUri: HOME });
}
