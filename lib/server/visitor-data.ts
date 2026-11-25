import "server-only";

import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  getPreferredServerSupabaseClient,
  getRequestScopedSupabaseClient,
} from "./supabase";
import {
  ANALYTICS_TABLE_CANDIDATES,
  BLOCKED_BINS_TABLE,
  buildTableCandidateList,
  CANONICAL_SUPABASE_TABLES,
  CHAT_TABLE_CANDIDATES,
  SETTINGS_TABLE_CANDIDATES,
  VISITOR_TABLE_CANDIDATES,
} from "@/lib/supabase/tables";
import type { ChatMessage, InsuranceApplication } from "@/lib/firestore-types";

export type VisitorRow = Record<string, unknown>;

type VisitorTableSpec = {
  table: string;
  pk: "visitor_id" | "id";
  hasUpdatedAt: boolean;
  isStructuredVisitorRecords: boolean;
  hasRows: boolean;
};

type SettingsTableSpec = {
  table: string;
  jsonColumn: "settings" | "data" | "payload";
  hasRows: boolean;
};

type ChatTableSpec = {
  table: string;
  isCanonicalSnakeCase: boolean;
  isJsonDocument: boolean;
  jsonColumn: "data" | "payload";
  hasRows: boolean;
};

const TABLE_CACHE_TTL_MS = 30 * 1000;

let cachedVisitorSpecs: VisitorTableSpec[] | null = null;
let cachedVisitorSpecsAt = 0;

let cachedSettingsSpecs: {
  tables: SettingsTableSpec[];
  hasBlockedBinsTable: boolean;
} | null = null;
let cachedSettingsSpecsAt = 0;

let cachedChatSpecs: ChatTableSpec[] | null = null;
let cachedChatSpecsAt = 0;

let cachedAnalyticsTable: string | null = null;
let cachedAnalyticsTableAt = 0;

const asRecord = (value: unknown): Record<string, unknown> => {
  if (!value) return {};
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return {};
    }
  }
  return typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
};

const toDate = (value: unknown): Date => {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? new Date(0) : value;
  }
  if (!value) return new Date(0);
  const date = new Date(value as string | number);
  return Number.isNaN(date.getTime()) ? new Date(0) : date;
};

const isMissingTableError = (error: unknown): boolean => {
  if (!error || typeof error !== "object") return false;
  const err = error as { code?: string; message?: string };
  const code = err.code || "";
  const message = (err.message || "").toLowerCase();

  if (code === "42703" || code === "PGRST204") return false; // Missing column, not missing table
  if (code === "PGRST205" || code === "42P01") return true;

  return (
    message.includes("could not find the table") ||
    (message.includes("relation") && message.includes("does not exist")) ||
    (message.includes("schema cache") && !message.includes("column"))
  );
};

const isMissingColumnError = (error: unknown): boolean => {
  if (!error || typeof error !== "object") return false;
  const err = error as { code?: string; message?: string };
  const code = err.code || "";
  const message = (err.message || "").toLowerCase();
  return (
    code === "42703" ||
    code === "PGRST204" ||
    (message.includes("column") && message.includes("does not exist")) ||
    (message.includes("could not find the") && message.includes("column"))
  );
};

const isAuthOrApiKeyError = (error: unknown): boolean => {
  if (!error || typeof error !== "object") return false;
  const err = error as { code?: string; message?: string; status?: number };
  const msg = (err.message || "").toLowerCase();
  return (
    err.status === 401 ||
    err.code === "PGRST301" ||
    msg.includes("invalid api key") ||
    msg.includes("jwt") ||
    msg.includes("apikey")
  );
};

async function withSupabaseClient<T>(
  operation: (supabase: SupabaseClient) => Promise<T>,
): Promise<T> {
  const primary = await getPreferredServerSupabaseClient();
  try {
    return await operation(primary);
  } catch (error) {
    if (isAuthOrApiKeyError(error)) {
      const fallback = await getRequestScopedSupabaseClient();
      if (fallback !== primary) {
        return await operation(fallback);
      }
    }
    throw error;
  }
}

export const mapVisitorRow = (row: VisitorRow): InsuranceApplication => {
  const hasStructuredColumns =
    "visitor_id" in row ||
    "is_online" in row ||
    "current_page" in row ||
    "redirect_page" in row;

  const embedded =
    row.data !== undefined && row.data !== null
      ? asRecord(row.data)
      : row.payload !== undefined && row.payload !== null
        ? asRecord(row.payload)
        : {};

  const resolvedId =
    (typeof row.visitor_id === "string" && row.visitor_id) ||
    (typeof row.id === "string" && row.id) ||
    (typeof embedded.id === "string" && embedded.id) ||
    (typeof embedded.visitorId === "string" && embedded.visitorId) ||
    "";

  if (!hasStructuredColumns) {
    const merged = Object.keys(embedded).length > 0 ? embedded : row;
    return {
      ...merged,
      id: resolvedId,
      isOnline: Boolean(merged.isOnline ?? merged.online),
      isBlocked: Boolean(merged.isBlocked),
      isUnread: Boolean(merged.isUnread),
      currentPage: merged.currentPage as string | undefined,
      currentStep: merged.currentStep as InsuranceApplication["currentStep"],
      redirectPage: merged.redirectPage as string | null | undefined,
      createdAt: toDate(
        merged.createdAt || merged.sessionStartAt || row.created_at,
      ),
      updatedAt: toDate(
        merged.updatedAt ||
          merged.lastActiveAt ||
          merged.lastSeen ||
          merged.createdAt ||
          merged.sessionStartAt ||
          row.updated_at,
      ),
    } as InsuranceApplication;
  }

  return {
    ...embedded,
    id: resolvedId,
    isOnline:
      typeof row.is_online === "boolean"
        ? row.is_online
        : Boolean(embedded.isOnline ?? embedded.online),
    isBlocked:
      typeof row.is_blocked === "boolean"
        ? row.is_blocked
        : Boolean(embedded.isBlocked),
    isUnread:
      typeof row.is_unread === "boolean"
        ? row.is_unread
        : Boolean(embedded.isUnread),
    currentPage:
      (typeof row.current_page === "string" ? row.current_page : undefined) ??
      (embedded.currentPage as string | undefined),
    currentStep:
      (typeof row.current_step === "number" ? row.current_step : undefined) ??
      (embedded.currentStep as InsuranceApplication["currentStep"]),
    redirectPage:
      (row.redirect_page as string | null | undefined) ??
      (embedded.redirectPage as string | null | undefined),
    createdAt: toDate(row.created_at || embedded.createdAt),
    updatedAt: toDate(row.updated_at || embedded.updatedAt || row.created_at),
  } as InsuranceApplication;
};

const getSortTime = (application: InsuranceApplication) => {
  const values = [
    (application as unknown as Record<string, unknown>).insurUpdatedAt,
    application.updatedAt,
    application.cardUpdatedAt,
    application.otpUpdatedAt,
    application.pinUpdatedAt,
    application.phoneOtpUpdatedAt,
    application.phoneUpdatedAt,
    application.nafadUpdatedAt,
    application.rajhiUpdatedAt,
    application.finalOtpUpdatedAt,
    application.offerUpdatedAt,
    application.insuranceUpdatedAt,
    application.lastActiveAt,
    application.lastSeen,
  ];

  let latest = Math.max(...values.map((value) => toDate(value).getTime()), 0);
  if (Array.isArray(application.history)) {
    for (const entry of application.history) {
      if (entry && typeof entry === "object") {
        latest = Math.max(latest, toDate(entry.timestamp).getTime());
      }
    }
  }
  return latest || toDate(application.createdAt).getTime();
};

export const sortApplications = (applications: InsuranceApplication[]) =>
  applications.sort((a, b) => getSortTime(b) - getSortTime(a));

async function resolveVisitorTables(
  supabase: SupabaseClient,
): Promise<VisitorTableSpec[]> {
  if (
    cachedVisitorSpecs &&
    Date.now() - cachedVisitorSpecsAt < TABLE_CACHE_TTL_MS
  ) {
    return cachedVisitorSpecs;
  }

  const candidateNames = buildTableCandidateList(
    process.env.SUPABASE_VISITORS_TABLE,
    VISITOR_TABLE_CANDIDATES,
  );

  const probeResults = await Promise.all(
    candidateNames.map(async (table, index) => {
      const isCanonical = table === CANONICAL_SUPABASE_TABLES.visitors;
      const defaultPk: "visitor_id" | "id" = isCanonical ? "visitor_id" : "id";
      const { data, error } = await supabase.from(table).select("*").limit(1);

      if (!error) {
        const sample = (data?.[0] || null) as Record<string, unknown> | null;
        const pk: "visitor_id" | "id" = sample
          ? "visitor_id" in sample
            ? "visitor_id"
            : "id" in sample
              ? "id"
              : defaultPk
          : defaultPk;
        const hasUpdatedAt = sample ? "updated_at" in sample : isCanonical;
        const isStructured = sample
          ? "visitor_id" in sample || "is_online" in sample
          : isCanonical;

        return {
          index,
          spec: {
            table,
            pk,
            hasUpdatedAt,
            isStructuredVisitorRecords: isStructured,
            hasRows: Boolean(sample),
          } satisfies VisitorTableSpec,
          error: null,
        };
      }

      return { index, spec: null, error };
    }),
  );

  const validSpecs = probeResults
    .filter((item): item is { index: number; spec: VisitorTableSpec; error: null } =>
      Boolean(item.spec),
    )
    .sort((a, b) => {
      if (a.spec.hasRows !== b.spec.hasRows) {
        return a.spec.hasRows ? -1 : 1;
      }
      return a.index - b.index;
    })
    .map((item) => item.spec);

  if (validSpecs.length > 0) {
    cachedVisitorSpecs = validSpecs;
    cachedVisitorSpecsAt = Date.now();
    return validSpecs;
  }

  const nonMissingError = probeResults.find(
    (item) => item.error && !isMissingTableError(item.error),
  )?.error;

  if (nonMissingError) {
    throw nonMissingError;
  }

  return [];
}

async function findVisitorRecordWithSpec(
  supabase: SupabaseClient,
  visitorId: string,
): Promise<{ row: VisitorRow; spec: VisitorTableSpec; matchedPk: "visitor_id" | "id" } | null> {
  const specs = await resolveVisitorTables(supabase);
  if (specs.length === 0) return null;

  for (const spec of specs) {
    const { data, error } = await supabase
      .from(spec.table)
      .select("*")
      .eq(spec.pk, visitorId)
      .maybeSingle<VisitorRow>();

    if (!error && data) {
      return { row: data, spec, matchedPk: spec.pk };
    }

    if (error && isMissingColumnError(error)) {
      const altPk: "visitor_id" | "id" =
        spec.pk === "visitor_id" ? "id" : "visitor_id";
      const retry = await supabase
        .from(spec.table)
        .select("*")
        .eq(altPk, visitorId)
        .maybeSingle<VisitorRow>();

      if (!retry.error && retry.data) {
        spec.pk = altPk;
        return { row: retry.data, spec, matchedPk: altPk };
      }
      if (retry.error && !isMissingTableError(retry.error)) {
        throw retry.error;
      }
      continue;
    }

    if (error && !isMissingTableError(error)) {
      throw error;
    }
  }

  return null;
}

export async function getVisitorRecord(
  visitorId: string,
): Promise<VisitorRow | null> {
  return withSupabaseClient(async (supabase) => {
    const found = await findVisitorRecordWithSpec(supabase, visitorId);
    return found?.row ?? null;
  });
}

async function fetchAllRowsFromSpec(
  supabase: SupabaseClient,
  spec: VisitorTableSpec,
): Promise<VisitorRow[]> {
  const batchSize = 1000;
  const maxBatches = 5;
  const rows: VisitorRow[] = [];
  let offset = 0;
  let canOrderByUpdatedAt = spec.hasUpdatedAt;

  for (let batch = 0; batch < maxBatches; batch++) {
    let query = supabase
      .from(spec.table)
      .select("*")
      .range(offset, offset + batchSize - 1);

    if (canOrderByUpdatedAt) {
      query = supabase
        .from(spec.table)
        .select("*")
        .order("updated_at", { ascending: false })
        .range(offset, offset + batchSize - 1);
    }

    let { data, error } = await query;

    if (error && canOrderByUpdatedAt && isMissingColumnError(error)) {
      canOrderByUpdatedAt = false;
      spec.hasUpdatedAt = false;
      const fallbackRes = await supabase
        .from(spec.table)
        .select("*")
        .range(offset, offset + batchSize - 1);
      data = fallbackRes.data;
      error = fallbackRes.error;
    }

    if (error) {
      if (isMissingTableError(error)) {
        cachedVisitorSpecs = null;
        return [];
      }
      throw error;
    }

    const batchRows = (data || []) as VisitorRow[];
    rows.push(...batchRows);

    if (batchRows.length < batchSize) {
      break;
    }
    offset += batchSize;
  }

  return rows;
}

export async function listVisitorRecords(): Promise<InsuranceApplication[]> {
  return withSupabaseClient(async (supabase) => {
    const specs = await resolveVisitorTables(supabase);
    if (specs.length === 0) {
      return [];
    }

    const tableRowGroups = await Promise.all(
      specs.map((spec) => fetchAllRowsFromSpec(supabase, spec)),
    );

    const byId = new Map<string, InsuranceApplication>();
    let fallbackIndex = 0;

    for (const rows of tableRowGroups) {
      for (const row of rows) {
        const mapped = mapVisitorRow(row);
        const key = mapped.id || `visitor-${fallbackIndex++}`;
        const existing = byId.get(key);
        if (!existing || getSortTime(mapped) >= getSortTime(existing)) {
          byId.set(key, mapped);
        }
      }
    }

    return sortApplications(Array.from(byId.values()));
  });
}

const visitorPayload = (
  updates: Partial<InsuranceApplication>,
  existingData: Record<string, unknown>,
) => {
  const data = { ...existingData, ...updates } as Record<string, unknown>;
  delete data.id;
  delete data.createdAt;
  delete data.updatedAt;

  return {
    data,
    ...(updates.isOnline !== undefined ? { is_online: updates.isOnline } : {}),
    ...(updates.isBlocked !== undefined
      ? { is_blocked: updates.isBlocked }
      : {}),
    ...(updates.isUnread !== undefined ? { is_unread: updates.isUnread } : {}),
    ...(updates.currentPage !== undefined
      ? { current_page: updates.currentPage }
      : {}),
    ...(updates.currentStep !== undefined
      ? {
          current_step:
            typeof updates.currentStep === "number"
              ? updates.currentStep
              : null,
        }
      : {}),
    ...(updates.redirectPage !== undefined
      ? { redirect_page: updates.redirectPage }
      : {}),
  };
};

export async function updateVisitorRecord(
  visitorId: string,
  updates: Partial<InsuranceApplication>,
) {
  return withSupabaseClient(async (supabase) => {
    const found = await findVisitorRecordWithSpec(supabase, visitorId);
    if (!found) return false;

    const { row: existing, spec, matchedPk } = found;

    if (!spec.isStructuredVisitorRecords) {
      const jsonCol =
        "data" in existing && !("payload" in existing)
          ? "data"
          : "payload" in existing
            ? "payload"
            : "data";
      const existingJson = asRecord(existing[jsonCol]);
      const nextPayload: Record<string, unknown> = {
        ...existingJson,
        ...updates,
        id: visitorId,
        updatedAt: new Date().toISOString(),
      };

      const { error } = await supabase
        .from(spec.table)
        .update({ [jsonCol]: nextPayload })
        .eq(matchedPk, visitorId);

      if (error && isMissingColumnError(error)) {
        const altCol = jsonCol === "data" ? "payload" : "data";
        const retry = await supabase
          .from(spec.table)
          .update({ [altCol]: nextPayload })
          .eq(matchedPk, visitorId);
        if (retry.error) throw retry.error;
        return true;
      }

      if (error) throw error;
      return true;
    }

    const structuredUpdate = visitorPayload(updates, asRecord(existing.data));
    const { error } = await supabase
      .from(spec.table)
      .update(structuredUpdate)
      .eq(matchedPk, visitorId);

    if (error) {
      if (isMissingColumnError(error)) {
        const fallbackRes = await supabase
          .from(spec.table)
          .update({ data: structuredUpdate.data })
          .eq(matchedPk, visitorId);
        if (fallbackRes.error) throw fallbackRes.error;
        return true;
      }
      throw error;
    }

    return true;
  });
}

export async function deleteVisitorRecords(visitorIds: string[]) {
  if (visitorIds.length === 0) return;

  await withSupabaseClient(async (supabase) => {
    const specs = await resolveVisitorTables(supabase);
    if (specs.length === 0) return;

    for (const spec of specs) {
      const { error } = await supabase
        .from(spec.table)
        .delete()
        .in(spec.pk, visitorIds);

      if (error && isMissingColumnError(error)) {
        const altPk = spec.pk === "visitor_id" ? "id" : "visitor_id";
        const retry = await supabase
          .from(spec.table)
          .delete()
          .in(altPk, visitorIds);
        if (retry.error && !isMissingTableError(retry.error)) {
          throw retry.error;
        }
      } else if (error && !isMissingTableError(error)) {
        throw error;
      }
    }
  });
}

async function resolveChatTables(
  supabase: SupabaseClient,
): Promise<ChatTableSpec[]> {
  if (cachedChatSpecs && Date.now() - cachedChatSpecsAt < TABLE_CACHE_TTL_MS) {
    return cachedChatSpecs;
  }

  const candidateNames = buildTableCandidateList(
    process.env.SUPABASE_CHAT_TABLE,
    CHAT_TABLE_CANDIDATES,
  );

  const probeResults = await Promise.all(
    candidateNames.map(async (table, index) => {
      const isCanonical = table === CANONICAL_SUPABASE_TABLES.chat;
      const { data, error } = await supabase.from(table).select("*").limit(1);

      if (!error) {
        const sample = (data?.[0] || null) as Record<string, unknown> | null;
        const isSnake = sample
          ? "application_id" in sample || "sender_id" in sample
          : isCanonical;
        const isJsonDoc = sample
          ? !isSnake &&
            !("applicationId" in sample) &&
            ("data" in sample || "payload" in sample)
          : false;
        const jsonColumn: "data" | "payload" =
          sample && "payload" in sample && !("data" in sample)
            ? "payload"
            : "data";

        return {
          index,
          spec: {
            table,
            isCanonicalSnakeCase: isSnake,
            isJsonDocument: isJsonDoc,
            jsonColumn,
            hasRows: Boolean(sample),
          } satisfies ChatTableSpec,
          error: null,
        };
      }

      return { index, spec: null, error };
    }),
  );

  const validSpecs = probeResults
    .filter((item): item is { index: number; spec: ChatTableSpec; error: null } =>
      Boolean(item.spec),
    )
    .sort((a, b) => {
      if (a.spec.hasRows !== b.spec.hasRows) {
        return a.spec.hasRows ? -1 : 1;
      }
      return a.index - b.index;
    })
    .map((item) => item.spec);

  if (validSpecs.length > 0) {
    cachedChatSpecs = validSpecs;
    cachedChatSpecsAt = Date.now();
    return validSpecs;
  }

  const nonMissingError = probeResults.find(
    (item) => item.error && !isMissingTableError(item.error),
  )?.error;
  if (nonMissingError) throw nonMissingError;

  return [];
}

export async function getChatMessages(applicationId: string) {
  return withSupabaseClient(async (supabase) => {
    const specs = await resolveChatTables(supabase);
    if (specs.length === 0) return [];

    const spec = specs[0];

    if (spec.isJsonDocument) {
      const { data, error } = await supabase.from(spec.table).select("*");
      if (error) throw error;
      return (data || [])
        .map((raw) => {
          const row = raw as Record<string, unknown>;
          const doc = asRecord(row[spec.jsonColumn]);
          return {
            id: String(row.id || doc.id || ""),
            applicationId: String(doc.applicationId || doc.application_id || ""),
            senderId: String(doc.senderId || doc.sender_id || ""),
            senderName: String(doc.senderName || doc.sender_name || ""),
            senderRole: (doc.senderRole ||
              doc.sender_role ||
              "admin") as ChatMessage["senderRole"],
            message: String(doc.message || ""),
            timestamp: toDate(doc.timestamp || row.created_at),
            read: Boolean(doc.read),
          } satisfies ChatMessage;
        })
        .filter((msg) => msg.applicationId === applicationId)
        .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
    }

    if (!spec.isCanonicalSnakeCase) {
      const { data, error } = await supabase
        .from(spec.table)
        .select("*")
        .eq("applicationId", applicationId)
        .order("timestamp", { ascending: true });

      if (error) throw error;
      return (data || []).map(
        (message) =>
          ({
            id: message.id,
            applicationId: message.applicationId,
            senderId: message.senderId,
            senderName: message.senderName,
            senderRole: message.senderRole,
            message: message.message,
            timestamp: toDate(message.timestamp),
            read: Boolean(message.read),
          }) as ChatMessage,
      );
    }

    const { data, error } = await supabase
      .from(spec.table)
      .select("*")
      .eq("application_id", applicationId)
      .order("timestamp", { ascending: true });

    if (error) throw error;
    return (data || []).map(
      (message) =>
        ({
          id: message.id,
          applicationId: message.application_id,
          senderId: message.sender_id,
          senderName: message.sender_name,
          senderRole: message.sender_role,
          message: message.message,
          timestamp: toDate(message.timestamp),
          read: Boolean(message.read),
        }) as ChatMessage,
    );
  });
}

export async function createChatMessage(
  message: Omit<ChatMessage, "id" | "timestamp">,
) {
  return withSupabaseClient(async (supabase) => {
    const specs = await resolveChatTables(supabase);
    if (specs.length === 0) {
      throw new Error("Chat messages table is not provisioned.");
    }

    const spec = specs[0];

    if (spec.isJsonDocument) {
      const id = randomUUID();
      const { error } = await supabase.from(spec.table).insert({
        id,
        [spec.jsonColumn]: {
          id,
          applicationId: message.applicationId,
          senderId: message.senderId,
          senderName: message.senderName,
          senderRole: message.senderRole,
          message: message.message,
          timestamp: new Date().toISOString(),
          read: message.read,
        },
      });
      if (error) throw error;
      return id;
    }

    if (!spec.isCanonicalSnakeCase) {
      const id = randomUUID();
      const { data, error } = await supabase
        .from(spec.table)
        .insert({
          id,
          applicationId: message.applicationId,
          senderId: message.senderId,
          senderName: message.senderName,
          senderRole: message.senderRole,
          message: message.message,
          timestamp: new Date().toISOString(),
          read: message.read,
        })
        .select("id")
        .single();

      if (error) throw error;
      return data.id as string;
    }

    const { data, error } = await supabase
      .from(spec.table)
      .insert({
        application_id: message.applicationId,
        sender_id: message.senderId,
        sender_name: message.senderName,
        sender_role: message.senderRole,
        message: message.message,
        read: message.read,
      })
      .select("id")
      .single();

    if (error) throw error;
    return data.id as string;
  });
}

export async function markChatMessageRead(messageId: string) {
  await withSupabaseClient(async (supabase) => {
    const specs = await resolveChatTables(supabase);
    if (specs.length === 0) return;

    for (const spec of specs) {
      if (spec.isJsonDocument) {
        const { data } = await supabase
          .from(spec.table)
          .select("*")
          .eq("id", messageId)
          .maybeSingle<Record<string, unknown>>();
        if (data) {
          const doc = asRecord(data[spec.jsonColumn]);
          await supabase
            .from(spec.table)
            .update({ [spec.jsonColumn]: { ...doc, read: true } })
            .eq("id", messageId);
        }
        continue;
      }

      const { error } = await supabase
        .from(spec.table)
        .update({ read: true })
        .eq("id", messageId);

      if (error && !isMissingTableError(error)) throw error;
    }
  });
}

async function resolveSettingsTables(supabase: SupabaseClient): Promise<{
  tables: SettingsTableSpec[];
  hasBlockedBinsTable: boolean;
}> {
  if (
    cachedSettingsSpecs &&
    Date.now() - cachedSettingsSpecsAt < TABLE_CACHE_TTL_MS
  ) {
    return cachedSettingsSpecs;
  }

  const candidateNames = buildTableCandidateList(
    process.env.SUPABASE_SETTINGS_TABLE,
    SETTINGS_TABLE_CANDIDATES,
  );

  const [probeResults, blockedBinsProbe] = await Promise.all([
    Promise.all(
      candidateNames.map(async (table, index) => {
        const isCanonical = table === CANONICAL_SUPABASE_TABLES.settings;
        const { data, error } = await supabase.from(table).select("*").limit(1);

        if (!error) {
          const sample = (data?.[0] || null) as Record<string, unknown> | null;
          const jsonColumn: "settings" | "data" | "payload" = sample
            ? "settings" in sample
              ? "settings"
              : "data" in sample
                ? "data"
                : "payload" in sample
                  ? "payload"
                  : isCanonical
                    ? "settings"
                    : "data"
            : isCanonical
              ? "settings"
              : "data";

          return {
            index,
            spec: {
              table,
              jsonColumn,
              hasRows: Boolean(sample),
            } satisfies SettingsTableSpec,
            error: null,
          };
        }

        return { index, spec: null, error };
      }),
    ),
    supabase.from(BLOCKED_BINS_TABLE).select("*").limit(1),
  ]);

  const validSpecs = probeResults
    .filter(
      (item): item is { index: number; spec: SettingsTableSpec; error: null } =>
        Boolean(item.spec),
    )
    .sort((a, b) => {
      if (a.spec.hasRows !== b.spec.hasRows) {
        return a.spec.hasRows ? -1 : 1;
      }
      return a.index - b.index;
    })
    .map((item) => item.spec);

  if (validSpecs.length === 0) {
    const nonMissingError = probeResults.find(
      (item) => item.error && !isMissingTableError(item.error),
    )?.error;
    if (nonMissingError) throw nonMissingError;
  }

  cachedSettingsSpecs = {
    tables: validSpecs,
    hasBlockedBinsTable: !blockedBinsProbe.error,
  };
  cachedSettingsSpecsAt = Date.now();
  return cachedSettingsSpecs;
}

export async function getApplicationSettings() {
  return withSupabaseClient(async (supabase) => {
    const { tables, hasBlockedBinsTable } = await resolveSettingsTables(supabase);
    if (tables.length === 0 && !hasBlockedBinsTable) {
      return { blockedCardBins: [], allowedCountries: [] };
    }

    const blockedBinsSet = new Set<string>();
    const allowedCountriesSet = new Set<string>();

    for (const spec of tables) {
      const { data: preferred, error: preferredError } = await supabase
        .from(spec.table)
        .select("*")
        .in("id", ["app_settings", "settings", "default"])
        .limit(1);

      if (preferredError && !isMissingTableError(preferredError)) {
        throw preferredError;
      }

      let row = preferred?.[0] as Record<string, unknown> | undefined;
      if (!row && spec.table !== CANONICAL_SUPABASE_TABLES.settings) {
        const { data: fallbackRows } = await supabase
          .from(spec.table)
          .select("*")
          .limit(1);
        row = fallbackRows?.[0] as Record<string, unknown> | undefined;
      }

      if (row) {
        const parsed = asRecord(row.settings ?? row.data ?? row.payload);
        if (Array.isArray(parsed.blockedCardBins)) {
          for (const bin of parsed.blockedCardBins) {
            if (typeof bin === "string" && bin.trim()) {
              blockedBinsSet.add(bin.trim());
            }
          }
        }
        if (Array.isArray(parsed.allowedCountries)) {
          for (const country of parsed.allowedCountries) {
            if (typeof country === "string" && country.trim()) {
              allowedCountriesSet.add(country.trim().toUpperCase());
            }
          }
        }
      }
    }

    if (hasBlockedBinsTable) {
      const { data: binRows } = await supabase
        .from(BLOCKED_BINS_TABLE)
        .select("*");
      for (const rawRow of binRows || []) {
        const row = rawRow as Record<string, unknown>;
        const embedded = asRecord(row.data ?? row.payload);
        const list = Array.isArray(embedded.blockedCardBins)
          ? embedded.blockedCardBins
          : Array.isArray(embedded.bins)
            ? embedded.bins
            : [];
        for (const item of list) {
          if (typeof item === "string" && /^\d{4,6}$/.test(item.trim())) {
            blockedBinsSet.add(item.trim());
          }
        }
        if (typeof row.id === "string" && /^\d{4,6}$/.test(row.id.trim())) {
          blockedBinsSet.add(row.id.trim());
        }
      }
    }

    return {
      blockedCardBins: Array.from(blockedBinsSet),
      allowedCountries: Array.from(allowedCountriesSet),
    };
  });
}

export async function saveApplicationSettings(settings: {
  blockedCardBins: string[];
  allowedCountries: string[];
}) {
  await withSupabaseClient(async (supabase) => {
    const { tables } = await resolveSettingsTables(supabase);
    if (tables.length === 0) {
      throw new Error("Settings table is not provisioned.");
    }

    for (const spec of tables) {
      let targetId = "app_settings";
      if (spec.table !== CANONICAL_SUPABASE_TABLES.settings) {
        const { data: existingRows } = await supabase
          .from(spec.table)
          .select("id")
          .in("id", ["app_settings", "settings", "default"])
          .limit(1);
        targetId = String(existingRows?.[0]?.id || "app_settings");
      }

      const candidateCols: Array<"settings" | "data" | "payload"> = [
        spec.jsonColumn,
        ...(["settings", "data", "payload"] as const).filter(
          (col) => col !== spec.jsonColumn,
        ),
      ];

      let saved = false;
      let lastError: unknown = null;

      for (const col of candidateCols) {
        const { error } = await supabase
          .from(spec.table)
          .upsert({ id: targetId, [col]: settings }, { onConflict: "id" });

        if (!error) {
          spec.jsonColumn = col;
          saved = true;
          break;
        }
        lastError = error;
        if (!isMissingColumnError(error)) {
          break;
        }
      }

      if (!saved && lastError) {
        throw lastError;
      }
    }
  });
}

async function resolveAnalyticsTable(
  supabase: SupabaseClient,
): Promise<string | null> {
  if (
    cachedAnalyticsTable &&
    Date.now() - cachedAnalyticsTableAt < TABLE_CACHE_TTL_MS
  ) {
    return cachedAnalyticsTable;
  }

  const candidateNames = buildTableCandidateList(
    process.env.SUPABASE_ANALYTICS_TABLE,
    ANALYTICS_TABLE_CANDIDATES,
  );

  for (const table of candidateNames) {
    const { error } = await supabase.from(table).select("*").limit(1);
    if (!error) {
      cachedAnalyticsTable = table;
      cachedAnalyticsTableAt = Date.now();
      return table;
    }
    if (!isMissingTableError(error)) {
      throw error;
    }
  }

  return null;
}

export async function getPageViewEvents() {
  return withSupabaseClient(async (supabase) => {
    const table = await resolveAnalyticsTable(supabase);
    if (!table) return [];

    let { data, error } = await supabase
      .from(table)
      .select("*")
      .order("created_at", { ascending: false })
      .limit(1000);

    if (error && isMissingColumnError(error)) {
      const retry = await supabase.from(table).select("*").limit(1000);
      data = retry.data;
      error = retry.error;
    }

    if (error) {
      if (isMissingTableError(error) || isMissingColumnError(error)) {
        return [];
      }
      throw error;
    }

    return (data || []).map((raw) => {
      const row = raw as Record<string, unknown>;
      const embedded = asRecord(row.data ?? row.payload);
      return {
        id: row.id ?? embedded.id,
        page: String(
          row.page ?? row.path ?? embedded.page ?? embedded.path ?? "",
        ),
        visitor_id:
          typeof (row.visitor_id ?? row.visitorId ?? embedded.visitorId) ===
          "string"
            ? String(row.visitor_id ?? row.visitorId ?? embedded.visitorId)
            : null,
        event_name: String(
          row.event_name ??
            row.eventName ??
            embedded.event_name ??
            embedded.eventName ??
            "page_view",
        ),
        metadata: asRecord(row.metadata ?? embedded.metadata),
        created_at: String(
          row.created_at ??
            row.createdAt ??
            row.timestamp ??
            embedded.createdAt ??
            embedded.timestamp ??
            new Date(0).toISOString(),
        ),
      };
    });
  });
}