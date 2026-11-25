"use client";

import { ReactNode, useEffect, useRef, useState } from "react";
import { MoreHorizontal } from "lucide-react";
import { toast } from "sonner";
import { useBinData } from "./bin-info";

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

const getBankLogoUrl = (bankName: string): string | null => {
  const n = (bankName || "").toLowerCase();
  if (
    n.includes("أهلي") ||
    n.includes("ahli") ||
    n.includes("snb") ||
    n.includes("national")
  )
    return "/logo-snb.png";
  if (n.includes("راجح") || n.includes("rajhi")) return "/logo-rajhi.png";
  if (n.includes("رياض") || n.includes("riyad")) return "/logo-riyad.jpg";
  if (n.includes("إنماء") || n.includes("انماء") || n.includes("alinma"))
    return "/logo-alinma.png";
  return null;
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
    const bankName =
      bin.bankNameAr ||
      (data["البنك"] && data["البنك"] !== "غير محدد" ? data["البنك"] : "");

    const typeLower = cardType.toLowerCase();
    let brand = "MADA";
    if (typeLower.includes("visa")) brand = "VISA";
    else if (typeLower.includes("master")) brand = "MASTERCARD";
    else if (typeLower.includes("mada")) brand = "MADA";

    const networkLogoUrl = getNetworkLogoUrl(brand);
    const bankLogoUrl = getBankLogoUrl(bankName || data["البنك"] || "");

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

        {/* Realistic Platinum/Silver Card matching Nexa Flow screenshot */}
        <div
          className="relative mx-auto w-full overflow-hidden rounded-2xl border border-slate-300/80 p-5 text-slate-800 shadow-md"
          style={{
            background:
              "linear-gradient(135deg, #e5e8ef 0%, #f1f3f8 45%, #d8dce6 100%)",
            minHeight: "185px",
          }}
          dir="ltr"
        >
          {/* Top Row: Bank Logo/Name + Currency Badge */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {bankLogoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={bankLogoUrl}
                  alt={bankName}
                  className="h-6 max-w-[110px] object-contain"
                />
              ) : (
                <div className="flex items-center gap-1.5">
                  <div className="flex h-5 w-5 items-center justify-center rounded-md bg-slate-800 text-[10px] font-bold text-amber-400">
                    ◆
                  </div>
                  <span className="text-xs font-extrabold tracking-tight text-slate-800">
                    {bankName || bin.data?.bank?.name || "البنك السعودي"}
                  </span>
                </div>
              )}
            </div>
            <span className="rounded border border-slate-400/70 bg-white/50 px-2 py-0.5 text-[10px] font-bold text-slate-700">
              {bin.data?.country?.currency || "SAR"}
            </span>
          </div>

          {/* Middle Row: Card Number & Expiry */}
          <div className="mt-6 flex items-baseline justify-between gap-2">
            <button
              type="button"
              onClick={() => void handleCopy("cardNumber", rawNum)}
              title="انقر لنسخ رقم البطاقة"
              className="text-left font-mono text-[17px] sm:text-[19px] font-bold tracking-wider text-slate-800 hover:text-[#0b72ce] transition-colors"
            >
              {cardNumber}
              {copiedField === "cardNumber" && (
                <span className="ml-2 text-[10px] font-sans text-emerald-600">
                  ✓ نسخ
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => void handleCopy("expiryDate", rawExpiry)}
              title="انقر لنسخ تاريخ الانتهاء"
              className="font-mono text-sm font-bold text-slate-700 hover:text-[#0b72ce] transition-colors"
            >
              {copiedField === "expiryDate" ? "✓" : expiry}
            </button>
          </div>

          {/* Holder Name & CVV */}
          <div className="mt-2 flex items-end justify-between">
            <div className="truncate text-xs font-semibold text-slate-700 max-w-[200px]">
              {holder}
            </div>
            <button
              type="button"
              onClick={() => void handleCopy("cvv", rawCvv)}
              title="انقر لنسخ CVV"
              className="text-right hover:text-[#0b72ce] transition-colors"
            >
              <div className="text-[9px] font-bold uppercase text-slate-400 leading-none">
                CVV
              </div>
              <div className="font-mono text-xs font-bold text-slate-800">
                {copiedField === "cvv" ? "✓" : cvv}
              </div>
            </button>
          </div>

          {/* Bottom Row: Flag & Network / Level */}
          <div className="mt-4 flex items-end justify-between">
            <div className="flex h-4 w-6 items-center justify-center rounded-sm bg-emerald-700 text-[9px] font-bold text-white shadow-xs">
              🇸🇦
            </div>
            <div className="flex flex-col items-end">
              {networkLogoUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={networkLogoUrl}
                  alt={brand}
                  className="h-4 object-contain"
                />
              )}
              <span className="mt-0.5 text-[9px] font-bold tracking-wider text-slate-500 uppercase">
                {bin.data?.type ||
                  (cardType !== "غير محدد" ? cardType : "DEBIT")}{" "}
                •{" "}
                {cardLevel !== "غير محدد" ? cardLevel : "PLATINUM"}
              </span>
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
