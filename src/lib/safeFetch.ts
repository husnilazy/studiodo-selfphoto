import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";

// Loopback, private, link-local, CGNAT, multicast and other non-public ranges. BlockList also matches the IPv4 rules against
// IPv4-mapped IPv6 in any spelling ([::ffff:127.0.0.1] is rewritten by the URL parser to [::ffff:7f00:1]).
const blocked = new BlockList();
for (const [net, bits] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 16], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 3]] as const) blocked.addSubnet(net, bits, "ipv4");
// ::/96 (incl. :: and ::1), NAT64, 6to4, unique-local, link/site-local, multicast.
for (const [net, bits] of [["::", 96], ["64:ff9b::", 96], ["64:ff9b:1::", 48], ["2002::", 16], ["fc00::", 7], ["fe80::", 10], ["fec0::", 10], ["ff00::", 8]] as const)
  blocked.addSubnet(net, bits, "ipv6");

/** True for any address that is not a public one, and for anything that is not an IP at all. */
export function isPrivateIp(ip: string): boolean {
  const a = ip.replace(/^\[|\]$/g, "");
  const family = isIP(a);
  return !family || blocked.check(a, family === 4 ? "ipv4" : "ipv6");
}

async function assertPublicHttps(u: URL) {
  if (u.protocol !== "https:") throw new Error("Link tidak diizinkan");
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal") || host.endsWith(".localhost")) throw new Error("Link tidak diizinkan");
  if (u.port && u.port !== "443") throw new Error("Link tidak diizinkan");
  const addrs = isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
  if (!addrs.length || addrs.some((x) => isPrivateIp(x.address))) throw new Error("Link tidak diizinkan");
}

/**
 * fetch() for a user-supplied URL: https only, the host must resolve to public addresses, and every redirect hop is checked again
 * (a plain `redirect: "follow"` would let a public page bounce the server to an internal address).
 */
export async function safeFetch(raw: string | URL, init: RequestInit = {}, maxHops = 3): Promise<Response> {
  let u = new URL(raw);
  for (let hop = 0; hop <= maxHops; hop++) {
    await assertPublicHttps(u);
    const res = await fetch(u, { ...init, redirect: "manual", signal: init.signal ?? AbortSignal.timeout(15_000) });
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      u = new URL(res.headers.get("location")!, u);
      continue;
    }
    return res;
  }
  throw new Error("Terlalu banyak pengalihan");
}
