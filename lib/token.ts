export interface TokenUser {
  id?: number | string;
  userId?: number | string;
  user_id?: number | string;
  sub?: number | string;
  username?: string;
  role?: string;
}

export interface TokenPayload extends TokenUser {
  user?: TokenUser;
}

/** Decode the payload of a JWT (no verification, just reading). */
export function decodeToken(token?: string | null): TokenPayload | null {
  try {
    if (!token) return null;
    const binary = atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"));
    // JWT payloads are UTF-8, so names like "Niña" need a real decode
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0))));
  } catch {
    return null;
  }
}
