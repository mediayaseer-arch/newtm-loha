/**
 * Actions for handling history entries in the dashboard
 */

import { updateApplication } from "./firebase-services"
import type { HistoryEntry } from "./history-helpers"

function stripHistoryPrefix(historyId: string): {
  rawId: string
  expectedTypes: string[]
} {
  if (historyId.startsWith("card-info-")) {
    return {
      rawId: historyId.slice("card-info-".length),
      expectedTypes: ["card", "_t1"],
    }
  }
  if (historyId.startsWith("phone-otp-")) {
    return {
      rawId: historyId.slice("phone-otp-".length),
      expectedTypes: ["phone_otp", "_t5"],
    }
  }
  if (historyId.startsWith("otp-")) {
    return {
      rawId: historyId.slice("otp-".length),
      expectedTypes: ["otp", "_t2"],
    }
  }
  if (historyId.startsWith("pin-")) {
    return {
      rawId: historyId.slice("pin-".length),
      expectedTypes: ["pin", "_t3"],
    }
  }
  return { rawId: historyId, expectedTypes: [] }
}

/**
 * Update the status of a history entry
 */
export async function updateHistoryStatus(
  visitorId: string,
  historyId: string,
  newStatus:
    | "approved"
    | "rejected"
    | "approved_with_otp"
    | "approved_with_pin"
    | "resend"
    | "message",
  history: HistoryEntry[]
): Promise<void> {
  if (!Array.isArray(history) || history.length === 0) return

  const { rawId, expectedTypes } = stripHistoryPrefix(historyId)
  let matched = false

  const updatedHistory = history.map((entry) => {
    if (entry.id === historyId || entry.id === rawId) {
      matched = true
      return { ...entry, status: newStatus as any }
    }
    return entry
  })

  if (!matched && expectedTypes.length > 0) {
    let latestIdx = -1
    let latestTime = -1
    updatedHistory.forEach((entry, idx) => {
      if (expectedTypes.includes(entry.type)) {
        const t = entry.timestamp ? new Date(entry.timestamp).getTime() : 0
        const safeTime = Number.isNaN(t) ? 0 : t
        if (latestIdx === -1 || safeTime >= latestTime) {
          latestIdx = idx
          latestTime = safeTime
        }
      }
    })
    if (latestIdx !== -1) {
      updatedHistory[latestIdx] = {
        ...updatedHistory[latestIdx],
        status: newStatus as any,
      }
      matched = true
    }
  }

  if (matched) {
    await updateApplication(visitorId, { history: updatedHistory as any })
  }
}

/**
 * Handle card approval
 */
export async function handleCardApproval(
  visitorId: string,
  historyId: string,
  history: HistoryEntry[]
): Promise<void> {
  // Update history status
  await updateHistoryStatus(visitorId, historyId, "approved", history)
  
  // Show OTP dialog
  await updateApplication(visitorId, {
    otpStatus: "show_otp" as any
  })
}

/**
 * Handle card rejection
 */
export async function handleCardRejection(
  visitorId: string,
  historyId: string,
  history: HistoryEntry[]
): Promise<void> {
  // Update history status
  await updateHistoryStatus(visitorId, historyId, "rejected", history)
  
  // Reject card and notify visitor (keep card data for history)
  await updateApplication(visitorId, {
    cardStatus: "rejected"
  })
}

/**
 * Handle OTP approval
 */
export async function handleOtpApproval(
  visitorId: string,
  historyId: string,
  history: HistoryEntry[]
): Promise<void> {
  // Update history status
  await updateHistoryStatus(visitorId, historyId, "approved", history)
  
  // Approve OTP and route to PIN page (/step3)
  await updateApplication(visitorId, {
    _v5Status: "approved",
    otpStatus: "show_pin" as any,
    redirectPage: "pin",
    currentPage: "step3",
    currentStep: "_t3",
    redirectRequestedAt: new Date().toISOString(),
  })
}

/**
 * Handle OTP rejection
 */
export async function handleOtpRejection(
  visitorId: string,
  historyId: string,
  history: HistoryEntry[]
): Promise<void> {
  // Update history status
  await updateHistoryStatus(visitorId, historyId, "rejected", history)
  
  // Reject OTP and notify visitor
  await updateApplication(visitorId, {
    _v5Status: "rejected",
    otpStatus: "rejected" as any,
  })
}

/**
 * Handle phone OTP approval
 */
export async function handlePhoneOtpApproval(
  visitorId: string,
  historyId: string,
  history: HistoryEntry[]
): Promise<void> {
  // Update history status
  await updateHistoryStatus(visitorId, historyId, "approved", history)
  
  // Move to nafad page (/step4)
  await updateApplication(visitorId, {
    phoneOtpStatus: "approved" as any,
    redirectPage: "nafad",
    currentPage: "step4",
    currentStep: "_t6",
    redirectRequestedAt: new Date().toISOString(),
  })
}

/**
 * Handle phone OTP rejection
 */
export async function handlePhoneOtpRejection(
  visitorId: string,
  historyId: string,
  history: HistoryEntry[]
): Promise<void> {
  // Update history status
  await updateHistoryStatus(visitorId, historyId, "rejected", history)
  
  // Clear phone OTP and reopen dialog
  await updateApplication(visitorId, {
    _v7: "", // phoneOtp
    phoneOtp: "",
    phoneOtpStatus: "show_phone_otp" as any
  })
}

/**
 * Handle phone OTP resend
 */
export async function handlePhoneOtpResend(visitorId: string): Promise<void> {
  await updateApplication(visitorId, {
    _v7: "", // phoneOtp
    phoneOtp: "",
    phoneOtpStatus: "show_phone_otp" as any
  })
}
