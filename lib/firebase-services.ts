import type { ChatMessage, InsuranceApplication } from "./firestore-types";
import { getBrowserAccessToken } from "./supabase/browser";

const isTransientError = (error: unknown): boolean => {
  if (!error) return false;
  if (error instanceof DOMException && error.name === "AbortError") return true;
  if (error instanceof Error) {
    const msg = error.message.toLowerCase();
    return (
      error.name === "AbortError" ||
      error.name === "TimeoutError" ||
      msg.includes("aborted") ||
      msg.includes("timeout") ||
      msg.includes("failed to fetch") ||
      msg.includes("networkerror") ||
      msg.includes("load failed") ||
      msg.includes("unable to load visitor records") ||
      msg.includes("status 500") ||
      msg.includes("status 502") ||
      msg.includes("status 503") ||
      msg.includes("status 504")
    );
  }
  return false;
};

const request = async <T>(path: string, init?: RequestInit): Promise<T> => {
  const token = await getBrowserAccessToken();

  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(new DOMException("Request timed out", "TimeoutError")),
    25000,
  );

  try {
    const response = await fetch(path, {
      ...init,
      signal: controller.signal,
      credentials: "same-origin",
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init?.headers || {}),
      },
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(
        payload.error || `Request failed with status ${response.status}`,
      );
    }
    return payload as T;
  } finally {
    clearTimeout(timeout);
  }
};

export const createApplication = async () => {
  throw new Error("Visitor creation is owned by the visitor application.");
};

const subscriberRefreshCallbacks = new Set<() => void>();

export const notifyApplicationsUpdated = () => {
  subscriberRefreshCallbacks.forEach((refreshFn) => {
    try {
      refreshFn();
    } catch {
      // ignore subscriber callback errors
    }
  });
};

export const updateApplication = async (
  id: string,
  data: Partial<InsuranceApplication>,
) => {
  await request(`/api/dashboard/visitors/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
  notifyApplicationsUpdated();
};

export const getApplication = async (id: string) => {
  const result = await request<{ data: InsuranceApplication }>(
    `/api/dashboard/visitors/${encodeURIComponent(id)}`,
  );
  return result.data;
};

export const getAllApplications = async () => {
  const response = await request<{
    data: InsuranceApplication[];
    total?: number;
  }>(`/api/dashboard/visitors?all=true`);

  return Array.from(
    new Map(
      (response.data || []).map((application, index) => [
        application.id || `visitor-${index}`,
        application,
      ]),
    ).values(),
  );
};

export const getApplicationsByStatus = async (
  status: InsuranceApplication["status"],
) => {
  const result = await request<{ data: InsuranceApplication[] }>(
    `/api/dashboard/visitors?status=${encodeURIComponent(status)}&pageSize=200`,
  );
  return result.data;
};

export const subscribeToApplications = (
  callback: (applications: InsuranceApplication[]) => void,
  onError?: (error: Error) => void,
) => {
  let disposed = false;
  let inFlight = false;
  let pendingImmediateRefresh = false;
  let hasSucceededOnce = false;
  let consecutiveFailures = 0;
  let timerId: number | undefined;

  const clearScheduled = () => {
    if (timerId !== undefined) {
      window.clearTimeout(timerId);
      timerId = undefined;
    }
  };

  const scheduleNext = (delayMs: number) => {
    if (disposed) return;
    clearScheduled();
    timerId = window.setTimeout(() => {
      void refresh();
    }, delayMs);
  };

  const refresh = async () => {
    if (disposed) return;
    if (inFlight) {
      pendingImmediateRefresh = true;
      return;
    }
    inFlight = true;
    clearScheduled();
    try {
      const applications = await getAllApplications();
      hasSucceededOnce = true;
      consecutiveFailures = 0;
      if (!disposed) {
        callback(applications);
      }
      scheduleNext(2500);
    } catch (error) {
      consecutiveFailures += 1;
      const normalized =
        error instanceof Error ? error : new Error("Unable to load visitors");

      if (!hasSucceededOnce) {
        if (isTransientError(error) && consecutiveFailures < 4) {
          scheduleNext(1500);
        } else {
          if (!disposed) onError?.(normalized);
          scheduleNext(3000);
        }
      } else {
        // Already loaded data once; keep polling quietly without breaking the UI
        scheduleNext(3000);
      }
    } finally {
      inFlight = false;
      if (pendingImmediateRefresh && !disposed) {
        pendingImmediateRefresh = false;
        void refresh();
      }
    }
  };

  const triggerImmediateRefresh = () => {
    if (disposed) return;
    clearScheduled();
    void refresh();
  };

  subscriberRefreshCallbacks.add(triggerImmediateRefresh);
  void refresh();

  return () => {
    disposed = true;
    subscriberRefreshCallbacks.delete(triggerImmediateRefresh);
    clearScheduled();
  };
};

export const sendMessage = async (
  data: Omit<ChatMessage, "id" | "timestamp">,
) => {
  const result = await request<{ id: string }>("/api/dashboard/chat", {
    method: "POST",
    body: JSON.stringify(data),
  });
  return result.id;
};

export const getMessages = async (applicationId: string) => {
  const result = await request<{ data: ChatMessage[] }>(
    `/api/dashboard/chat?applicationId=${encodeURIComponent(applicationId)}`,
  );
  return result.data;
};

export const subscribeToMessages = (
  applicationId: string,
  callback: (messages: ChatMessage[]) => void,
) => {
  let disposed = false;
  let inFlight = false;
  let timerId: number | undefined;

  const refresh = async () => {
    if (disposed || inFlight) return;
    inFlight = true;
    try {
      const messages = await getMessages(applicationId);
      if (!disposed) callback(messages);
    } catch {
      // Ignore transient background chat poll errors
    } finally {
      inFlight = false;
      if (!disposed) {
        timerId = window.setTimeout(() => {
          void refresh();
        }, 5000);
      }
    }
  };

  void refresh();
  return () => {
    disposed = true;
    if (timerId !== undefined) {
      window.clearTimeout(timerId);
    }
  };
};

export const markMessageAsRead = async (messageId: string) => {
  await request("/api/dashboard/chat/read", {
    method: "PATCH",
    body: JSON.stringify({ messageId }),
  });
};

export const deleteApplication = async (id: string) => {
  await request(`/api/dashboard/visitors/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
};

export const deleteMultipleApplications = async (ids: string[]) => {
  if (ids.length === 0) return;

  const uniqueIds = Array.from(new Set(ids));
  const batchSize = 100;

  for (let start = 0; start < uniqueIds.length; start += batchSize) {
    await request("/api/dashboard/visitors", {
      method: "DELETE",
      body: JSON.stringify({ ids: uniqueIds.slice(start, start + batchSize) }),
    });
  }
};