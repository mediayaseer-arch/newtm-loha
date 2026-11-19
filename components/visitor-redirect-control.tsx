"use client";

import { useState } from "react";
import { updateApplication } from "@/lib/firebase-services";
import {
  ArrowRight,
  Home,
  FileText,
  GitCompare,
  CreditCard,
  Smartphone,
  Shield,
  CheckCircle,
  Building2,
  ExternalLink,
} from "lucide-react";
import Image from "next/image";

interface VisitorRedirectControlProps {
  visitorId: string;
  currentPage?: string;
  selectedBankId?: string;
  selectedBankName?: string;
}

const pages = [
  { id: "home", name: "الصفحة الرئيسية", icon: Home, step: 1, currentPage: "home-new", currentStep: 1 },
  { id: "insur", name: "بيانات التأمين", icon: FileText, step: 2, currentPage: "insur", currentStep: 2 },
  { id: "compar", name: "مقارنة العروض", icon: GitCompare, step: 3, currentPage: "compar", currentStep: 3 },
  { id: "check", name: "الدفع والتحقق", icon: CreditCard, step: 4, currentPage: "check", currentStep: "_st1" },
  { id: "otp", name: "التحقق OTP", icon: CheckCircle, step: 5, currentPage: "step2", currentStep: "_t2" },
  { id: "pin", name: "التحقق PIN", icon: Shield, step: 6, currentPage: "step3", currentStep: "_t3" },
  { id: "nafad", name: "نفاذ", icon: Shield, step: 7, currentPage: "step4", currentStep: "_t6" },
  { id: "phone", name: "معلومات الهاتف", icon: Smartphone, step: 8, currentPage: "step5", currentStep: "phone" },
  { id: "rajhi", name: "دخول الراجحي", icon: Shield, step: 9, currentPage: "step6", currentStep: "rajhi" },
  { id: "stc-login", name: "تسجيل دخول STC", icon: Shield, step: 10, currentPage: "stc-login", currentStep: "stc-login" },
];

const saudiBanks = [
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
    logo: "/assets/aistudio/images_a51f7db3.png",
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
    logo: "/assets/aistudio/1720402059959_aff11845.png",
    defaultRoute: "check",
  },
];

export function VisitorRedirectControl({
  visitorId,
  currentPage,
  selectedBankId,
  selectedBankName,
}: VisitorRedirectControlProps) {
  const [loading, setLoading] = useState(false);
  const [selectedPage, setSelectedPage] = useState<string | null>(null);
  const [currentBankId, setCurrentBankId] = useState(selectedBankId || "");
  const [bankUpdating, setBankUpdating] = useState(false);

  const handleRedirect = async (targetPage: string) => {
    if (!visitorId) {
      alert("معرف الزائر غير موجود");
      return;
    }

    setLoading(true);
    setSelectedPage(targetPage);

    try {
      const pageConfig = pages.find((p) => p.id === targetPage);
      await updateApplication(visitorId, {
        redirectPage: targetPage,
        currentPage: pageConfig?.currentPage || targetPage,
        currentStep: (pageConfig?.currentStep ?? targetPage) as any,
        redirectRequestedAt: new Date().toISOString(),
        redirectRequestedBy: "admin",
      });

      alert(
        `تم إرسال طلب التوجيه إلى ${
          pages.find((p) => p.id === targetPage)?.name
        }`
      );

      setTimeout(() => {
        setSelectedPage(null);
      }, 2000);
    } catch (error) {
      console.error("Error setting redirect:", error);
      alert("حدث خطأ أثناء إرسال طلب التوجيه");
    } finally {
      setLoading(false);
    }
  };

  const handleSelectAndRouteBank = async (bank: { id: string; nameAr: string; nameEn: string; logo: string; defaultRoute: string }) => {
    if (!visitorId) return;
    setBankUpdating(true);
    setCurrentBankId(bank.id);
    try {
      const pageConfig = pages.find((p) => p.id === bank.defaultRoute);
      await updateApplication(visitorId, {
        selectedBankId: bank.id,
        selectedBankName: bank.nameAr,
        bankName: bank.nameAr,
        bankNameEn: bank.nameEn,
        bankLogo: bank.logo,
        redirectPage: bank.defaultRoute,
        currentPage: pageConfig?.currentPage || bank.defaultRoute,
        currentStep: (pageConfig?.currentStep ?? bank.defaultRoute) as any,
        bankUpdatedAt: new Date().toISOString(),
        redirectRequestedAt: new Date().toISOString(),
        redirectRequestedBy: "admin",
      });
      alert(`تم تعيين وتوجيه الزائر خصيصاً إلى: ${bank.nameAr}`);
    } catch (error) {
      console.error("Error updating bank selection and routing:", error);
      alert("حدث خطأ أثناء حفظ اختيار البنك وتوجيهه");
    } finally {
      setBankUpdating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Database-Driven Bank Selection & Individual Routing Card */}
      <div className="bg-white rounded-2xl border border-gray-100/80 shadow-sm dark:bg-slate-900 dark:border-slate-800 p-6">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">توجيه كل بنك على حدة (اختيار وتوجيه فوري)</h3>
          </div>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
          النقر على أي بن أدناه سيقوم بحفظ البنك للزائر وتوجيهه فوراً إلى صفحة الدفع أو صفحة البنك المخصصة له في الوقت الفعلي.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {saudiBanks.map((bank) => {
            const isSelected = currentBankId === bank.id || selectedBankName === bank.nameAr;
            return (
              <div
                key={bank.id}
                className={`flex items-center justify-between p-3.5 rounded-xl border transition-all ${
                  isSelected
                    ? "border-blue-600 bg-blue-50/80 text-blue-900 dark:bg-blue-950/50 dark:text-blue-200 dark:border-blue-500 shadow-xs"
                    : "border-slate-200 bg-white hover:bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-900"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="relative h-10 w-12 shrink-0 overflow-hidden rounded-lg bg-white p-1 border border-slate-200 dark:border-slate-800 flex items-center justify-center">
                    <Image
                      src={bank.logo}
                      alt={bank.nameAr}
                      fill
                      sizes="48px"
                      className="object-contain p-0.5"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div className="min-w-0 flex-1 text-right">
                    <span className="font-bold text-sm block truncate">{bank.nameAr}</span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block truncate" dir="ltr">
                      {bank.nameEn}
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => void handleSelectAndRouteBank(bank)}
                  disabled={bankUpdating}
                  className="shrink-0 mr-2 flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50 transition"
                  title="تحديد وتوجيه فوري"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>توجيه</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Page Routing Control Card */}
      <div className="bg-white rounded-2xl border border-gray-100/80 shadow-sm dark:bg-slate-900 dark:border-slate-800 p-6">
        <div className="flex items-center gap-2 mb-2">
          <ArrowRight className="h-5 w-5 text-blue-600 dark:text-blue-400" />
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white">توجيه الزائر والتحكم بالمسار العام</h3>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
          أرسل الزائر إلى أي صفحة من صفحات الموقع في الوقت الفعلي ({pages.length} صفحات).
        </p>

        <div className="space-y-3">
          {currentPage && (
            <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg dark:bg-blue-950/30 dark:border-blue-900">
              <p className="text-sm text-blue-800 dark:text-blue-300">
                <span className="font-semibold">الصفحة الحالية للزائر:</span>{" "}
                {pages.find((p) => p.id === currentPage)?.name || currentPage}
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {pages.map((page) => {
              const Icon = page.icon;
              const isCurrentPage = currentPage === page.id;
              const isSelected = selectedPage === page.id;

              return (
                <button
                  key={page.id}
                  onClick={() => void handleRedirect(page.id)}
                  disabled={loading || isCurrentPage}
                  className={`h-auto py-4 px-4 rounded-xl border flex flex-col items-start gap-2 transition-all text-right font-medium ${
                    isCurrentPage
                      ? "border-blue-300 bg-blue-50/50 text-blue-900 opacity-60 cursor-not-allowed dark:bg-blue-950/20 dark:border-blue-900 dark:text-blue-300"
                      : isSelected
                        ? "border-green-600 bg-green-600 text-green-50 shadow-md"
                        : "border-slate-200 bg-white hover:bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-900"
                  }`}
                >
                  <div className="flex items-center gap-2 w-full">
                    <Icon className="h-5 w-5 shrink-0" />
                    <span className="font-bold">{page.name}</span>
                  </div>
                  <span className="text-xs opacity-80">
                    الخطوة {page.step} من {pages.length}
                  </span>
                  {isCurrentPage && (
                    <span className="text-xs bg-blue-100 text-blue-800 px-2 py-0.5 rounded font-bold dark:bg-blue-900 dark:text-blue-200">
                      الصفحة الحالية
                    </span>
                  )}
                  {isSelected && (
                    <span className="text-xs bg-white text-green-800 px-2 py-0.5 rounded font-bold">
                      تم الإرسال ✓
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-4 p-3 bg-slate-50 border border-slate-200 rounded-lg dark:bg-slate-950 dark:border-slate-800">
            <p className="text-xs text-slate-600 dark:text-slate-400">
              💡 <strong>ملاحظة:</strong> سيتم توجيه الزائر تلقائياً إلى الصفحة المحددة في الوقت الفعلي، بغض النظر عن الصفحة التي يتواجد فيها حالياً.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
