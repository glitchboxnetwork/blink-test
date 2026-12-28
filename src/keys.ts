import { ConvexError } from "convex/values";

function randomKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

const inMemory = new Map<string, string>();

// Private windows can refuse storage. The keys then last until the tab closes.
function read(name: string) {
  try {
    return localStorage.getItem(name) ?? inMemory.get(name) ?? null;
  } catch {
    return inMemory.get(name) ?? null;
  }
}
function write(name: string, value: string) {
  inMemory.set(name, value);
  try {
    localStorage.setItem(name, value);
  } catch {
    // Kept in memory above.
  }
}

/** A random id for this browser, so each person gets one look at each test. */
export function visitorId() {
  let id = read("blink:visitor");
  if (id === null) {
    id = randomKey();
    write("blink:visitor", id);
  }
  return id;
}

export const newOwnerKey = randomKey;

export function rememberTest(slug: string, ownerKey: string) {
  write(`blink:owner:${slug}`, ownerKey);
}

/** The key that opens the results: from the private link if there is one, else from this browser. */
export function ownerKeyFor(slug: string) {
  const fromLink = new URLSearchParams(location.hash.slice(1)).get("key");
  if (fromLink !== null) rememberTest(slug, fromLink);
  return fromLink ?? read(`blink:owner:${slug}`);
}

export function messageFrom(error: unknown) {
  return error instanceof ConvexError && typeof error.data === "string"
    ? error.data
    : "Something went wrong on our side. Try again.";
}
