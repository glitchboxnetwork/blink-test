/** Turns what someone typed into a public web address, or explains why it can't be one. */
export function readAddress(typed: string): { url: string; host: string } | { error: string } {
  const text = typed.trim();
  if (text === "") return { error: "Paste the address of a website first." };
  if (text.length > 500) return { error: "That address is too long." };
  let parsed: URL;
  try {
    parsed = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return { error: "That doesn't look like a web address. Try something like example.com." };
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { error: "Only http and https addresses work." };
  }
  if (parsed.username !== "" || parsed.password !== "") {
    return { error: "Leave the user name and password out of the address." };
  }
  const host = parsed.hostname.toLowerCase();
  const isNumber = /^[\d.]+$/.test(host) || host.startsWith("[");
  const isPrivate = /(^|\.)(localhost|local|internal|test|invalid)$/.test(host);
  if (isNumber || isPrivate || !/\.[a-z][a-z0-9-]+$/.test(host)) {
    return { error: "That site isn't on the public web, so we can't take its picture." };
  }
  parsed.hash = "";
  return { url: parsed.toString(), host: host.replace(/^www\./, "") };
}
