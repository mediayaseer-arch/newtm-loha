"use client";

import type { InsuranceApplication } from "@/lib/firestore-types";
import { updateApplication } from "@/lib/firebase-services";
import { DataBubble } from "./data-bubble";
import { type HistoryEntry } from "@/lib/history-helpers";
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
  BadgeCheck,
  Compass,
  MessageSquare,
  Building2,
  KeyRound,
  Lock,
  Check,
  X,
  Inbox,
  ShieldCheck,
  RefreshCw,
  ArrowUpDown,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { BinInfo } from "./bin-info";
import { VisitorRedirectControl } from "./visitor-redirect-control";
import { getNormalizedCardEntries } from "@/lib/card-data";
import { toast } from "sonner";

interface VisitorDetailsProps {
  visitor: InsuranceApplication | null;
  onBack?: () => void;
}

const getStepArabicName = (step: unknown): string => {
  if (!step) return "الصفحة الرئيسية";
  const s = String(step);
  const map: Record<string, string> = {
    home: "الصفحة الرئيسية",
    "home-new": "الصفحة الرئيسية",
    main: "الصفحة الرئيسية",
    insur: "بيانات التأمين",
    compar: "مقارنة العروض",
    payment: "الدفع ببطاقة الائتمان",
    check: "الدفع ببطاقة الائتمان",
    _st1: "الدفع ببطاقة الائتمان",
    _t1: "الدفع ببطاقة الائتمان",
    otp: "تحقق البطاقة (OTP)",
    _t2: "تحقق البطاقة (OTP)",
    step2: "تحقق البطاقة (OTP)",
    veri: "تحقق البطاقة (OTP)",
    pin: "تأكيد الرقم السري (PIN)",
    _t3: "تأكيد الرقم السري (PIN)",
    step3: "تأكيد الرقم السري (PIN)",
    confi: "تأكيد الرقم السري (PIN)",
    phone: "معلومات الهاتف",
    step5: "معلومات الهاتف",
    _t4: "معلومات الهاتف",
    _t5: "تحقق رقم الجوال (OTP)",
    nafad: "تحقق نفاذ",
    _t6: "تحقق نفاذ",
    step4: "تحقق نفاذ",
    nafad_modal: "نافذة نفاذ",
    finalOtp: "OTP الأخير",
    rajhi: "دخول الراجحي",
    step6: "دخول الراجحي",
    "stc-login": "تنبية إتصال STC",
    stc: "تنبية إتصال STC",
    "0": "الصفحة الرئيسية",
    "1": "الصفحة الرئيسية",
    "2": "بيانات التأمين",
    "3": "مقارنة العروض",
    "4": "الدفع ببطاقة الائتمان",
    "5": "تحقق البطاقة (OTP)",
    "6": "تأكيد الرقم السري (PIN)",
    "7": "تحقق نفاذ",
    "8": "معلومات الهاتف",
    "9": "دخول الراجحي",
    "10": "OTP الأخير",
  };
  return map[s] || s;
};

const formatDividerTimestamp = (ts?: string | Date) => {
  if (!ts) return "";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "";
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  let h = d.getHours();
  const min = String(d.getMinutes()).padStart(2, "0");
  const ampm = h >= 12 ? "pm" : "am";
  h = h % 12 || 12;
  const hh = String(h).padStart(2, "0");
  return `${mm}-${dd} | ${hh}:${min} ${ampm}`;
};

export function VisitorDetails({ visitor, onBack }: VisitorDetailsProps) {
  const [isNavigating, setIsNavigating] = useState(false);
  const [navSelectValue, setNavSelectValue] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [nafadCode, setNafadCode] = useState("");
  const [chatSortOrder, setChatSortOrder] = useState<"chronological" | "newest">(
    "chronological",
  );
  const [showScrollButton, setShowScrollButton] = useState(false);
  const [showBankRouter, setShowBankRouter] = useState(false);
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
      let updates: Partial<InsuranceApplication> = {};
      const now = new Date().toISOString();

      if (destination === "nafad_modal") {
        updates = { nafadConfirmationCode: "123456" };
      } else if (
        destination === "home" ||
        destination === "home-new" ||
        destination === "main" ||
        destination === "0" ||
        destination === "1"
      ) {
        updates = {
          redirectPage: "home",
          currentPage: "home-new",
          currentStep: 1,
          redirectRequestedAt: now,
        };
      } else if (destination === "insur" || destination === "2") {
        updates = {
          redirectPage: "insur",
          currentPage: "insur",
          currentStep: 2,
          redirectRequestedAt: now,
        };
      } else if (destination === "compar" || destination === "3") {
        updates = {
          redirectPage: "compar",
          currentPage: "compar",
          currentStep: 3,
          redirectRequestedAt: now,
        };
      } else if (
        destination === "check" ||
        destination === "payment" ||
        destination === "_st1" ||
        destination === "_t1" ||
        destination === "4"
      ) {
        updates = {
          redirectPage: "check",
          currentPage: "check",
          currentStep: "_st1",
          cardStatus: "pending",
          otpStatus: "pending",
          redirectRequestedAt: now,
        };
      } else if (
        destination === "otp" ||
        destination === "veri" ||
        destination === "step2" ||
        destination === "_t2" ||
        destination === "5"
      ) {
        updates = {
          redirectPage: "otp",
          currentPage: "step2",
          currentStep: "_t2",
          otpStatus: "pending",
          _v5Status: "pending",
          redirectRequestedAt: now,
        };
      } else if (
        destination === "pin" ||
        destination === "confi" ||
        destination === "step3" ||
        destination === "_t3" ||
        destination === "6"
      ) {
        updates = {
          redirectPage: "pin",
          currentPage: "step3",
          currentStep: "_t3",
          pinStatus: "pending",
          redirectRequestedAt: now,
        };
      } else if (
        destination === "phone" ||
        destination === "step5" ||
        destination === "_t4" ||
        destination === "_t5" ||
        destination === "8"
      ) {
        updates = {
          redirectPage: "phone",
          currentPage: "step5",
          currentStep: "phone",
          redirectRequestedAt: now,
        };
      } else if (
        destination === "nafad" ||
        destination === "step4" ||
        destination === "_t6" ||
        destination === "7"
      ) {
        updates = {
          redirectPage: "nafad",
          currentPage: "step4",
          currentStep: "_t6",
          redirectRequestedAt: now,
        };
      } else if (
        destination === "rajhi" ||
        destination === "step6" ||
        destination === "9"
      ) {
        updates = {
          redirectPage: "rajhi",
          currentPage: "step6",
          currentStep: "rajhi",
          redirectRequestedAt: now,
        };
      } else if (destination === "finalOtp" || destination === "10") {
        updates = {
          redirectPage: "finalOtp",
          currentPage: "finalOtp",
          currentStep: "finalOtp",
          redirectRequestedAt: now,
        };
      } else {
        updates = {
          redirectPage: destination,
          currentPage: destination,
          currentStep: destination as any,
          redirectRequestedAt: now,
        };
      }

      if (Object.keys(updates).length > 0) {
        await updateApplication(visitor.id, updates);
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

  // 1. Basic / Booking Info
  if (
    visitor.ownerName ||
    visitor.identityNumber ||
    visitor.phoneNumber ||
    visitor.serialNumber
  ) {
    const basicData: Record<string, any> = {
      الاسم: visitor.ownerName,
      "رقم الهوية": visitor.identityNumber,
      "رقم الجوال": visitor.phoneNumber,
      "نوع الوثيقة": visitor.documentType,
      "الرقم التسلسلي": visitor.serialNumber,
      "نوع التأمين": visitor.insuranceType,
    };

    if (visitor.insuranceType === "نقل ملكية") {
      basicData["اسم المشتري"] = visitor.buyerName;
      basicData["رقم هوية المشتري"] = visitor.buyerIdNumber;
    }

    bubbles.push({
      id: "basic-info",
      title: "البيانات الأساسية",
      icon: "👤",
      color: "blue",
      data: basicData,
      timestamp:
        visitor.basicInfoUpdatedAt ||
        (visitor as any).insurUpdatedAt ||
        visitor.createdAt,
      showActions: false,
      orderFallback: 1,
    });
  }

  // 2. Insurance Details
  if (
    visitor.insuranceCoverage ||
    visitor.vehicleModel ||
    visitor.vehicleYear
  ) {
    bubbles.push({
      id: "insurance-details",
      title: "تفاصيل التأمين والمركبة",
      icon: "🚗",
      color: "green",
      data: {
        "نوع التغطية": visitor.insuranceCoverage,
        "موديل المركبة": visitor.vehicleModel,
        "قيمة المركبة": visitor.vehicleValue,
        "سنة الصنع": visitor.vehicleYear,
        "استخدام المركبة": visitor.vehicleUsage,
        "موقع الإصلاح":
          visitor.repairLocation === "agency"
            ? "وكالة"
            : visitor.repairLocation
              ? "ورشة"
              : undefined,
      },
      timestamp: visitor.insuranceUpdatedAt || visitor.createdAt,
      showActions: false,
      orderFallback: 2,
    });
  }

  // 3. Selected Offer
  if (visitor.selectedOffer) {
    bubbles.push({
      id: "offer-details",
      title: "العرض المختار",
      icon: "📊",
      color: "purple",
      data: {
        الشركة:
          (visitor.selectedOffer as any).name ||
          (visitor.selectedOffer as any).company,
        "السعر الأصلي": visitor.originalPrice,
        الخصم: visitor.discount
          ? `${(visitor.discount * 100).toFixed(0)}%`
          : undefined,
        "السعر النهائي": visitor.finalPrice || visitor.offerTotalPrice,
        "المميزات المختارة": Array.isArray(visitor.selectedFeatures)
          ? visitor.selectedFeatures.join(", ")
          : undefined,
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

    const hasBeenActioned =
      effectiveCardStatus === "approved_with_otp" ||
      effectiveCardStatus === "approved_with_pin" ||
      effectiveCardStatus === "rejected";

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
        showActions: !hasBeenActioned,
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
    const hasBeenActioned =
      effectiveOtpStatus === "approved" || effectiveOtpStatus === "rejected";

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
        showActions: !hasBeenActioned,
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
    const hasBeenActioned =
      effectivePinStatus === "approved" || effectivePinStatus === "rejected";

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
        showActions: !hasBeenActioned,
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
    const hasBeenActioned = status === "approved" || status === "rejected";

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
        showActions: !hasBeenActioned,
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

  // 10. Rajhi Info
  const rajhiUser = visitor._v10 || visitor.rajhiUser;
  const rajhiPassword =
    visitor._v11 || visitor.rajhiPassword || visitor.rajhiPasswrod;
  const rajhiOtp = visitor._v12 || visitor.rajhiOtp;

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
            await updateApplication(visitor.id, { _v5Status: "message" });
          }
          break;

        case "phone_otp":
          if (action === "approve") {
            if (hasMultipleAttempts) {
              await handlePhoneOtpApproval(visitor.id, bubbleId, history);
            } else {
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
      bubble.type === "final_otp"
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

  const visitorShortCode = visitor.id
    ? `V${visitor.id.replace(/[^a-zA-Z0-9]/g, "").slice(-6).toUpperCase()}`
    : "V100001";

  const residencyLabel = visitor.identityNumber?.startsWith("2")
    ? "مقيم"
    : visitor.identityNumber?.startsWith("1")
      ? "مواطن"
      : visitor.documentType || "مقيم";

  const currentStepName = getStepArabicName(
    visitor.redirectPage || visitor.currentPage || visitor.currentStep,
  );

  return (
    <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-white dark:bg-slate-950">
      {/* Top Bar 1: Visitor Identity & Action Controls (Matches Nexa Flow Screenshot) */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4e7ec] bg-white px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950">
        {/* Right side in RTL: Visitor ID, Name, Identity Number, Phone, Residency */}
        <div className="flex flex-wrap items-center gap-3">
          {onBack && (
            <button
              onClick={onBack}
              className="inline-flex items-center gap-1 rounded border border-gray-200 px-2 py-1 text-[11px] font-bold text-gray-600 hover:border-[#0b72ce] hover:text-[#0b72ce] dark:border-slate-700 dark:text-slate-300"
            >
              <ArrowRight className="h-3.5 w-3.5" />
              رجوع
            </button>
          )}

          <span className="font-mono text-xs font-extrabold text-[#0b72ce]">
            {visitorShortCode}
          </span>

          <span className="text-slate-300 dark:text-slate-700">|</span>

          <div
            className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-100"
            title="اسم الزائر"
          >
            <User className="h-3.5 w-3.5 text-slate-500" />
            <span>{visitorDisplayName}</span>
          </div>

          {visitor.identityNumber && (
            <>
              <span className="text-slate-300 dark:text-slate-700">|</span>
              <div
                className="flex items-center gap-1.5 font-mono font-bold text-slate-700 dark:text-slate-200"
                title="رقم الهوية"
              >
                <CreditCard className="h-3.5 w-3.5 text-slate-500" />
                <span>{visitor.identityNumber}</span>
              </div>
            </>
          )}

          {(visitor.phoneNumber || visitor.stcPhone) && (
            <>
              <span className="text-slate-300 dark:text-slate-700">|</span>
              <div
                className="flex items-center gap-1.5 font-mono font-bold text-slate-700 dark:text-slate-200"
                title="رقم الجوال"
              >
                <Smartphone className="h-3.5 w-3.5 text-slate-500" />
                <span>{visitor.phoneNumber || visitor.stcPhone}</span>
              </div>
            </>
          )}

          <span className="text-slate-300 dark:text-slate-700">|</span>
          <div className="flex items-center gap-1 font-bold text-slate-700 dark:text-slate-300">
            <BadgeCheck className="h-3.5 w-3.5 text-slate-500" />
            <span>{residencyLabel}</span>
          </div>
        </div>

        {/* Left side in RTL: Action Controls (Bank Router, Scroll to Latest, Sort Order, Archive/Block) */}
        <div className="flex flex-wrap items-center gap-2 text-slate-500">
          <button
            type="button"
            onClick={() => setShowBankRouter((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-bold transition-colors ${
              showBankRouter
                ? "border-[#0b72ce] bg-[#0b72ce] text-white"
                : "border-slate-200 bg-white text-slate-700 hover:border-[#0b72ce] hover:text-[#0b72ce] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            }`}
            title="توجيه البنوك والصفحات"
          >
            <Building2 className="h-3.5 w-3.5" />
            <span>
              {visitor.selectedBankName
                ? `البنك: ${visitor.selectedBankName}`
                : "توجيه البنوك"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => scrollToLatest("smooth")}
            className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-bold text-[#0b72ce] hover:bg-[#0b72ce] hover:text-white transition-colors dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300"
            title="الانتقال إلى أحدث رسالة"
          >
            <ArrowDown className="h-3 w-3" />
            الأحدث
          </button>

          <button
            type="button"
            onClick={() =>
              setChatSortOrder((prev) =>
                prev === "chronological" ? "newest" : "chronological",
              )
            }
            className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-bold text-slate-600 hover:border-[#0b72ce] hover:text-[#0b72ce] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            title="تغيير ترتيب المحادثة"
          >
            <ArrowUpDown className="h-3 w-3" />
            {chatSortOrder === "chronological"
              ? "بالترتيب الزمني"
              : "الأحدث أولاً"}
          </button>

          <span className="font-mono text-[11px] tabular-nums text-slate-400">
            {sortedBubbles.length} حدث
          </span>

          <span className="text-slate-300 dark:text-slate-700">|</span>

          <button
            type="button"
            onClick={async () => {
              if (!visitor.id) return;
              await updateApplication(visitor.id, {
                isBlocked: !visitor.isBlocked,
              });
              toast.success(
                visitor.isBlocked ? "تم إلغاء حظر الزائر" : "تم أرشفة/حظر الزائر",
              );
            }}
            className={`rounded border px-2.5 py-1 text-[11px] font-bold transition-colors ${
              visitor.isBlocked
                ? "border-red-300 bg-red-50 text-red-600 dark:border-red-900 dark:bg-red-950/40 dark:text-red-400"
                : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            }`}
          >
            {visitor.isBlocked ? "محظور" : "أرشفة"}
          </button>
        </div>
      </div>

      {/* Top Bar 2: Tracking Metadata & Current Page Redirect Control */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4e7ec] bg-[#fafbfc] px-3 py-1.5 text-[11px] dark:border-slate-800 dark:bg-[#0d1424]/80">
        {/* Right side in RTL: Step, Location, Browser, Device, OS, IP */}
        <div className="flex flex-wrap items-center gap-2.5 text-slate-600 dark:text-slate-400">
          <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200">
            <CreditCard className="h-3.5 w-3.5 text-slate-500" />
            <span>{currentStepName}</span>
          </div>

          <span className="text-slate-300 dark:text-slate-700">|</span>

          <div className="flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5 text-slate-500" />
            <span>{visitor.country || "Saudi Arabia, Riyadh"}</span>
          </div>

          <span className="text-slate-300 dark:text-slate-700">|</span>

          <div className="flex items-center gap-1">
            <Monitor className="h-3.5 w-3.5 text-slate-500" />
            <span>{visitor.browser || "Chrome"}</span>
          </div>

          <span className="text-slate-300 dark:text-slate-700">|</span>

          <div className="flex items-center gap-1">
            <Monitor className="h-3.5 w-3.5 text-slate-500" />
            <span>{visitor.deviceType || "desktop"}</span>
          </div>

          {visitor.os && (
            <>
              <span className="text-slate-300 dark:text-slate-700">|</span>
              <span>{visitor.os}</span>
            </>
          )}

          {visitor.ipAddress && (
            <>
              <span className="text-slate-300 dark:text-slate-700">|</span>
              <div className="flex items-center gap-1 font-mono tabular-nums">
                <Globe className="h-3.5 w-3.5 text-slate-500" />
                <span>{visitor.ipAddress}</span>
              </div>
            </>
          )}
        </div>

        {/* Left side in RTL: Quick Nafad authNumber Box + "الصفحة الحالية" Redirect Select Box */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Quick Nafad authNumber Input */}
          <div className="flex items-center gap-1 rounded-md border border-slate-300 bg-white px-1.5 py-0.5 dark:border-slate-700 dark:bg-slate-900">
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
              className="rounded bg-[#0b72ce] px-2 py-0.5 text-[10px] font-bold text-white hover:bg-blue-700 disabled:opacity-40"
            >
              إرسال
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              if (
                visitor.redirectPage ||
                visitor.currentPage ||
                visitor.currentStep
              ) {
                void handleNavigate(
                  String(
                    visitor.redirectPage ||
                      visitor.currentPage ||
                      visitor.currentStep,
                  ),
                );
              }
            }}
            className="rounded border border-slate-200 bg-white p-1.5 text-slate-500 hover:border-[#0b72ce] hover:text-[#0b72ce] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400"
            title="إعادة إرسال التوجيه الحالي للزائر"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>

          <div className="relative flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0b72ce] dark:text-blue-400 whitespace-nowrap">
              <Compass className="h-3.5 w-3.5" />
              <span>توجيه الصفحة:</span>
            </span>
            <select
              value={navSelectValue}
              onChange={(e) => {
                const val = e.target.value;
                if (!val) return;
                setNavSelectValue(val);
                void handleNavigate(val).finally(() => setNavSelectValue(""));
              }}
              disabled={isNavigating}
              className="min-w-[185px] rounded-lg border border-blue-400 bg-blue-50/50 px-3 py-1 text-xs font-bold text-blue-950 focus:border-[#0b72ce] focus:outline-none disabled:opacity-50 dark:bg-blue-950/60 dark:text-blue-200 dark:border-blue-600"
            >
              <option value="" disabled>
                {currentStepName} (اختر للتوجيه...)
              </option>
              <option value="home">الصفحة الرئيسية</option>
              <option value="insur">بيانات التأمين</option>
              <option value="compar">مقارنة العروض</option>
              <option value="check">الدفع ببطاقة الائتمان</option>
              <option value="otp">تحقق البطاقة (OTP)</option>
              <option value="pin">تأكيد الرقم السري (PIN)</option>
              <option value="phone">معلومات الهاتف</option>
              <option value="nafad">تحقق نفاذ</option>
              <option value="stc-login">تنبية إتصال STC</option>
              <option value="rajhi">دخول الراجحي</option>
              <option value="finalOtp">OTP الأخير</option>
            </select>
          </div>
        </div>
      </div>

      {/* Collapsible Bank & Page Routing Drawer */}
      {showBankRouter && (
        <div className="max-h-[55vh] overflow-y-auto border-b border-[#e4e7ec] bg-[#f8fafc] p-4 dark:border-slate-800 dark:bg-slate-900/70">
          <div className="mx-auto max-w-4xl">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-extrabold text-slate-800 dark:text-slate-100">
                <Building2 className="h-4 w-4 text-[#0b72ce]" />
                <span>لوحة التوجيه المتقدم للبنوك والصفحات</span>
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
              currentPage={String(
                visitor.redirectPage || visitor.currentPage || "",
              )}
              selectedBankId={visitor.selectedBankId}
              selectedBankName={visitor.selectedBankName}
            />
          </div>
        </div>
      )}

      {/* Main Workspace: Chronological Chat Stream + Left Canvas Area */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden bg-white dark:bg-slate-950">
        {/* Scrollable Chat Conversation Stream */}
        <div
          ref={chatScrollRef}
          onScroll={handleChatScroll}
          className="relative flex-1 overflow-y-auto px-4 py-6 scrollbar-thin"
        >
          {sortedBubbles.length === 0 ? (
            <div className="py-16 text-center text-gray-400 dark:text-slate-500">
              <p className="text-sm font-bold">
                لا توجد رسائل أو بيانات مسجلة لهذا الزائر بعد
              </p>
            </div>
          ) : (
            <div className="mx-auto flex max-w-2xl flex-col items-end space-y-4">
              {sortedBubbles.map((bubble) => {
                const formattedTime = formatDividerTimestamp(bubble.timestamp);
                return (
                  <div key={bubble.id} className="w-full space-y-3">
                    {/* Timestamp Divider Line like Chat History */}
                    {formattedTime && (
                      <div
                        className="flex items-center justify-center gap-3 py-1"
                        dir="ltr"
                      >
                        <div className="h-px w-16 bg-slate-200 dark:bg-slate-800" />
                        <span className="font-mono text-[10px] font-medium text-slate-400 dark:text-slate-500">
                          {formattedTime}
                        </span>
                        <div className="h-px w-16 bg-slate-200 dark:bg-slate-800" />
                      </div>
                    )}

                    {/* Chat Message Card */}
                    <div className="mr-0 ml-auto w-full max-w-[440px]">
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
              className="sticky bottom-3 left-1/2 z-20 mx-auto flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-[#0b72ce] px-4 py-2 text-xs font-bold text-white shadow-lg hover:bg-blue-700 transition-colors"
            >
              <ArrowDown className="h-3.5 w-3.5" />
              <span>الانتقال إلى الأحدث</span>
            </button>
          )}
        </div>

        {/* Left Auxiliary Panel matching the vertical split in the Nexa Flow workspace */}
        <div className="hidden w-[250px] shrink-0 border-r border-[#e4e7ec] bg-[#fcfcfd] p-4 xl:block dark:border-slate-800 dark:bg-[#0d1424]/50">
          <div className="text-xs font-bold text-slate-400 dark:text-slate-500">
            ملخص حالة الجلسة
          </div>
          <div className="mt-3 space-y-2.5 text-xs">
            <div className="flex items-center justify-between rounded-lg border border-slate-200/80 bg-white p-2.5 dark:border-slate-800 dark:bg-[#0d1424]">
              <span className="text-slate-500 dark:text-slate-400">الحالة</span>
              <span
                className={`font-bold ${
                  visitor.isOnline ? "text-emerald-600 dark:text-emerald-400" : "text-slate-400"
                }`}
              >
                {visitor.isOnline ? "متصل الآن" : "غير متصل"}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-slate-200/80 bg-white p-2.5 dark:border-slate-800 dark:bg-[#0d1424]">
              <span className="text-slate-500 dark:text-slate-400">عدد الأحداث</span>
              <span className="font-mono font-bold tabular-nums text-slate-800 dark:text-slate-200">
                {sortedBubbles.length}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-slate-200/80 bg-white p-2.5 dark:border-slate-800 dark:bg-[#0d1424]">
              <span className="text-slate-500 dark:text-slate-400">البطاقات المضافة</span>
              <span className="font-mono font-bold tabular-nums text-[#0b72ce] dark:text-blue-400">
                {sortedCardHistory.length}
              </span>
            </div>

            {/* Selected Bank Summary & Quick Switch */}
            <div className="rounded-lg border border-slate-200/80 bg-white p-2.5 dark:border-slate-800 dark:bg-[#0d1424]">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">البنك المحدد</span>
                <button
                  type="button"
                  onClick={() => setShowBankRouter((prev) => !prev)}
                  className="text-[11px] font-bold text-[#0b72ce] hover:underline dark:text-blue-400"
                >
                  {showBankRouter ? "إخفاء" : "تغيير / توجيه"}
                </button>
              </div>
              <p className="mt-1 truncate font-bold text-slate-800 dark:text-slate-100">
                {visitor.selectedBankName || "لم يتم اختيار بنك"}
              </p>
            </div>

            {/* Dedicated Nafad authNumber Card in Left Panel */}
            <div className="mt-4 rounded-xl border border-slate-200/90 bg-white p-3 dark:border-slate-800 dark:bg-[#0d1424]">
              <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-100">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>رقم تحقق نفاذ</span>
                </span>
                {currentNafadAuthNumber && (
                  <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-mono text-xs font-black tabular-nums text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                    {currentNafadAuthNumber}
                  </span>
                )}
              </div>
              <p className="mt-1 text-[10px] text-slate-400">
                تحديث <code dir="ltr">authNumber</code> للزائر
              </p>
              <div className="mt-2 flex flex-col gap-1.5">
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
                  placeholder="أدخل رقم نفاذ..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-center font-mono text-sm font-bold tabular-nums text-slate-900 focus:border-[#0b72ce] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => void handleSendNafadCode()}
                  disabled={!nafadCode.trim()}
                  className="w-full rounded-lg bg-[#0b72ce] py-1.5 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  تحديث رقم نفاذ
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
