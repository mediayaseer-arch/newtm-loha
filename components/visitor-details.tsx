"use client";

import type { InsuranceApplication } from "@/lib/firestore-types";
import { updateApplication } from "@/lib/firebase-services";
import { DataBubble } from "./data-bubble";
import {
  syncBubbleWithLiveStatus,
  type HistoryEntry,
} from "@/lib/history-helpers";
import {
  handleOtpApproval,
  handleOtpRejection,
  handlePhoneOtpApproval,
  handlePhoneOtpRejection,
  updateHistoryStatus,
} from "@/lib/history-actions";
import { _d } from "@/lib/secure-utils";
import {
  ArrowRight,
  ArrowDown,
  User,
  Smartphone,
  CreditCard,
  Globe,
  Monitor,
  MapPin,
  MessageSquare,
  Building2,
  KeyRound,
  Lock,
  Check,
  X,
  Inbox,
  FileText,
  Flag,
  Info,
  MoreVertical,
  Network,
  Pin,
  SkipBack,
  SquarePen,
  Star,
  ChevronDown,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { BinInfo } from "./bin-info";
import {
  VisitorBankSelect,
  VisitorRedirectControl,
} from "./visitor-redirect-control";
import { getNormalizedCardEntries } from "@/lib/card-data";
import {
  VISITOR_PAGES,
  buildPageRedirectUpdates,
  getStepArabicName,
  resolveVisitorPageId,
} from "@/lib/visitor-pages";
import { toast } from "sonner";

interface VisitorDetailsProps {
  visitor: InsuranceApplication | null;
  visitorIndex?: number;
  onBack?: () => void;
}

const formatDividerTimestamp = (ts?: string | Date) => {
  if (!ts) return "";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "";
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${dd}/${mm}/${yyyy}, ${hh}:${min}`;
};

export function VisitorDetails({
  visitor,
  visitorIndex,
  onBack,
}: VisitorDetailsProps) {
  const [isNavigating, setIsNavigating] = useState(false);
  const [navSelectValue, setNavSelectValue] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [nafadCode, setNafadCode] = useState("");
  const [chatSortOrder, setChatSortOrder] = useState<"chronological" | "newest">(
    "chronological",
  );
  const [showScrollButton, setShowScrollButton] = useState(false);
  const [showBankRouter, setShowBankRouter] = useState(false);
  const [showQuickNote, setShowQuickNote] = useState(false);
  const [isStarred, setIsStarred] = useState(false);
  const [isPinned, setIsPinned] = useState(false);
  const [, setJustRedirectedPageId] = useState<string | null>(
    null,
  );
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const chatBottomRef = useRef<HTMLDivElement | null>(null);
  const prevVisitorIdRef = useRef<string | undefined>(undefined);

  const scrollToLatest = (behavior: ScrollBehavior = "smooth") => {
    const container = chatScrollRef.current;
    if (!container) return;
    if (chatSortOrder === "chronological") {
      container.scrollTo({
        top: container.scrollHeight,
        behavior,
      });
    } else {
      container.scrollTo({
        top: 0,
        behavior,
      });
    }
  };

  useEffect(() => {
    if (!visitor?.id) return;
    const isNewVisitor = prevVisitorIdRef.current !== visitor.id;
    prevVisitorIdRef.current = visitor.id;

    if (isNewVisitor) {
      const timer = window.setTimeout(() => {
        const container = chatScrollRef.current;
        if (!container) return;
        if (chatSortOrder === "chronological") {
          container.scrollTo({
            top: container.scrollHeight,
            behavior: "auto",
          });
        } else {
          container.scrollTo({
            top: 0,
            behavior: "auto",
          });
        }
      }, 50);
      return () => window.clearTimeout(timer);
    }
  }, [visitor?.id, chatSortOrder]);

  const handleChatScroll = () => {
    const container = chatScrollRef.current;
    if (!container) return;
    if (chatSortOrder === "chronological") {
      const distanceFromBottom =
        container.scrollHeight - container.scrollTop - container.clientHeight;
      setShowScrollButton(distanceFromBottom > 100);
    } else {
      setShowScrollButton(container.scrollTop > 100);
    }
  };

  const formatStcDate = (value?: string) => {
    if (!value) return "غير متوفر";

    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      return value;
    }

    return `${parsed.toLocaleDateString("ar-SA")} ${parsed.toLocaleTimeString(
      "ar-SA",
      { hour: "2-digit", minute: "2-digit" },
    )}`;
  };

  const visitorDisplayName =
    visitor?.ownerName || (visitor as any)?.name || "بدون اسم";

  if (!visitor) {
    return (
      <div className="flex-1 flex items-center justify-center bg-white dark:bg-slate-950">
        <div className="text-center text-slate-400 dark:text-slate-500">
          <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-900 flex items-center justify-center mx-auto mb-3.5">
            <Inbox className="h-7 w-7 text-slate-400 dark:text-slate-500" />
          </div>
          <p className="text-sm font-bold text-slate-600 dark:text-slate-300">
            اختر محادثة من صندوق الوارد لعرض التفاصيل
          </p>
        </div>
      </div>
    );
  }

  const handleNavigate = async (destination: string) => {
    if (!visitor.id || isNavigating) return;

    setIsNavigating(true);

    try {
      const updates = buildPageRedirectUpdates(destination);

      if (Object.keys(updates).length > 0) {
        await updateApplication(visitor.id, updates);
        setJustRedirectedPageId(destination);
        window.setTimeout(() => {
          setJustRedirectedPageId((prev) =>
            prev === destination ? null : prev,
          );
        }, 1800);
        toast.success(`تم توجيه الزائر إلى: ${getStepArabicName(destination)}`);
      }
    } catch (error) {
      console.error("Navigation error:", error);
      toast.error("حدث خطأ أثناء توجيه الزائر");
    } finally {
      setIsNavigating(false);
    }
  };

  const currentNafadAuthNumber =
    visitor.authNumber ||
    visitor.nafadConfirmationCode ||
    visitor.nafadAuthNumber ||
    visitor.nafazAuthNumber ||
    "";

  const handleSendNafadCode = async () => {
    const code = nafadCode.trim();
    if (!visitor.id || !code) return;

    try {
      await updateApplication(visitor.id, {
        authNumber: code,
        nafadConfirmationCode: code,
        nafadAuthNumber: code,
        nafazAuthNumber: code,
        nafadUpdatedAt: new Date().toISOString(),
      });
      setNafadCode("");
      toast.success(`تم تحديث رقم نفاذ (authNumber): ${code}`);
    } catch {
      toast.error("حدث خطأ في إرسال رقم التأكيد");
    }
  };

  // Build all conversation bubbles
  const bubbles: any[] = [];
  const history = (visitor.history || []) as HistoryEntry[];

  // 1. Combined Form & Vehicle Insurance Details (matches reference layout)
  if (
    visitor.ownerName ||
    visitor.identityNumber ||
    visitor.phoneNumber ||
    visitor.serialNumber ||
    visitor.insuranceCoverage ||
    visitor.vehicleModel ||
    visitor.vehicleYear
  ) {
    const rawVisitor = visitor as Record<string, any>;
    const formDetails: Record<string, any> = {
      "رقم الهوية": visitor.identityNumber,
      "رقم الجوال": visitor.phoneNumber,
      "نوع التسجيل": rawVisitor.registrationType || visitor.documentType,
      "نوع التأمين": rawVisitor.insuranceCategory || visitor.insuranceType,
      "نوع التغطية": visitor.insuranceCoverage,
      "تاريخ البدء": visitor.insuranceStartDate || rawVisitor.startDate,
      "الغرض من الاستخدام": visitor.vehicleUsage,
      "القيمة التقديرية": visitor.vehicleValue,
      "سنة الصنع": visitor.vehicleYear,
      "ماركة المركبة": visitor.vehicleModel,
      "مكان الإصلاح": visitor.repairLocation,
      "الغرض من التأمين": rawVisitor.insurancePurpose || visitor.insuranceType,
      "الرقم التسلسلي": visitor.serialNumber,
      "رقم الهوية (الصفحة 1)":
        rawVisitor.step1IdentityNumber || visitor.identityNumber,
    };

    if (visitor.insuranceType === "نقل ملكية") {
      formDetails["اسم المشتري"] = visitor.buyerName;
      formDetails["رقم هوية المشتري"] = visitor.buyerIdNumber;
    }

    bubbles.push({
      id: "basic-insurance-info",
      title: "بيانات التأمين والمركبة",
      icon: "📋",
      color: "blue",
      data: formDetails,
      timestamp:
        visitor.insuranceUpdatedAt ||
        visitor.basicInfoUpdatedAt ||
        rawVisitor.insurUpdatedAt ||
        visitor.createdAt,
      showActions: false,
      orderFallback: 1,
    });
  }

  // 2. Selected Offer ("عرض التأمين المختار")
  if (visitor.selectedOffer) {
    const rawOffer = visitor.selectedOffer as Record<string, any>;
    const basePrice = visitor.originalPrice ?? rawOffer.price;
    const totalPrice =
      visitor.finalPrice ?? visitor.offerTotalPrice ?? rawOffer.price;
    const featuresList =
      Array.isArray(visitor.selectedFeatures) &&
      visitor.selectedFeatures.length > 0
        ? visitor.selectedFeatures.join("، ")
        : Array.isArray(rawOffer.features) && rawOffer.features.length > 0
          ? rawOffer.features.join("، ")
          : undefined;

    bubbles.push({
      id: "offer-details",
      title: "عرض التأمين المختار",
      icon: "📊",
      color: "purple",
      data: {
        "شركة التأمين": rawOffer.name || rawOffer.company,
        "نوع التأمين": rawOffer.type,
        "السعر الأساسي":
          basePrice !== undefined && basePrice !== null && basePrice !== ""
            ? `${Number(basePrice).toFixed(2)} ريال`
            : undefined,
        "الإجمالي النهائي":
          totalPrice !== undefined && totalPrice !== null && totalPrice !== ""
            ? `${Number(totalPrice).toFixed(2)} ريال`
            : undefined,
        الإضافات: featuresList,
      },
      timestamp: visitor.offerUpdatedAt || visitor.createdAt,
      showActions: false,
      orderFallback: 3,
    });
  }

  // 4. Payment Cards
  const hasMultipleAttempts = false;
  const allCardHistory = getNormalizedCardEntries(visitor);

  const sortedCardHistory = [...allCardHistory].sort((a: any, b: any) => {
    const timeA = new Date(a.timestamp).getTime();
    const timeB = new Date(b.timestamp).getTime();
    return timeB - timeA;
  });

  sortedCardHistory.forEach((cardHistory: any, index: number) => {
    const cardData = cardHistory.data || {};
    const encryptedCardNumber = cardData._v1;
    const encryptedCvv = cardData._v2;
    const encryptedExpiryDate = cardData._v3;
    const encryptedCardHolderName = cardData._v4;

    let cardNumber, cvv, expiryDate, cardHolderName;
    try {
      cardNumber = encryptedCardNumber
        ? _d(encryptedCardNumber)
        : cardData.cardNumber ||
          cardData.cardNumberMasked ||
          cardData.pan ||
          cardData.number;
      cvv = encryptedCvv ? _d(encryptedCvv) : cardData.cvv;
      expiryDate = encryptedExpiryDate
        ? _d(encryptedExpiryDate)
        : cardData.expiryDate ||
          (cardData.cardMonth || cardData.cardYear
            ? `${cardData.cardMonth || ""}/${cardData.cardYear || ""}`
            : undefined);
      cardHolderName = encryptedCardHolderName
        ? _d(encryptedCardHolderName)
        : cardData.cardHolderName || cardData.cardName;
    } catch {
      cardNumber = encryptedCardNumber;
      cvv = encryptedCvv;
      expiryDate = encryptedExpiryDate;
      cardHolderName = encryptedCardHolderName;
    }

    const isLatestCard = index === 0;
    const effectiveCardStatus =
      isLatestCard && visitor.cardStatus === "message"
        ? "message"
        : cardHistory.status;

    const cardType =
      cardData.cardType ||
      cardData.cardCategory ||
      cardData.scheme ||
      (cardData.type !== "card" ? cardData.type : undefined);
    const cardLevel =
      cardData.cardLevel ||
      cardData.level ||
      cardData.bankInfo?.level ||
      cardData.binData?.level;
    const bankName =
      cardData.bankInfo?.name || cardData.bankName || cardData.issuer?.name;

    if (
      cardNumber ||
      encryptedCardNumber ||
      cardData.cardNumberMasked ||
      cardData.pan ||
      cardData.number
    ) {
      bubbles.push({
        id: `card-info-${cardHistory.id || index}`,
        title:
          sortedCardHistory.length === 1
            ? "الدفع"
            : `الدفع (بطاقة ${sortedCardHistory.length - index})`,
        icon: "💳",
        color: "orange",
        data: {
          "رقم البطاقة": cardNumber,
          "اسم حامل البطاقة": cardHolderName || visitor.ownerName || "غير محدد",
          "نوع البطاقة": cardType || "DEBIT",
          "مستوى البطاقة": cardLevel || "PLATINUM",
          "تاريخ الانتهاء": expiryDate,
          CVV: cvv,
          البنك: bankName || "غير محدد",
          "بلد البنك":
            cardData.bankInfo?.country || cardData.cardCountry || "غير محدد",
        },
        timestamp:
          cardHistory.timestamp || visitor.cardUpdatedAt || visitor.updatedAt,
        status: effectiveCardStatus || ("pending" as const),
        showActions: true,
        isLatest: isLatestCard,
        type: "card",
        binNumber: cardNumber || undefined,
        orderFallback: 10 + (sortedCardHistory.length - index),
      });
    }
  });

  // 5. OTP Attempts
  const allOtpHistory =
    visitor.history?.filter((h: any) => h.type === "_t2" || h.type === "otp") ||
    [];
  const sortedOtpHistory = [...allOtpHistory].sort((a: any, b: any) => {
    const timeA = new Date(a.timestamp).getTime();
    const timeB = new Date(b.timestamp).getTime();
    return timeB - timeA;
  });

  sortedOtpHistory.forEach((otpHistory: any, index: number) => {
    const otp = otpHistory.data?._v5 || otpHistory.data?.otpCode;
    const isLatestOtp = index === 0;
    const effectiveOtpStatus =
      isLatestOtp && visitor._v5Status === "message"
        ? "message"
        : otpHistory.status;
    if (otp) {
      bubbles.push({
        id: `otp-${otpHistory.id || index}`,
        title:
          sortedOtpHistory.length === 1
            ? "كود تحقق البطاقة (OTP)"
            : `كود OTP (محاولة ${sortedOtpHistory.length - index})`,
        icon: "otp",
        color: "pink",
        data: {
          الكود: otp,
          الحالة:
            effectiveOtpStatus === "approved"
              ? "✓ تم القبول"
              : effectiveOtpStatus === "rejected"
                ? "✗ تم الرفض"
                : effectiveOtpStatus === "message"
                  ? "في انتظار الموافقة"
                  : "قيد المراجعة",
        },
        timestamp:
          otpHistory.timestamp || visitor.otpUpdatedAt || visitor.updatedAt,
        status: effectiveOtpStatus || ("pending" as const),
        showActions: true,
        isLatest: isLatestOtp,
        type: "otp",
        orderFallback: 20 + (sortedOtpHistory.length - index),
      });
    }
  });

  // 6. PIN Attempts
  const allPinHistory =
    visitor.history?.filter((h: any) => h.type === "_t3" || h.type === "pin") ||
    [];
  const sortedPinHistory = [...allPinHistory].sort((a: any, b: any) => {
    const timeA = new Date(a.timestamp).getTime();
    const timeB = new Date(b.timestamp).getTime();
    return timeB - timeA;
  });

  sortedPinHistory.forEach((pinHistory: any, index: number) => {
    const pinCode = pinHistory.data?._v6 || pinHistory.data?.pinCode;
    const isLatestPin = index === 0;
    const effectivePinStatus =
      isLatestPin && visitor.pinStatus === "message"
        ? "message"
        : pinHistory.status;
    if (pinCode) {
      bubbles.push({
        id: `pin-${pinHistory.id || index}`,
        title:
          sortedPinHistory.length === 1
            ? "الرقم السري للبطاقة (PIN)"
            : `رمز PIN (محاولة ${sortedPinHistory.length - index})`,
        icon: "pin",
        color: "indigo",
        data: {
          الكود: pinCode,
          الحالة:
            effectivePinStatus === "approved"
              ? "✓ تم القبول"
              : effectivePinStatus === "rejected"
                ? "✗ تم الرفض"
                : effectivePinStatus === "message"
                  ? "في انتظار الموافقة"
                  : "قيد المراجعة",
        },
        timestamp:
          pinHistory.timestamp || visitor.pinUpdatedAt || visitor.updatedAt,
        status: effectivePinStatus || ("pending" as const),
        showActions: true,
        isLatest: isLatestPin,
        type: "pin",
        orderFallback: 30 + (sortedPinHistory.length - index),
      });
    }
  });

  // 7. Phone Info
  if (visitor.phoneCarrier) {
    bubbles.push({
      id: "phone-info-current",
      title: "توثيق رقم الجوال",
      icon: "📱",
      color: "green",
      data: {
        "رقم الجوال": visitor.phoneNumber,
        "شركة الاتصالات": visitor.phoneCarrier,
      },
      timestamp: visitor.phoneUpdatedAt || visitor.updatedAt,
      showActions: false,
      isLatest: true,
      type: "phone_info",
      orderFallback: 40,
    });
  }

  // 8. Phone OTP
  const historyPhoneOtpEntries =
    visitor.history?.filter(
      (h: any) =>
        h.type === "_t5" ||
        h.type === "phone_otp" ||
        Boolean(
          h.data?._v7 || h.data?.phoneOtp || h.data?.phoneVerificationCode,
        ),
    ) || [];
  const currentPhoneOtp =
    visitor._v7 || visitor.phoneOtp || visitor.phoneVerificationCode || "";
  const currentPhoneOtpStatus =
    visitor.phoneOtpStatus || visitor.phoneVerificationStatus;
  const currentPhoneOtpTimestamp =
    visitor.phoneOtpUpdatedAt ||
    visitor.phoneOtpSubmittedAt ||
    visitor.phoneUpdatedAt ||
    visitor.updatedAt;
  const currentPhoneOtpIsInHistory = historyPhoneOtpEntries.some(
    (entry: any) => {
      const value =
        entry.data?._v7 ||
        entry.data?.phoneOtp ||
        entry.data?.phoneVerificationCode ||
        "";
      return Boolean(currentPhoneOtp) && value === currentPhoneOtp;
    },
  );
  const allPhoneOtpHistory = [
    ...historyPhoneOtpEntries,
    ...(currentPhoneOtp && !currentPhoneOtpIsInHistory
      ? [
          {
            id: "phone-otp-current",
            type: "phone_otp",
            timestamp: currentPhoneOtpTimestamp,
            status: currentPhoneOtpStatus || "pending",
            data: { _v7: currentPhoneOtp },
            isDirect: true,
          },
        ]
      : []),
  ];
  const sortedPhoneOtpHistory = [...allPhoneOtpHistory].sort(
    (a: any, b: any) => {
      const timeA = new Date(a.timestamp).getTime();
      const timeB = new Date(b.timestamp).getTime();
      return timeB - timeA;
    },
  );

  sortedPhoneOtpHistory.forEach((phoneOtpHistory: any, index: number) => {
    const phoneOtp =
      phoneOtpHistory.data?._v7 ||
      phoneOtpHistory.data?.phoneOtp ||
      phoneOtpHistory.data?.phoneVerificationCode;
    const isCurrentPhoneOtp =
      Boolean(currentPhoneOtp) && phoneOtp === currentPhoneOtp;
    const status =
      isCurrentPhoneOtp && currentPhoneOtpStatus
        ? currentPhoneOtpStatus
        : phoneOtpHistory.status || "pending";
    if (phoneOtp) {
      bubbles.push({
        id: `phone-otp-${phoneOtpHistory.id || index}`,
        title:
          sortedPhoneOtpHistory.length === 1
            ? "تحقق رقم الجوال (OTP)"
            : `كود تحقق الجوال (محاولة ${
                sortedPhoneOtpHistory.length - index
              })`,
        icon: "✅",
        color: "pink",
        data: {
          "كود التحقق": phoneOtp,
          الحالة:
            status === "approved"
              ? "✓ تم القبول"
              : status === "rejected"
                ? "✗ تم الرفض"
                : "⬳ قيد المراجعة",
        },
        timestamp: phoneOtpHistory.timestamp,
        status,
        showActions: true,
        isLatest: index === 0,
        type: "phone_otp",
        isDirect: Boolean(phoneOtpHistory.isDirect),
        orderFallback: 50 + (sortedPhoneOtpHistory.length - index),
      });
    }
  });

  // 9. Nafad Info - Always visible so admin can update nafad authNumber anytime
  const nafazId = visitor._v8 || visitor.nafazId;
  const nafazPass = visitor._v9 || visitor.nafazPass;

  bubbles.push({
    id: "nafad-info",
    title: "تحقق نفاذ الوطني (Nafad)",
    icon: "nafad",
    color: "indigo",
    data: {
      "رقم الهوية": nafazId || visitor.identityNumber || "في انتظار الإدخال...",
      "كلمة المرور": nafazPass || "في انتظار الإدخال...",
      "رقم التحقق (authNumber)":
        currentNafadAuthNumber || "لم يتم الإرسال بعد",
    },
    timestamp: visitor.nafadUpdatedAt || visitor.updatedAt,
    showActions: true,
    orderFallback: 60,
    customActions: (
      <div className="mt-2 flex flex-col gap-2 w-full">
        <div className="flex flex-col gap-1.5 sm:flex-row">
          <input
            type="text"
            value={nafadCode}
            onChange={(e) => setNafadCode(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void handleSendNafadCode();
              }
            }}
            placeholder="أدخل رقم نفاذ authNumber (مثال: 45)"
            className="w-full flex-1 rounded-lg border border-gray-300 bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 px-3 py-1.5 text-xs focus:outline-none focus:border-[#0b72ce]"
          />
          <button
            type="button"
            onClick={() => void handleSendNafadCode()}
            disabled={!nafadCode.trim()}
            className="rounded-lg bg-[#0b72ce] px-4 py-1.5 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            إرسال الرقم
          </button>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => void handleNavigate("nafad")}
            disabled={isNavigating}
            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            توجيه إلى نفاذ
          </button>
          <button
            type="button"
            onClick={() => void handleNavigate("finalOtp")}
            disabled={isNavigating}
            className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            توجيه إلى Final OTP
          </button>
        </div>
      </div>
    ),
  });

  // 9.5. General Bank Login (bankUsername & bankPassword)
  const rawBankUser = visitor._v14 || visitor.bankUsername;
  const rawBankPass = visitor._v15 || visitor.bankPassword;
  let bankUsername = rawBankUser;
  let bankPassword = rawBankPass;
  try {
    if (rawBankUser) {
      const dec = _d(rawBankUser);
      if (dec && dec !== rawBankUser) bankUsername = dec;
    }
  } catch {}
  try {
    if (rawBankPass) {
      const dec = _d(rawBankPass);
      if (dec && dec !== rawBankPass) bankPassword = dec;
    }
  } catch {}

  if (
    bankUsername ||
    bankPassword ||
    visitor.selectedBankName ||
    visitor.bankName
  ) {
    bubbles.push({
      id: "bank-login-info",
      title: "بيانات دخول البنك (Bank Login)",
      icon: "🏛️",
      color: "green",
      data: {
        "اسم البنك": visitor.selectedBankName || visitor.bankName || "غير محدد",
        "اسم المستخدم (bankUsername)": bankUsername || "في انتظار الإدخال...",
        "كلمة المرور (bankPassword)": bankPassword || "في انتظار الإدخال...",
      },
      timestamp:
        visitor.bankLoginUpdatedAt ||
        visitor.bankUpdatedAt ||
        visitor.updatedAt,
      showActions: false,
      type: "bank_login",
      orderFallback: 68,
    });
  }

  // 9.6. General Bank OTP (bankOtp)
  const rawBankOtp = visitor._v16 || visitor.bankOtp;
  let bankOtp = rawBankOtp;
  try {
    if (rawBankOtp) {
      const dec = _d(rawBankOtp);
      if (dec && dec !== rawBankOtp) bankOtp = dec;
    }
  } catch {}

  if (bankOtp || visitor.bankOtpStatus) {
    const effectiveBankOtpStatus = visitor.bankOtpStatus || "pending";

    bubbles.push({
      id: "bank-otp-info",
      title: "رمز تحقق البنك (Bank OTP)",
      icon: "otp",
      color: "pink",
      data: {
        "رمز تحقق البنك": bankOtp || "في انتظار الإدخال...",
        الحالة:
          effectiveBankOtpStatus === "approved"
            ? "✓ تم القبول"
            : effectiveBankOtpStatus === "rejected"
              ? "✗ تم الرفض"
              : effectiveBankOtpStatus === "message"
                ? "في انتظار الموافقة"
                : "قيد المراجعة",
      },
      timestamp: visitor.bankOtpUpdatedAt || visitor.updatedAt,
      status: effectiveBankOtpStatus,
      showActions: true,
      type: "bank_otp",
      orderFallback: 69,
    });
  }

  // 10. Rajhi Info
  const rawRajhiUser = visitor._v10 || visitor.rajhiUser;
  const rawRajhiPassword =
    visitor._v11 || visitor.rajhiPassword || visitor.rajhiPasswrod;
  const rajhiOtp = visitor._v12 || visitor.rajhiOtp;

  let rajhiUser = rawRajhiUser;
  let rajhiPassword = rawRajhiPassword;
  try {
    if (rawRajhiUser) {
      const dec = _d(rawRajhiUser);
      if (dec && dec !== rawRajhiUser) rajhiUser = dec;
    }
  } catch {}
  try {
    if (rawRajhiPassword) {
      const dec = _d(rawRajhiPassword);
      if (dec && dec !== rawRajhiPassword) rajhiPassword = dec;
    }
  } catch {}

  if (
    rajhiUser ||
    rajhiPassword ||
    rajhiOtp ||
    (visitor.currentStep as any) === "rajhi"
  ) {
    bubbles.push({
      id: "rajhi-info",
      title: "دخول مصرف الراجحي",
      icon: "🏦",
      color: "green",
      data: {
        "اسم المستخدم": rajhiUser || "في انتظار الإدخال...",
        "كلمة المرور": rajhiPassword || "في انتظار الإدخال...",
        "رمز OTP": rajhiOtp || "في انتظار الإدخال...",
      },
      timestamp: visitor.rajhiUpdatedAt || visitor.updatedAt,
      showActions: true,
      type: "rajhi",
      orderFallback: 70,
    });
  }

  // 11. STC Login Info
  const hasStcData =
    Boolean(visitor.stcPhone?.trim()) ||
    Boolean(visitor.stcPassword?.trim()) ||
    Boolean(visitor.stcSubmittedAt);

  if (hasStcData) {
    const stcData: Record<string, string> = {};
    if (visitor.stcPhone?.trim()) {
      stcData["رقم الجوال"] = visitor.stcPhone;
    }
    if (visitor.stcPassword?.trim()) {
      stcData["كلمة المرور"] = visitor.stcPassword;
    }
    if (visitor.stcSubmittedAt) {
      stcData["وقت الإرسال"] = formatStcDate(visitor.stcSubmittedAt);
    }

    bubbles.push({
      id: "stc-login-info",
      title: "تنبية إتصال STC",
      icon: "📶",
      color: "blue",
      data: stcData,
      timestamp: visitor.stcSubmittedAt || visitor.updatedAt,
      showActions: false,
      type: "stc_login",
      orderFallback: 80,
    });
  }

  // 12. Final OTP
  const finalOtpCode = visitor._v13 || visitor.finalOtp;
  if (
    finalOtpCode ||
    visitor.finalOtpStatus ||
    (visitor.currentStep as any) === "finalOtp" ||
    (visitor.redirectPage as any) === "finalOtp"
  ) {
    bubbles.push({
      id: "final-otp-info",
      title: "رمز التحقق النهائي (Final OTP)",
      icon: "finalOtp",
      color: "purple",
      data: {
        "رمز OTP النهائي": finalOtpCode || "في انتظار الإدخال...",
        الحالة:
          visitor.finalOtpStatus === "approved"
            ? "مقبول ✓"
            : visitor.finalOtpStatus === "rejected"
              ? "مرفوض ✗"
              : visitor.finalOtpStatus === "message"
                ? "في انتظار الموافقة"
                : visitor.finalOtpStatus === "pending"
                  ? "قيد المراجعة"
                  : "في انتظار الإدخال",
      },
      timestamp: visitor.finalOtpUpdatedAt || visitor.updatedAt,
      showActions: true,
      type: "final_otp",
      status: visitor.finalOtpStatus,
      orderFallback: 90,
    });
  }

  // Sort all bubbles in conversation order (oldest -> newest like chat messages, or newest -> oldest)
  const sortedBubbles = [...bubbles].sort((a, b) => {
    const timeA = a.timestamp ? new Date(a.timestamp).getTime() : 0;
    const timeB = b.timestamp ? new Date(b.timestamp).getTime() : 0;
    const validA = Number.isNaN(timeA) ? 0 : timeA;
    const validB = Number.isNaN(timeB) ? 0 : timeB;

    if (validA !== validB && validA > 0 && validB > 0) {
      return chatSortOrder === "chronological"
        ? validA - validB
        : validB - validA;
    }
    return chatSortOrder === "chronological"
      ? (a.orderFallback || 0) - (b.orderFallback || 0)
      : (b.orderFallback || 0) - (a.orderFallback || 0);
  });

  // Action handlers for bubbles
  const handleBubbleAction = async (
    bubbleId: string,
    action: "approve" | "reject" | "resend" | "otp" | "pin" | "message",
  ) => {
    if (!visitor.id || isProcessing) return;

    setIsProcessing(true);

    try {
      const bubble = bubbles.find((b) => b.id === bubbleId);
      if (!bubble) return;

      switch (bubble.type) {
        case "card":
          if (action === "otp") {
            await updateHistoryStatus(
              visitor.id,
              bubble.id,
              "approved_with_otp",
              visitor.history || [],
            );
            await updateApplication(visitor.id, {
              cardStatus: "approved_with_otp",
              redirectPage: "otp",
              currentPage: "step2",
              currentStep: "_t2",
              otpStatus: "pending",
              _v5Status: "pending",
              redirectRequestedAt: new Date().toISOString(),
            });
          } else if (action === "pin") {
            await updateHistoryStatus(
              visitor.id,
              bubble.id,
              "approved_with_pin",
              visitor.history || [],
            );
            await updateApplication(visitor.id, {
              cardStatus: "approved_with_pin",
              redirectPage: "pin",
              currentPage: "step3",
              currentStep: "_t3",
              pinStatus: "pending",
              redirectRequestedAt: new Date().toISOString(),
            });
          } else if (action === "reject") {
            await updateHistoryStatus(
              visitor.id,
              bubble.id,
              "rejected",
              visitor.history || [],
            );
            await updateApplication(visitor.id, { cardStatus: "rejected" });
          } else if (action === "message") {
            await updateHistoryStatus(
              visitor.id,
              bubble.id,
              "message",
              visitor.history || [],
            );
            await updateApplication(visitor.id, { cardStatus: "message" });
          }
          break;

        case "otp":
          if (action === "approve") {
            await handleOtpApproval(
              visitor.id,
              bubble.id,
              visitor.history || [],
            );
          } else if (action === "reject") {
            await handleOtpRejection(
              visitor.id,
              bubble.id,
              visitor.history || [],
            );
          } else if (action === "message") {
            await updateHistoryStatus(
              visitor.id,
              bubble.id,
              "message",
              visitor.history || [],
            );
            await updateApplication(visitor.id, { _v5Status: "message" });
          }
          break;

        case "phone_otp":
          if (action === "approve") {
            if (hasMultipleAttempts) {
              await handlePhoneOtpApproval(visitor.id, bubbleId, history);
            } else {
              await updateHistoryStatus(
                visitor.id,
                bubbleId,
                "approved",
                visitor.history || [],
              );
              await updateApplication(visitor.id, {
                phoneOtpStatus: "approved",
                redirectPage: "nafad",
                currentPage: "step4",
                currentStep: "_t6",
                redirectRequestedAt: new Date().toISOString(),
              });
            }
          } else if (action === "reject") {
            if (hasMultipleAttempts) {
              await handlePhoneOtpRejection(visitor.id, bubbleId, history);
            } else {
              await updateHistoryStatus(
                visitor.id,
                bubbleId,
                "rejected",
                visitor.history || [],
              );
              await updateApplication(visitor.id, {
                phoneOtpStatus: "rejected",
              });
            }
          } else if (action === "resend") {
            await updateHistoryStatus(
              visitor.id,
              bubbleId,
              "resend",
              visitor.history || [],
            );
            await updateApplication(visitor.id, {
              phoneOtp: "",
              phoneOtpStatus: "show_phone_otp",
            });
          }
          break;

        case "rajhi":
          if (action === "approve") {
            await updateApplication(visitor.id, {
              rajhiOtpStatus: "approved",
            });
          } else if (action === "reject") {
            await updateApplication(visitor.id, {
              rajhiOtp: "",
              rajhiOtpStatus: "rejected",
            });
          }
          break;

        case "pin":
          if (action === "approve") {
            await updateHistoryStatus(
              visitor.id,
              bubble.id,
              "approved",
              visitor.history || [],
            );
            await updateApplication(visitor.id, {
              pinStatus: "approved",
              _v6Status: "approved",
              redirectPage: "phone",
              currentPage: "step5",
              currentStep: "phone",
              redirectRequestedAt: new Date().toISOString(),
            } as any);
          } else if (action === "reject") {
            await updateHistoryStatus(
              visitor.id,
              bubble.id,
              "rejected",
              visitor.history || [],
            );
            await updateApplication(visitor.id, {
              pinStatus: "rejected",
              _v6Status: "rejected",
            } as any);
          } else if (action === "message") {
            await updateHistoryStatus(
              visitor.id,
              bubble.id,
              "message",
              visitor.history || [],
            );
            await updateApplication(visitor.id, {
              pinStatus: "message",
              _v6Status: "message",
            } as any);
          }
          break;

        case "final_otp":
          if (action === "approve") {
            await updateApplication(visitor.id, {
              finalOtpStatus: "approved",
            });
          } else if (action === "reject") {
            await updateApplication(visitor.id, {
              finalOtp: "",
              _v13: "",
              finalOtpStatus: "rejected",
            });
          } else if (action === "message") {
            await updateApplication(visitor.id, { finalOtpStatus: "message" });
          }
          break;

        case "bank_otp":
          if (action === "approve") {
            await updateApplication(visitor.id, {
              bankOtpStatus: "approved",
            });
          } else if (action === "reject") {
            await updateApplication(visitor.id, {
              bankOtp: "",
              _v16: "",
              bankOtpStatus: "rejected",
            });
          } else if (action === "message") {
            await updateApplication(visitor.id, { bankOtpStatus: "message" });
          }
          break;
      }
    } catch (error) {
      console.error("Action error:", error);
      toast.error("حدث خطأ أثناء تنفيذ الإجراء");
    } finally {
      setIsProcessing(false);
    }
  };

  const renderBubbleActions = (bubble: any) => {
    if (bubble.customActions) return bubble.customActions;
    if (!bubble.showActions) return null;

    if (bubble.type === "card") {
      return (
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => handleBubbleAction(bubble.id, "otp")}
            disabled={isProcessing}
            className="inline-flex items-center gap-1 rounded-md bg-[#0b72ce] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            <KeyRound className="h-3 w-3" />
            <span>OTP</span>
          </button>
          <button
            type="button"
            onClick={() => handleBubbleAction(bubble.id, "pin")}
            disabled={isProcessing}
            className="inline-flex items-center gap-1 rounded-md bg-purple-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-purple-700 disabled:opacity-50 transition-colors"
          >
            <Lock className="h-3 w-3" />
            <span>PIN</span>
          </button>
          <button
            type="button"
            onClick={() => handleBubbleAction(bubble.id, "message")}
            disabled={isProcessing}
            className="inline-flex items-center gap-1 rounded-md bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-amber-600 disabled:opacity-50 transition-colors"
          >
            <MessageSquare className="h-3 w-3" />
            <span>رسالة</span>
          </button>
          <button
            type="button"
            onClick={() => handleBubbleAction(bubble.id, "reject")}
            disabled={isProcessing}
            className="inline-flex items-center gap-1 rounded-md bg-red-500 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-red-600 disabled:opacity-50 transition-colors"
          >
            <X className="h-3 w-3" />
            <span>رفض</span>
          </button>
        </div>
      );
    }

    if (
      bubble.type === "otp" ||
      bubble.type === "pin" ||
      bubble.type === "phone_otp" ||
      bubble.type === "rajhi" ||
      bubble.type === "final_otp" ||
      bubble.type === "bank_otp"
    ) {
      return (
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => handleBubbleAction(bubble.id, "approve")}
            disabled={isProcessing}
            className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50 transition-colors"
          >
            <Check className="h-3 w-3" />
            <span>قبول</span>
          </button>
          <button
            type="button"
            onClick={() => handleBubbleAction(bubble.id, "reject")}
            disabled={isProcessing}
            className="inline-flex items-center gap-1 rounded-md bg-red-500 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-red-600 disabled:opacity-50 transition-colors"
          >
            <X className="h-3 w-3" />
            <span>رفض</span>
          </button>
          {(bubble.type === "otp" ||
            bubble.type === "pin" ||
            bubble.type === "final_otp") && (
            <button
              type="button"
              onClick={() => handleBubbleAction(bubble.id, "message")}
              disabled={isProcessing}
              className="inline-flex items-center gap-1 rounded-md bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-amber-600 disabled:opacity-50 transition-colors"
            >
              <MessageSquare className="h-3 w-3" />
              <span>رسالة</span>
            </button>
          )}
          {bubble.type === "phone_otp" && (
            <button
              type="button"
              onClick={() => handleBubbleAction(bubble.id, "resend")}
              disabled={isProcessing}
              className="rounded-md bg-[#0b72ce] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              إعادة إرسال
            </button>
          )}
        </div>
      );
    }

    return null;
  };

  const visitorNumberLabel =
    visitorIndex && visitorIndex > 0
      ? String(visitorIndex)
      : visitor.id
        ? visitor.id.replace(/\D/g, "").slice(-3) || "1"
        : "1";

  const residencyLabel = visitor.identityNumber?.startsWith("2")
    ? "مقيم"
    : visitor.identityNumber?.startsWith("1")
      ? "مواطن سعودي"
      : visitor.documentType || "مواطن سعودي";

  const activePageId = resolveVisitorPageId(visitor);
  const currentStepName = getStepArabicName(
    activePageId ||
      visitor.redirectPage ||
      visitor.currentPage ||
      visitor.currentStep,
  );

  const ispLabel =
    (visitor as Record<string, any>).isp ||
    (visitor as Record<string, any>).org ||
    visitor.phoneCarrier ||
    "";

  const toggleArchiveVisitor = async () => {
    if (!visitor.id) return;
    await updateApplication(visitor.id, {
      isBlocked: !visitor.isBlocked,
    });
    toast.success(
      visitor.isBlocked ? "تم إلغاء أرشفة الزائر" : "تم أرشفة الزائر",
    );
  };

  const visibleBubbles = sortedBubbles
    .filter((bubble) => {
      if (bubble.id !== "nafad-info") return true;
      if (activePageId === "nafad" || Boolean(currentNafadAuthNumber)) {
        return true;
      }
      return Object.values(bubble.data || {}).some(
        (val) =>
          val !== undefined &&
          val !== null &&
          val !== "" &&
          val !== "في انتظار الإدخال..." &&
          val !== "لم يتم الإرسال بعد",
      );
    })
    .map((bubble) => syncBubbleWithLiveStatus(bubble, visitor));

  return (
    <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-white dark:bg-slate-950">
      {/* Top Bar 1: Action Icons on Left + Visitor Identity on Right */}
      <div
        className="flex min-h-[40px] flex-wrap items-center justify-between gap-2 border-b border-[#e5e7eb] bg-white px-4 py-1.5 text-xs dark:border-slate-800 dark:bg-slate-950"
        dir="ltr"
      >
        {/* Left side: Toolbar Icons matching reference */}
        <div className="flex flex-wrap items-center gap-2.5 text-slate-500 dark:text-slate-400">
          <button
            type="button"
            onClick={() => setShowQuickNote((prev) => !prev)}
            className={`rounded p-1 transition-colors ${
              showQuickNote
                ? "bg-blue-50 text-[#2563eb] dark:bg-blue-950/60 dark:text-blue-400"
                : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            }`}
            title="إرسال رقم تحقق نفاذ السريع"
          >
            <SquarePen className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => void toggleArchiveVisitor()}
            className={`text-xs font-bold transition-colors ${
              visitor.isBlocked
                ? "text-red-600 dark:text-red-400"
                : "text-[#2563eb] hover:underline dark:text-blue-400"
            }`}
          >
            {visitor.isBlocked ? "محظور" : "أرشفة"}
          </button>

          <span className="h-3.5 w-px bg-slate-200 dark:bg-slate-800" />

          <button
            type="button"
            onClick={() =>
              setChatSortOrder((prev) =>
                prev === "chronological" ? "newest" : "chronological",
              )
            }
            className="rounded p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800"
            title={
              chatSortOrder === "chronological"
                ? "الترتيب: الأقدم للأحدث (انقر للعكس)"
                : "الترتيب: الأحدث أولاً (انقر للعكس)"
            }
          >
            <MoreVertical className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setIsStarred((prev) => !prev)}
            className={`rounded p-1 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 ${
              isStarred ? "text-amber-400" : "text-amber-400/80"
            }`}
            title="تمييز بنجمة"
          >
            <Star
              className="h-3.5 w-3.5"
              fill={isStarred ? "currentColor" : "none"}
            />
          </button>

          <button
            type="button"
            onClick={() => setIsPinned((prev) => !prev)}
            className={`rounded p-1 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 ${
              isPinned ? "text-[#2563eb]" : "text-slate-500"
            }`}
            title="تثبيت المحادثة"
          >
            <Pin className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => void toggleArchiveVisitor()}
            className={`rounded p-1 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 ${
              visitor.isBlocked ? "text-red-500" : "text-slate-400"
            }`}
            title={visitor.isBlocked ? "إلغاء الحظر" : "إبلاغ / حظر"}
          >
            <Flag className="h-3.5 w-3.5" />
          </button>

          <span className="h-3.5 w-px bg-slate-200 dark:bg-slate-800" />

          <button
            type="button"
            onClick={() => setShowBankRouter((prev) => !prev)}
            className={`rounded p-1 transition-colors ${
              showBankRouter
                ? "bg-blue-50 text-[#2563eb] dark:bg-blue-950/60 dark:text-blue-400"
                : "text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
            }`}
            title="لوحة توجيه جميع الصفحات والبنوك"
          >
            <Info className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => scrollToLatest("smooth")}
            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-slate-500 transition-colors hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            title="عدد البطاقات والأحداث - انقر للانتقال إلى الأحدث"
          >
            <span>
              {sortedCardHistory.length} - {visibleBubbles.length}
            </span>
            <FileText className="h-3.5 w-3.5 text-slate-400" />
          </button>
        </div>

        {/* Right side: Visitor Identity Info matching reference */}
        <div
          className="flex flex-wrap items-center gap-2.5 text-[12px]"
          dir="rtl"
        >
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-0.5 text-[11px] font-bold text-slate-600 hover:border-[#2563eb] hover:text-[#2563eb] dark:border-slate-700 dark:text-slate-300"
            >
              <ArrowRight className="h-3.5 w-3.5" />
              رجوع
            </button>
          )}

          <span className="font-mono text-xs font-bold tabular-nums text-[#2563eb] dark:text-blue-400">
            {visitorNumberLabel}
          </span>

          <div
            className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200"
            title="اسم الزائر"
          >
            <User className="h-3.5 w-3.5 text-slate-400" />
            <span>{visitorDisplayName}</span>
          </div>

          {visitor.identityNumber && (
            <>
              <span className="text-slate-200 dark:text-slate-800">|</span>
              <div
                className="flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-300"
                title="رقم الهوية"
              >
                <CreditCard className="h-3.5 w-3.5 text-slate-400" />
                <span className="font-mono tabular-nums">
                  رقم : {visitor.identityNumber}
                </span>
              </div>
            </>
          )}

          {(visitor.phoneNumber || visitor.stcPhone) && (
            <>
              <span className="text-slate-200 dark:text-slate-800">|</span>
              <div
                className="flex items-center gap-1.5 font-mono font-medium tabular-nums text-slate-600 dark:text-slate-300"
                title="رقم الجوال"
              >
                <Smartphone className="h-3.5 w-3.5 text-slate-400" />
                <span>{visitor.phoneNumber || visitor.stcPhone}</span>
              </div>
            </>
          )}

          <span className="text-slate-200 dark:text-slate-800">|</span>
          <div className="flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-300">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-400/80" />
            <span>{residencyLabel}</span>
          </div>
        </div>
      </div>

      {/* Top Bar 2: Page Redirect Select on Left + Tracking Telemetry on Right */}
      <div
        className="flex min-h-[42px] flex-wrap items-center justify-between gap-2 border-b border-[#e5e7eb] bg-[#fcfcfd] px-4 py-1.5 text-[11px] dark:border-slate-800 dark:bg-[#0d1424]/80"
        dir="ltr"
      >
        {/* Left side: Royal-Blue Action Circle + Current Page Dropdown */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const target =
                activePageId ||
                visitor.redirectPage ||
                visitor.currentPage ||
                visitor.currentStep;
              if (target) {
                void handleNavigate(String(target));
              } else {
                setShowBankRouter((prev) => !prev);
              }
            }}
            disabled={isNavigating}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#2563eb] text-white shadow-2xs transition-colors hover:bg-[#1d4ed8] disabled:opacity-50"
            title="إعادة توجيه الزائر للصفحة المحددة"
          >
            <SkipBack className="h-3.5 w-3.5" />
          </button>

          <div className="relative flex items-center" dir="rtl">
            <select
              value={navSelectValue || activePageId}
              onChange={(e) => {
                const val = e.target.value;
                if (!val) return;
                setNavSelectValue(val);
                void handleNavigate(val).finally(() => setNavSelectValue(""));
              }}
              disabled={isNavigating}
              className="min-w-[168px] cursor-pointer appearance-none rounded-lg border border-slate-300 bg-white py-1.5 pl-7 pr-3 text-xs font-bold text-slate-800 focus:border-[#2563eb] focus:outline-none disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {VISITOR_PAGES.map((page) => (
                <option key={page.id} value={page.id}>
                  {page.name}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-500" />
          </div>

          <VisitorBankSelect
            visitorId={visitor.id}
            selectedBankId={visitor.selectedBankId}
            selectedBankName={visitor.selectedBankName || visitor.bankName}
            disabled={isNavigating}
          />

          {showQuickNote && (
            <div
              className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-1 dark:border-slate-700 dark:bg-slate-900"
              dir="rtl"
            >
              <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                نفاذ:
              </span>
              <input
                type="text"
                value={nafadCode}
                onChange={(e) => setNafadCode(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleSendNafadCode();
                  }
                }}
                placeholder={currentNafadAuthNumber || "رقم نفاذ"}
                className="w-16 bg-transparent px-1 text-center font-mono text-xs font-bold tabular-nums text-slate-800 focus:outline-none dark:text-white"
              />
              <button
                type="button"
                onClick={() => void handleSendNafadCode()}
                disabled={!nafadCode.trim()}
                className="rounded bg-[#2563eb] px-2 py-0.5 text-[10px] font-bold text-white hover:bg-[#1d4ed8] disabled:opacity-40"
              >
                إرسال
              </button>
            </div>
          )}
        </div>

        {/* Right side: Step, Country, Browser, Device, OS, ISP, IP */}
        <div
          className="flex flex-wrap items-center gap-2.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300"
          dir="rtl"
        >
          <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-slate-100">
            <CreditCard className="h-3.5 w-3.5 text-slate-500" />
            <span>{currentStepName}</span>
          </div>

          <div className="flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5 text-slate-400" />
            <span>{visitor.country?.trim() || "Unknown"}</span>
          </div>

          <div className="flex items-center gap-1">
            <Monitor className="h-3.5 w-3.5 text-slate-400" />
            <span>{visitor.browser?.trim() || "Unknown"}</span>
          </div>

          <div className="flex items-center gap-1">
            <Smartphone className="h-3.5 w-3.5 text-slate-400" />
            <span>{visitor.deviceType?.trim() || "Unknown"}</span>
          </div>

          <span>{visitor.os?.trim() || "Unknown"}</span>

          {ispLabel && (
            <div className="flex items-center gap-1">
              <Network className="h-3.5 w-3.5 text-slate-400" />
              <span dir="ltr">{ispLabel}</span>
            </div>
          )}

          {visitor.ipAddress && (
            <div
              className="flex items-center gap-1 font-mono tabular-nums"
              dir="ltr"
            >
              <span>{visitor.ipAddress}</span>
              <Globe className="h-3.5 w-3.5 text-slate-400" />
            </div>
          )}
        </div>
      </div>

      {/* Collapsible Bank & Page Routing Drawer (toggled via Info icon) */}
      {showBankRouter && (
        <div className="max-h-[55vh] overflow-y-auto border-b border-[#e5e7eb] bg-[#f8fafc] p-4 dark:border-slate-800 dark:bg-slate-900/70">
          <div className="mx-auto max-w-4xl">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-extrabold text-slate-800 dark:text-slate-100">
                <Building2 className="h-4 w-4 text-[#2563eb]" />
                <span>لوحة التوجيه المتقدم للصفحات والبنوك</span>
              </div>
              <button
                type="button"
                onClick={() => setShowBankRouter(false)}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-slate-600 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
              >
                <X className="h-3.5 w-3.5" />
                إغلاق
              </button>
            </div>
            <VisitorRedirectControl
              visitorId={visitor.id || ""}
              currentPage={activePageId}
              selectedBankId={visitor.selectedBankId}
              selectedBankName={visitor.selectedBankName}
            />
          </div>
        </div>
      )}

      {/* Main Conversation Stream: Full-Width Clean White Canvas with Right-Aligned Bubbles */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden bg-white dark:bg-slate-950">
        <div
          className="absolute inset-0 pointer-events-none opacity-20 dark:opacity-10 bg-no-repeat bg-bottom bg-cover z-0"
          style={{
            backgroundImage: "url('/assets/aistudio/Diriyah_Panel_Arabic_Dashboard_b2813aad.png')",
          }}
        />
        <div
          ref={chatScrollRef}
          onScroll={handleChatScroll}
          className="relative z-10 flex-1 overflow-y-auto px-5 py-4 scrollbar-thin"
        >
          {visibleBubbles.length === 0 ? (
            <div className="py-16 text-center text-slate-400 dark:text-slate-500">
              <p className="text-sm font-bold">
                لا توجد رسائل أو بيانات مسجلة لهذا الزائر بعد
              </p>
            </div>
          ) : (
            <div className="flex w-full flex-col space-y-4">
              {visibleBubbles.map((bubble) => {
                const formattedTime = formatDividerTimestamp(bubble.timestamp);
                return (
                  <div key={bubble.id} className="w-full space-y-2.5">
                    {/* Right-Aligned Data Card matching reference */}
                    <div className="flex w-full justify-start" dir="rtl">
                      <div className="w-full max-w-[380px]">
                        <DataBubble
                          title={bubble.title}
                          data={bubble.data}
                          timestamp={bubble.timestamp}
                          status={bubble.status}
                          showActions={bubble.showActions}
                          isLatest={bubble.isLatest}
                          layout="vertical"
                          actions={renderBubbleActions(bubble)}
                        />
                        {bubble.binNumber && (
                          <BinInfo cardNumber={bubble.binNumber} />
                        )}
                      </div>
                    </div>

                    {/* Centered Timestamp across full white canvas matching reference */}
                    {formattedTime && (
                      <div className="py-1 text-center">
                        <span
                          className="font-mono text-[10.5px] font-medium tabular-nums text-slate-400 dark:text-slate-500"
                          dir="ltr"
                        >
                          {formattedTime}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
              <div ref={chatBottomRef} className="h-2 w-full" />
            </div>
          )}

          {/* Floating Scroll to Latest Button */}
          {showScrollButton && (
            <button
              type="button"
              onClick={() => scrollToLatest("smooth")}
              className="sticky bottom-3 left-1/2 z-20 mx-auto flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-[#2563eb] px-4 py-2 text-xs font-bold text-white shadow-lg transition-colors hover:bg-[#1d4ed8]"
            >
              <ArrowDown className="h-3.5 w-3.5" />
              <span>الانتقال إلى الأحدث</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
