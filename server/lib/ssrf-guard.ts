/**
 * SSRF / URL safety guard.
 *
 * Call `validateExternalUrl(url)` before making any outbound HTTP request
 * where the URL is partially or fully user-controlled.
 *
 * Blocks:
 * - Non-http(s) protocols (file://, ftp://, gopher://, etc.)
 * - localhost and loopback addresses (127.x.x.x, ::1)
 * - Private RFC-1918 ranges (10.x, 172.16-31.x, 192.168.x)
 * - Link-local / APIPA (169.254.x.x) — includes AWS/GCP metadata endpoints
 * - IPv6 private/link-local ranges
 * - Bare hostnames without a TLD (internal hostnames)
 *
 * Returns { ok: true } or { ok: false, reason: string }.
 */

import { URL } from "url";
import dns from "dns/promises";
import net from "net";

const BLOCKED_RANGES = [
  // IPv4 private / loopback / link-local
  /^127\./,
  /^10\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^192\.168\./,
  /^169\.254\./,     // link-local / AWS metadata
  /^0\./,
  /^::1$/,
  /^fc[0-9a-f]{2}:/i, // IPv6 ULA
  /^fe[89ab][0-9a-f]:/i, // IPv6 link-local
];

const ALLOWED_PROTOCOLS = new Set(["http:", "https:"]);

export type UrlCheckResult = { ok: true; url: URL } | { ok: false; reason: string };

/**
 * Synchronous check on the URL string itself (protocol + hostname pattern).
 * Does NOT do a DNS lookup — fast, suitable for use as a first pass.
 */
export function checkUrlString(rawUrl: string): UrlCheckResult {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { ok: false, reason: "Invalid URL format" };
  }

  if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
    return { ok: false, reason: `Protocol '${parsed.protocol}' is not allowed` };
  }

  const host = parsed.hostname.toLowerCase();

  // Block bare hostnames (no dot = likely internal)
  if (!host.includes(".") && host !== "localhost") {
    // Allow numeric IPs that don't contain dots only if they pass the IP check below
    if (!/^[0-9]+$/.test(host)) {
      return { ok: false, reason: "Bare hostname not allowed" };
    }
  }

  // Block localhost variants
  if (host === "localhost" || host === "0.0.0.0") {
    return { ok: false, reason: "Loopback address not allowed" };
  }

  // Check IPv4 directly
  if (net.isIPv4(host)) {
    for (const pattern of BLOCKED_RANGES) {
      if (pattern.test(host)) {
        return { ok: false, reason: "Private or reserved IP address not allowed" };
      }
    }
  }

  // Check IPv6 directly (strip brackets)
  const ipv6 = host.startsWith("[") ? host.slice(1, -1) : host;
  if (net.isIPv6(ipv6)) {
    if (ipv6 === "::1") return { ok: false, reason: "Loopback address not allowed" };
    for (const pattern of BLOCKED_RANGES) {
      if (pattern.test(ipv6)) {
        return { ok: false, reason: "Private or reserved IPv6 address not allowed" };
      }
    }
  }

  return { ok: true, url: parsed };
}

/**
 * Full check: URL string validation + DNS resolution check.
 * Use this before any outbound HTTP request where the URL is user-controlled.
 * Async because it performs a DNS lookup.
 */
export async function validateExternalUrl(rawUrl: string): Promise<UrlCheckResult> {
  const stringCheck = checkUrlString(rawUrl);
  if (!stringCheck.ok) return stringCheck;

  const host = stringCheck.url.hostname;

  // Skip DNS lookup for direct IPs (already checked above)
  if (net.isIPv4(host) || net.isIPv6(host.replace(/^\[|\]$/g, ""))) {
    return stringCheck;
  }

  // Resolve DNS and check all resolved addresses
  try {
    const addresses = await dns.resolve4(host).catch(() => [] as string[]);
    const addresses6 = await dns.resolve6(host).catch(() => [] as string[]);
    const all = [...addresses, ...addresses6];

    for (const ip of all) {
      for (const pattern of BLOCKED_RANGES) {
        if (pattern.test(ip)) {
          return { ok: false, reason: `Hostname resolves to private/reserved IP: ${ip}` };
        }
      }
    }
  } catch {
    // DNS failure — fail open to avoid false positives on valid external URLs
    // For high-security contexts flip this to fail closed
  }

  return stringCheck;
}
