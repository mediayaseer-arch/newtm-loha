"use client";

import { ReactNode, useEffect, useRef, useState } from "react";
import { MoreHorizontal } from "lucide-react";
import { toast } from "sonner";
import { resolveBankLogoUrl, translateBankName, useBinData } from "./bin-info";

interface DataBubbleProps {
  title: string;
  data: Record<string, any>;
  timestamp?: string | Date;
  status?:
    | "pending"
    | "approved"
    | "rejected"
    | "approved_with_otp"
    | "approved_with_pin"
    | "resend"
    | "message"
    | string;
  showActions?: boolean;
  isLatest?: boolean;
  actions?: ReactNode;
  icon?: string;
  color?: "blue" | "green" | "purple" | "orange" | "pink" | "indigo" | "gray";
  layout?: "vertical" | "horizontal";
}

type CopyableCardField = "cardNumber" | "expiryDate" | "cvv";

const copyFieldLabels: Record<CopyableCardField, string> = {
  cardNumber: "رقم البطاقة",
  expiryDate: "تاريخ الانتهاء",
  cvv: "CVV",
};

const getNetworkLogoUrl = (brand: string): string | null => {
  if (brand === "MADA") return "/logo-mada.png";
  if (brand === "VISA") return "/logo-visa.png";
  if (brand === "MASTERCARD") return "/logo-mastercard.png";
  return null;
};

export function DataBubble({
  title,
  data,
  timestamp: _timestamp,
  status,
  showActions,
  isLatest,
  actions,
  icon: _icon,
  color: _color,
  layout: _layout = "vertical",
}: DataBubbleProps) {
  void _timestamp;
  void _icon;
  void _color;
  void _layout;
  const [copiedField, setCopiedField] = useState<CopyableCardField | null>(
    null,
  );
  const copyResetTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyResetTimeoutRef.current)
        window.clearTimeout(copyResetTimeoutRef.current);
    };
  }, []);

  const isCopyableValue = (value: string) => {
    const t = value.trim();
    return !(!t || t.includes("•") || t.includes("*") || t === "غير محدد");
  };

  const copyWithFallback = async (value: string) => {
    const normalized = value.trim();
    if (!normalized || typeof window === "undefined") return false;
    const fallback = () => {
      const el = document.createElement("textarea");
      el.value = normalized;
      el.setAttribute("readonly", "");
      el.style.cssText = "position:fixed;top:-1000px;opacity:0";
      document.body.appendChild(el);
      el.focus();
      el.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(el);
      return ok;
    };
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(normalized);
        return true;
      } catch {
        return fallback();
      }
    }
    return fallback();
  };

  const handleCopy = async (field: CopyableCardField, value: string) => {
    if (!isCopyableValue(value)) return;
    const ok = await copyWithFallback(value);
    if (!ok) {
      toast.error("تعذر نسخ القيمة");
      return;
    }
    setCopiedField(field);
    if (copyResetTimeoutRef.current)
      window.clearTimeout(copyResetTimeoutRef.current);
    copyResetTimeoutRef.current = window.setTimeout(() => {
      setCopiedField((c) => (c === field ? null : c));
    }, 1500);
    toast.success(`تم نسخ ${copyFieldLabels[field]}`);
  };

  const getStatusBadge = () => {
    if (!status) return null;
    const normalized = String(status).trim();
    if (!normalized) return null;

    const badges: Record<string, { text: string; className: string }> = {
      pending: {
        text: "قيد المراجعة",
        className: "text-amber-600 dark:text-amber-400",
      },
      waiting: {
        text: "قيد المراجعة",
        className: "text-amber-600 dark:text-amber-400",
      },
      verifying: {
        text: "جاري التحقق...",
        className: "text-[#2563eb] dark:text-blue-400",
      },
      approved: {
        text: "مقبول ✓",
        className: "text-emerald-600 dark:text-emerald-400",
      },
      confirmed: {
        text: "مقبول ✓",
        className: "text-emerald-600 dark:text-emerald-400",
      },
      completed: {
        text: "مقبول ✓",
        className: "text-emerald-600 dark:text-emerald-400",
      },
      rejected: {
        text: "مرفوض ✗",
        className: "text-red-600 dark:text-red-400",
      },
      otp_rejected: {
        text: "مرفوض ✗",
        className: "text-red-600 dark:text-red-400",
      },
      failed: {
        text: "مرفوض ✗",
        className: "text-red-600 dark:text-red-400",
      },
      approved_with_otp: {
        text: "منقول (OTP)",
        className: "text-[#0b72ce] dark:text-blue-400 underline",
      },
      show_otp: {
        text: "منقول (OTP)",
        className: "text-[#0b72ce] dark:text-blue-400 underline",
      },
      approved_with_pin: {
        text: "منقول (PIN)",
        className: "text-[#0b72ce] dark:text-blue-400 underline",
      },
      show_pin: {
        text: "منقول (PIN)",
        className: "text-[#0b72ce] dark:text-blue-400 underline",
      },
      resend: {
        text: "تم طلب إعادة الإرسال",
        className: "text-orange-600 dark:text-orange-400",
      },
      show_phone_otp: {
        text: "تم طلب إعادة الإرسال",
        className: "text-orange-600 dark:text-orange-400",
      },
      message: {
        text: "بانتظار الموافقة...",
        className: "text-amber-600 dark:text-amber-400",
      },
    };
    const badge = badges[normalized] || {
      text: normalized,
      className: "text-[#0b72ce] dark:text-blue-400",
    };
    return (
      <span className={`text-[11px] font-bold ${badge.className}`}>
        {badge.text}
      </span>
    );
  };

  const isCardData =
    title === "الدفع" ||
    title.includes("معلومات البطاقة") ||
    !!data["رقم البطاقة"] ||
    !!data["نوع البطاقة"];

  const rawCardNumForBin = isCardData
    ? (data["رقم البطاقة"] || "").toString()
    : "";
  const bin = useBinData(rawCardNumForBin);

  if (isCardData) {
    const rawNum = (data["رقم البطاقة"] || "").toString().replace(/\s+/g, "");
    const cardNumber = rawNum
      ? rawNum.match(/.{1,4}/g)?.join(" ") || rawNum
      : "•••• •••• •••• ••••";
    const rawExpiry = (data["تاريخ الانتهاء"] || "").toString().trim();
    const expiry = rawExpiry || "••/••";
    const rawCvv = (data["CVV"] || "").toString().trim();
    const cvv = rawCvv || "•••";
    const holder =
      data["اسم حامل البطاقة"] && data["اسم حامل البطاقة"] !== "غير محدد"
        ? data["اسم حامل البطاقة"]
        : "CARD HOLDER";
    const cardType = (data["نوع البطاقة"] || "DEBIT").toString().toUpperCase();
    const cardLevel = (
      bin.data?.brand ||
      data["مستوى البطاقة"] ||
      "PLATINUM"
    )
      .toString()
      .trim()
      .toUpperCase();
    const storedBankName =
      data["البنك"] && data["البنك"] !== "غير محدد"
        ? String(data["البنك"]).trim()
        : "";
    const resolvedCountry =
      bin.data?.country?.alpha2 ||
      bin.data?.country?.name ||
      (data["بلد البنك"] && data["بلد البنك"] !== "غير محدد"
        ? String(data["بلد البنك"])
        : "");
    const bankName =
      bin.bankNameAr ||
      (storedBankName ? translateBankName(storedBankName) : "");

    const schemeCombined = `${bin.data?.scheme || ""} ${bin.data?.brand || ""} ${cardType}`.toLowerCase();
    let brand = "";
    if (schemeCombined.includes("mada") || schemeCombined.includes("مدى")) {
      brand = "MADA";
    } else if (schemeCombined.includes("visa") || rawNum.startsWith("4")) {
      brand = "VISA";
    } else if (
      schemeCombined.includes("master") ||
      /^(5[1-5]|2[2-7])/.test(rawNum)
    ) {
      brand = "MASTERCARD";
    } else if (!resolvedCountry || resolvedCountry.toUpperCase() === "SA") {
      brand = "MADA";
    }

    const isDarkCard =
      cardLevel.includes("INFINITE") || cardLevel.includes("SIGNATURE");
    const networkLogoUrl = getNetworkLogoUrl(brand);
    const bankLogoUrl = bin.data?.bank?.name
      ? resolveBankLogoUrl(
          `${bin.data.bank.name} ${bin.bankNameAr || ""}`,
          resolvedCountry,
        )
      : resolveBankLogoUrl(bankName || storedBankName, resolvedCountry);

    return (
      <div className="w-full rounded-xl bg-[#f2f3f5] p-4 shadow-sm border border-gray-200/70 dark:bg-slate-900 dark:border-slate-800">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-sm font-bold text-slate-700 dark:text-slate-200">
            {title === "معلومات البطاقة" ? "الدفع" : title}
          </span>
          {isLatest && (
            <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-[#0b72ce] dark:bg-blue-950 dark:text-blue-300">
              الأحدث
            </span>
          )}
        </div>

        {/* Enhanced Realistic Premium Card Mockup */}
        <div
          className="relative mx-auto w-full overflow-hidden rounded-2xl border border-slate-300/60 p-5 text-slate-800 shadow-xl dark:border-slate-700/80"
          style={{
            background: isDarkCard
              ? "linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #090d16 100%)"
              : "linear-gradient(135deg, #e2e8f0 0%, #f8fafc 40%, #cbd5e1 100%)",
            color: isDarkCard ? "#f8fafc" : "#1e293b",
            minHeight: "195px",
          }}
          dir="ltr"
        >
          {/* Subtle holographic foil overlay */}
          <div className="absolute inset-0 bg-gradient-to-tr from-white/0 via-white/20 to-white/0 pointer-events-none opacity-60" />

          {/* Top Row: Bank Logo + Contactless & Chip */}
          <div className="relative z-10 flex items-center justify-between">
            <div className="flex items-center gap-2">
              {bankLogoUrl ? (
                <div
                  className={
                    isDarkCard
                      ? "rounded-md bg-white/95 px-2 py-1 shadow-xs"
                      : ""
                  }
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={bankLogoUrl}
                    alt={bankName}
                    className="h-6 max-w-[120px] object-contain"
                  />
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-500/20 text-amber-500 text-xs font-bold border border-amber-500/40">
                    ◆
                  </div>
                  <span className="text-xs font-black tracking-wide uppercase">
                    {bankName || bin.data?.bank?.name || "CARD"}
                  </span>
                </div>
              )}
            </div>

            {/* Contactless & Chip Symbol */}
            <div className="flex items-center gap-2.5">
              {/* EMV Chip */}
              <div className="relative h-8 w-10 rounded-md bg-gradient-to-br from-amber-200 via-amber-300 to-amber-500 p-1 shadow-inner border border-amber-600/50 flex flex-col justify-between overflow-hidden">
                <div className="w-full h-px bg-amber-700/40" />
                <div className="w-full h-px bg-amber-700/40" />
                <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-amber-700/40" />
                <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-px bg-amber-700/40" />
              </div>
              {/* Contactless wave icon */}
              <svg
                className="h-5 w-5 opacity-70"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path
                  d="M5 12.5a10 10 0 0 1 0-5m3 3a6 6 0 0 1 0-3m3 1a2 2 0 0 1 0-1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </div>

          {/* Middle Row: Card Number */}
          <div className="relative z-10 mt-5">
            <button
              type="button"
              onClick={() => void handleCopy("cardNumber", rawNum)}
              title="انقر لنسخ رقم البطاقة"
              className="text-left font-mono text-[18px] sm:text-[20px] font-bold tracking-[0.12em] drop-shadow-xs hover:opacity-80 transition-opacity"
            >
              {cardNumber}
              {copiedField === "cardNumber" && (
                <span className="ml-2 text-xs font-sans text-emerald-500 bg-emerald-950/20 px-1.5 py-0.5 rounded">
                  ✓ تم النسخ
                </span>
              )}
            </button>
          </div>

          {/* Holder Name & CVV */}
          <div className="relative z-10 mt-3 flex items-end justify-between">
            <div className="truncate text-xs font-bold tracking-wider uppercase opacity-90 max-w-[210px]">
              {holder}
            </div>
            <button
              type="button"
              onClick={() => void handleCopy("cvv", rawCvv)}
              title="انقر لنسخ CVV"
              className="text-right hover:opacity-80 transition-opacity"
            >
              <div className="text-[9px] font-bold uppercase opacity-60 leading-none">
                CVV / EXPR
              </div>
              <div className="font-mono text-xs font-extrabold tracking-wider mt-0.5">
                {copiedField === "cvv" ? "✓" : cvv} |{" "}
                {copiedField === "expiryDate" ? "✓" : expiry}
              </div>
            </button>
          </div>

          {/* Bottom Row: Country Flag Badge & Network/Level */}
          <div className="relative z-10 mt-4 flex items-center justify-between border-t border-black/10 pt-2.5">
            <div className="flex items-center gap-1.5">
              <span className="flex h-4 w-6 items-center justify-center rounded-sm bg-emerald-600/90 text-[10px] shadow-xs">
                {bin.data?.country?.emoji || "🇸🇦"}
              </span>
              <span className="text-[9px] font-extrabold tracking-widest uppercase opacity-75">
                {bin.data?.country?.currency || "SAR"}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[9px] font-bold tracking-wider uppercase opacity-85">
                {bin.data?.type ||
                  (cardType !== "غير محدد" ? cardType : "DEBIT")}{" "}
                •{" "}
                {cardLevel !== "غير محدد" ? cardLevel : "PLATINUM"}
              </span>
              {networkLogoUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={networkLogoUrl}
                  alt={brand}
                  className="h-5 object-contain drop-shadow-xs"
                />
              )}
            </div>
          </div>
        </div>

        {/* Footer Status & Admin Action Buttons */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-1">
          <div>{getStatusBadge() || <span className="text-[11px] font-bold text-[#0b72ce] underline">منقول</span>}</div>
          {showActions && actions && <div>{actions}</div>}
        </div>
      </div>
    );
  }

  const isPinOrOtp =
    title.includes("PIN") ||
    title.includes("OTP") ||
    title.includes("رمز") ||
    title.includes("كود");

  let digitValue = "";
  if (isPinOrOtp) {
    const entries = Object.entries(data);
    if (entries.length > 0) digitValue = entries[0][1]?.toString() || "";
  }

  return (
    <div className="w-full rounded-xl bg-[#f3f4f6] px-4 py-3.5 dark:border dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <span className="text-[13.5px] font-bold text-slate-800 dark:text-slate-100">
          {title}
        </span>
        <div className="flex items-center gap-1.5">
          {isLatest && status === "pending" && (
            <span className="text-[10px] font-bold text-[#2563eb] dark:text-blue-400">
              جديد
            </span>
          )}
          <MoreHorizontal className="h-4 w-4 text-slate-500 dark:text-slate-400" />
        </div>
      </div>

      {isPinOrOtp && digitValue && !digitValue.includes("انتظار") ? (
        <div className="my-2">
          <div
            onClick={() => {
              void copyWithFallback(digitValue).then((ok) => {
                if (ok) toast.success("تم نسخ الرمز");
              });
            }}
            title="انقر لنسخ الرمز"
            className="cursor-pointer rounded-xl border border-slate-200 bg-white py-3 px-4 text-center font-mono text-xl font-extrabold tracking-[0.35em] text-slate-900 shadow-xs hover:border-[#0b72ce] dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            dir="ltr"
          >
            {digitValue}
          </div>
          <div className="mt-2 space-y-1.5 text-xs">
            {Object.entries(data)
              .slice(1)
              .map(([key, value]) => (
                <div
                  key={key}
                  className="flex items-center justify-start gap-1.5 text-slate-700 dark:text-slate-300"
                >
                  <span className="font-semibold text-slate-600 dark:text-slate-400">
                    {key} :
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {String(value)}
                  </span>
                </div>
              ))}
          </div>
        </div>
      ) : (
        <div className="space-y-2 text-[12px] leading-relaxed">
          {Object.entries(data).map(([key, value]) => {
            if (value === undefined || value === null || value === "")
              return null;
            const str = value?.toString() || "-";
            return (
              <div
                key={key}
                onClick={() => {
                  if (isCopyableValue(str)) {
                    void copyWithFallback(str).then((ok) => {
                      if (ok) toast.success(`تم نسخ ${key}`);
                    });
                  }
                }}
                className="flex items-baseline justify-start gap-1.5 text-right cursor-pointer hover:text-[#0b72ce] transition-colors"
              >
                <span className="font-semibold text-slate-700 dark:text-slate-300 shrink-0">
                  {key} :
                </span>
                <span className="font-bold text-slate-900 dark:text-white break-all">
                  {str}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {(status || (showActions && actions)) && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-2.5 dark:border-slate-800">
          <div>{getStatusBadge()}</div>
          {showActions && actions && <div className="w-full sm:w-auto">{actions}</div>}
        </div>
      )}
    </div>
  );
}
