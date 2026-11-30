import { createHash, randomUUID } from "node:crypto";

/** Development Supabase only — mirrored from commercial-catalog / premium-option-a. */
export const EARLY_ACCESS_DEVELOPMENT_HOST = "ajjsyloyihcqdomywhik.supabase.co";

export const EARLY_ACCESS_INTERESTS = [
  "owner-professional",
  "owner-premium",
  "owner-elite",
  "aspiring",
  "undecided",
] as const;

export type EarlyAccessInterest = (typeof EARLY_ACCESS_INTERESTS)[number];

export type EarlyAccessRecord = {
  id: string;
  interest: EarlyAccessInterest;
  contactHash: string | null;
  path: string;
  createdAt: string;
  source: "api";
  charged: false;
  environment: "development";
};

/** Early-access writes are development-only (ajjsyloyihcqdomywhik). */
export function earlyAccessWritesAllowed(
  supabaseUrl: string = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
): boolean {
  try {
    return new URL(supabaseUrl).hostname === EARLY_ACCESS_DEVELOPMENT_HOST;
  } catch {
    return false;
  }
}

export type EarlyAccessInput = {
  interest: string;
  contact?: string;
  path?: string;
  honeypot?: string;
  openedAtMs?: number;
};

const storeKey = "__nchfCommercialEarlyAccessStore";

type GlobalStore = typeof globalThis & {
  [storeKey]?: EarlyAccessRecord[];
};

function records(): EarlyAccessRecord[] {
  const g = globalThis as GlobalStore;
  if (!g[storeKey]) g[storeKey] = [];
  return g[storeKey]!;
}

export function isEarlyAccessInterest(value: string): value is EarlyAccessInterest {
  return (EARLY_ACCESS_INTERESTS as readonly string[]).includes(value);
}

export function hashEarlyAccessContact(contact: string, pepper = process.env.EARLY_ACCESS_PEPPER ?? "nchf-preview-pepper"): string {
  const normalized = contact.trim().toLowerCase();
  return createHash("sha256").update(`${pepper}:${normalized}`).digest("hex");
}

export function prepareEarlyAccessRegistration(input: EarlyAccessInput): {
  ok: true;
  record: EarlyAccessRecord;
} | {
  ok: false;
  error: "invalid-interest" | "spam" | "invalid-contact" | "too-fast";
} {
  if (input.honeypot && input.honeypot.trim()) return { ok: false, error: "spam" };
  if (typeof input.openedAtMs === "number" && Date.now() - input.openedAtMs < 800) {
    return { ok: false, error: "too-fast" };
  }
  if (!isEarlyAccessInterest(input.interest)) return { ok: false, error: "invalid-interest" };
  let contactHash: string | null = null;
  if (input.contact && input.contact.trim()) {
    const contact = input.contact.trim();
    if (contact.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)) {
      return { ok: false, error: "invalid-contact" };
    }
    contactHash = hashEarlyAccessContact(contact);
  }
  const path = (input.path ?? "/early-access").trim().slice(0, 120) || "/early-access";
  return {
    ok: true,
    record: {
      id: randomUUID(),
      interest: input.interest,
      contactHash,
      path: path.startsWith("/") ? path : "/early-access",
      createdAt: new Date().toISOString(),
      source: "api",
      charged: false,
      environment: "development",
    },
  };
}

export function persistEarlyAccessRegistration(record: EarlyAccessRecord): EarlyAccessRecord {
  const list = records();
  list.push(record);
  // Cap memory for serverless isolates.
  if (list.length > 5000) list.splice(0, list.length - 5000);
  return record;
}

export function earlyAccessAggregateCounts(): Record<EarlyAccessInterest, number> & { total: number } {
  const counts = {
    "owner-professional": 0,
    "owner-premium": 0,
    "owner-elite": 0,
    aspiring: 0,
    undecided: 0,
    total: 0,
  };
  for (const row of records()) {
    counts[row.interest] += 1;
    counts.total += 1;
  }
  return counts;
}

export function findEarlyAccessById(id: string): EarlyAccessRecord | null {
  return records().find((row) => row.id === id) ?? null;
}

/** Public response — never includes raw contact or hash. */
export function publicEarlyAccessReceipt(record: EarlyAccessRecord): {
  id: string;
  interest: EarlyAccessInterest;
  createdAt: string;
  charged: false;
  stored: true;
  environment: "development";
} {
  return {
    id: record.id,
    interest: record.interest,
    createdAt: record.createdAt,
    charged: false,
    stored: true,
    environment: "development",
  };
}
