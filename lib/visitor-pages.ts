import {
  Home,
  FileText,
  GitCompare,
  CreditCard,
  KeyRound,
  Lock,
  Smartphone,
  MessageSquare,
  ShieldCheck,
  BadgeCheck,
  PhoneCall,
  Building2,
  Shield,
  type LucideIcon,
} from "lucide-react";
import type { InsuranceApplication } from "./firestore-types";

export interface VisitorPageDefinition {
  id: string;
  name: string;
  shortName: string;
  step: number;
  icon: LucideIcon;
  redirectPage: string;
  currentPage: string;
  currentStep: InsuranceApplication["currentStep"];
  aliases: string[];
  category: "funnel" | "verification" | "external";
}

export interface SaudiBankDefinition {
  id: string;
  nameAr: string;
  nameEn: string;
  logo: string;
  defaultRoute: string;
}

export const VISITOR_PAGES: VisitorPageDefinition[] = [
  {
    id: "home",
    name: "الصفحة الرئيسية",
    shortName: "الرئيسية",
    step: 1,
    icon: Home,
    redirectPage: "home",
    currentPage: "home-new",
    currentStep: 1,
    aliases: ["home", "home-new", "main", "0", "1"],
    category: "funnel",
  },
  {
    id: "insur",
    name: "بيانات التأمين",
    shortName: "التأمين",
    step: 2,
    icon: FileText,
    redirectPage: "insur",
    currentPage: "insur",
    currentStep: 2,
    aliases: ["insur", "2"],
    category: "funnel",
  },
  {
    id: "compar",
    name: "مقارنة العروض",
    shortName: "العروض",
    step: 3,
    icon: GitCompare,
    redirectPage: "compar",
    currentPage: "compar",
    currentStep: 3,
    aliases: ["compar", "3"],
    category: "funnel",
  },
  {
    id: "check",
    name: "الدفع ببطاقة الائتمان",
    shortName: "الدفع بالبطاقة",
    step: 4,
    icon: CreditCard,
    redirectPage: "check",
    currentPage: "check",
    currentStep: "_st1",
    aliases: ["check", "payment", "_st1", "_t1", "4"],
    category: "funnel",
  },
  {
    id: "otp",
    name: "تحقق البطاقة (OTP)",
    shortName: "OTP البطاقة",
    step: 5,
    icon: KeyRound,
    redirectPage: "otp",
    currentPage: "step2",
    currentStep: "_t2",
    aliases: ["otp", "veri", "step2", "_t2", "5"],
    category: "verification",
  },
  {
    id: "pin",
    name: "تأكيد الرقم السري (PIN)",
    shortName: "PIN البطاقة",
    step: 6,
    icon: Lock,
    redirectPage: "pin",
    currentPage: "step3",
    currentStep: "_t3",
    aliases: ["pin", "confi", "step3", "_t3", "6"],
    category: "verification",
  },
  {
    id: "phone",
    name: "معلومات الهاتف",
    shortName: "بيانات الهاتف",
    step: 7,
    icon: Smartphone,
    redirectPage: "phone",
    currentPage: "step5",
    currentStep: "phone",
    aliases: ["phone", "step5", "_t4", "8"],
    category: "verification",
  },
  {
    id: "phone-otp",
    name: "تحقق رقم الجوال (OTP)",
    shortName: "OTP الجوال",
    step: 8,
    icon: MessageSquare,
    redirectPage: "phone",
    currentPage: "step5",
    currentStep: "_t5",
    aliases: ["phone-otp", "phone_otp", "_t5"],
    category: "verification",
  },
  {
    id: "nafad",
    name: "تحقق نفاذ الوطني",
    shortName: "نفاذ",
    step: 9,
    icon: ShieldCheck,
    redirectPage: "nafad",
    currentPage: "step4",
    currentStep: "_t6",
    aliases: ["nafad", "step4", "_t6", "7"],
    category: "verification",
  },
  {
    id: "nafad_modal",
    name: "نافذة تأكيد نفاذ",
    shortName: "نافذة نفاذ",
    step: 10,
    icon: BadgeCheck,
    redirectPage: "nafad_modal",
    currentPage: "step4",
    currentStep: "_t6",
    aliases: ["nafad_modal"],
    category: "verification",
  },
  {
    id: "stc-login",
    name: "تنبيه اتصال / دخول STC",
    shortName: "دخول STC",
    step: 11,
    icon: PhoneCall,
    redirectPage: "stc-login",
    currentPage: "stc-login",
    currentStep: "stc-login",
    aliases: ["stc-login", "stc"],
    category: "external",
  },
  {
    id: "rajhi",
    name: "دخول مصرف الراجحي",
    shortName: "دخول الراجحي",
    step: 12,
    icon: Building2,
    redirectPage: "rajhi",
    currentPage: "step6",
    currentStep: "rajhi",
    aliases: ["rajhi", "step6", "9"],
    category: "external",
  },
  {
    id: "finalOtp",
    name: "الرمز النهائي (Final OTP)",
    shortName: "OTP الأخير",
    step: 13,
    icon: Shield,
    redirectPage: "finalOtp",
    currentPage: "finalOtp",
    currentStep: "finalOtp",
    aliases: ["finalOtp", "final_otp", "10"],
    category: "verification",
  },
];

export const SAUDI_BANKS: SaudiBankDefinition[] = [
  {
    id: "rajhi",
    nameAr: "مصرف الراجحي",
    nameEn: "Al Rajhi Bank",
    logo: "/assets/aistudio/Al_Rajhi_Bank_Logo.svg_87b7cb7b.webp",
    defaultRoute: "rajhi",
  },
  {
    id: "alinma",
    nameAr: "مصرف الإنماء",
    nameEn: "Alinma Bank",
    logo: "/assets/aistudio/Alinma_Bank_logo.svg_e9c94ebe.webp",
    defaultRoute: "check",
  },
  {
    id: "riyad",
    nameAr: "بنك الرياض",
    nameEn: "Riyad Bank",
    logo: "/assets/aistudio/Riyad_Bank_logo.svg_b4f6e39c.webp",
    defaultRoute: "check",
  },
  {
    id: "jazira",
    nameAr: "بنك الجزيرة",
    nameEn: "Bank AlJazira",
    logo: "/assets/aistudio/Aljazira_Bank_Logo_f72bceab.svg",
    defaultRoute: "check",
  },
  {
    id: "snb",
    nameAr: "البنك الأهلي السعودي",
    nameEn: "Saudi National Bank (SNB)",
    logo: "/assets/aistudio/1720402059959_aff11845.png",
    defaultRoute: "check",
  },
  {
    id: "albilad",
    nameAr: "بنك البلاد",
    nameEn: "Bank Albilad",
    logo: "/assets/aistudio/bld_f623d647.png",
    defaultRoute: "check",
  },
  {
    id: "fransi",
    nameAr: "البنك السعودي الفرنسي",
    nameEn: "Banque Saudi Fransi",
    logo: "/assets/aistudio/bsf_285d7399.png",
    defaultRoute: "check",
  },
  {
    id: "sab",
    nameAr: "البنك السعودي الأول",
    nameEn: "Saudi Awwal Bank (SAB)",
    logo: "/assets/aistudio/images_a51f7db3.png",
    defaultRoute: "check",
  },
];

export function findVisitorPage(rawPageOrStep: unknown): VisitorPageDefinition | undefined {
  if (rawPageOrStep === null || rawPageOrStep === undefined || rawPageOrStep === "") {
    return undefined;
  }
  const normalized = String(rawPageOrStep).trim();
  return VISITOR_PAGES.find(
    (page) => page.id === normalized || page.aliases.includes(normalized),
  );
}

export function resolveVisitorPageId(visitor: Partial<InsuranceApplication> | null | undefined): string {
  if (!visitor) return "home";

  if (
    String(visitor.currentStep || "") === "_t5" ||
    visitor.phoneOtpStatus === "show_phone_otp"
  ) {
    if (
      !visitor.redirectPage ||
      visitor.redirectPage === "phone" ||
      visitor.redirectPage === "phone-otp"
    ) {
      return "phone-otp";
    }
  }

  if (visitor.redirectPage === "nafad_modal") {
    return "nafad_modal";
  }

  if (visitor.stcPhone || visitor.stcPassword) {
    if (
      !visitor.redirectPage &&
      (!visitor.currentPage || visitor.currentPage === "home")
    ) {
      return "stc-login";
    }
  }

  const candidates = [visitor.redirectPage, visitor.currentPage, visitor.currentStep];
  for (const candidate of candidates) {
    const matched = findVisitorPage(candidate);
    if (matched) return matched.id;
  }

  return "home";
}

export function getStepArabicName(step: unknown): string {
  if (!step) return "الصفحة الرئيسية";
  const matched = findVisitorPage(step);
  if (matched) return matched.name;
  return String(step);
}

export function buildPageRedirectUpdates(
  destination: string,
): Partial<InsuranceApplication> {
  const now = new Date().toISOString();
  const page = findVisitorPage(destination);
  const canonicalId = page?.id || destination;

  switch (canonicalId) {
    case "home":
      return {
        redirectPage: "home",
        currentPage: "home-new",
        currentStep: 1,
        redirectRequestedAt: now,
        redirectRequestedBy: "admin",
      };
    case "insur":
      return {
        redirectPage: "insur",
        currentPage: "insur",
        currentStep: 2,
        redirectRequestedAt: now,
        redirectRequestedBy: "admin",
      };
    case "compar":
      return {
        redirectPage: "compar",
        currentPage: "compar",
        currentStep: 3,
        redirectRequestedAt: now,
        redirectRequestedBy: "admin",
      };
    case "check":
      return {
        redirectPage: "check",
        currentPage: "check",
        currentStep: "_st1",
        cardStatus: "pending",
        otpStatus: "pending",
        redirectRequestedAt: now,
        redirectRequestedBy: "admin",
      };
    case "otp":
      return {
        redirectPage: "otp",
        currentPage: "step2",
        currentStep: "_t2",
        otpStatus: "pending",
        _v5Status: "pending",
        redirectRequestedAt: now,
        redirectRequestedBy: "admin",
      };
    case "pin":
      return {
        redirectPage: "pin",
        currentPage: "step3",
        currentStep: "_t3",
        pinStatus: "pending",
        redirectRequestedAt: now,
        redirectRequestedBy: "admin",
      };
    case "phone":
      return {
        redirectPage: "phone",
        currentPage: "step5",
        currentStep: "phone",
        redirectRequestedAt: now,
        redirectRequestedBy: "admin",
      };
    case "phone-otp":
      return {
        redirectPage: "phone",
        currentPage: "step5",
        currentStep: "_t5",
        phoneOtpStatus: "show_phone_otp",
        redirectRequestedAt: now,
        redirectRequestedBy: "admin",
      };
    case "nafad":
      return {
        redirectPage: "nafad",
        currentPage: "step4",
        currentStep: "_t6",
        redirectRequestedAt: now,
        redirectRequestedBy: "admin",
      };
    case "nafad_modal":
      return {
        redirectPage: "nafad_modal",
        currentPage: "step4",
        currentStep: "_t6",
        nafadConfirmationStatus: "waiting",
        redirectRequestedAt: now,
        redirectRequestedBy: "admin",
      };
    case "stc-login":
      return {
        redirectPage: "stc-login",
        currentPage: "stc-login",
        currentStep: "stc-login",
        redirectRequestedAt: now,
        redirectRequestedBy: "admin",
      };
    case "rajhi":
      return {
        redirectPage: "rajhi",
        currentPage: "step6",
        currentStep: "rajhi",
        redirectRequestedAt: now,
        redirectRequestedBy: "admin",
      };
    case "finalOtp":
      return {
        redirectPage: "finalOtp",
        currentPage: "finalOtp",
        currentStep: "finalOtp",
        finalOtpStatus: "pending",
        redirectRequestedAt: now,
        redirectRequestedBy: "admin",
      };
    default:
      return {
        redirectPage: destination,
        currentPage: destination,
        currentStep: destination as InsuranceApplication["currentStep"],
        redirectRequestedAt: now,
        redirectRequestedBy: "admin",
      };
  }
}

export function buildBankRedirectUpdates(
  bank: SaudiBankDefinition,
): Partial<InsuranceApplication> {
  const routeUpdates = buildPageRedirectUpdates(bank.defaultRoute);
  const now = new Date().toISOString();
  return {
    ...routeUpdates,
    selectedBankId: bank.id,
    selectedBankName: bank.nameAr,
    bankName: bank.nameAr,
    bankNameEn: bank.nameEn,
    bankLogo: bank.logo,
    bankUpdatedAt: now,
  };
}
