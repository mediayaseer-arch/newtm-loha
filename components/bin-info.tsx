"use client";

import { useEffect, useState } from "react";

interface BinData {
  valid?: boolean;
  number?: {
    length?: number;
    luhn?: boolean;
  };
  scheme?: string;
  brand?: string;
  type?: string;
  prepaid?: boolean;
  bank?: {
    name?: string;
    website?: string;
    url?: string;
    phone?: string;
    city?: string;
  };
  country?: {
    name?: string;
    alpha2?: string;
    currency?: string;
    emoji?: string;
  };
}

interface BinInfoProps {
  cardNumber: string;
}

const SCHEME_COLORS: Record<string, string> = {
  VISA: "bg-blue-100 text-blue-800 border-blue-200",
  MASTERCARD: "bg-red-100 text-red-800 border-red-200",
  AMEX: "bg-green-100 text-green-800 border-green-200",
  MADA: "bg-purple-100 text-purple-800 border-purple-200",
};

const TYPE_COLORS: Record<string, string> = {
  CREDIT: "bg-amber-100 text-amber-700",
  DEBIT: "bg-emerald-100 text-emerald-700",
  PREPAID: "bg-slate-100 text-slate-700",
};

const BANK_NAME_AR: Array<[RegExp, string]> = [
  // ===== Non-Saudi "Ahli" / "First" banks first (prevent false Saudi matches) =====
  [/AL[\s-]?AHLI BANK OF KUWAIT|\bABK\b/i, "البنك الأهلي الكويتي"],
  [/JORDAN[\s-]*(?:AL[\s-]*)?AHLI BANK/i, "البنك الأهلي الأردني"],
  [/AHLI UNITED BANK|\bAUB\b/i, "البنك الأهلي المتحد"],
  [/NATIONAL BANK OF EGYPT|\bNBE\b/i, "البنك الأهلي المصري"],
  [/AHLI[\s-]?BANK.*(?:QATAR|Q\.?S\.?C|OMAN|S\.?A\.?O\.?G)|\bAHLIBANK\b/i, "البنك الأهلي"],
  [/FIRST ABU DHABI BANK|\bFAB\b/i, "بنك أبوظبي الأول"],

  // ===== Saudi Arabia =====
  [
    /SAUDI NATIONAL BANK|\bSNB\b|NATIONAL COMMERCIAL BANK|\bNCB\b|SAMBA FINANCIAL|\bSAMBA\b|AL[\s-]?AHLI(?:\s+BANK)?(?:\s+SAUDI)?$/i,
    "البنك الأهلي السعودي",
  ],
  [/AL[\s-]?RAJHI/i, "مصرف الراجحي"],
  [/RIYAD BANK/i, "بنك الرياض"],
  [/BANQUE SAUDI FRANSI|SAUDI FRANSI|\bBSF\b/i, "البنك السعودي الفرنسي"],
  [/ARAB NATIONAL BANK|\bANB\b/i, "البنك العربي الوطني"],
  [/BANK AL[\s-]?BILAD|AL[\s-]?BILAD/i, "بنك البلاد"],
  [/BANK AL[\s-]?JAZIRA|AL[\s-]?JAZIRA/i, "بنك الجزيرة"],
  [/ALINMA|\bINMA\b/i, "مصرف الإنماء"],
  [
    /SAUDI AWWAL BANK|SAUDI BRITISH BANK|\bSABB?\b|SAUDI HOLLANDI|ALAWWAL/i,
    "البنك السعودي الأول",
  ],
  [/GULF INTERNATIONAL BANK|\bGIB\b/i, "البنك الدولي للخليج"],
  [/SAUDI INVESTMENT BANK|\bSAIB\b/i, "البنك السعودي للاستثمار"],
  [/DERAYAH/i, "شركة دراية المالية"],
  [/STC BANK|STC PAY/i, "بنك STC"],

  // ===== UAE =====
  [/EMIRATES NBD|\bENBD\b/i, "بنك الإمارات دبي الوطني"],
  [/ABU DHABI COMMERCIAL BANK|\bADCB\b/i, "بنك أبوظبي التجاري"],
  [/ABU DHABI ISLAMIC BANK|\bADIB\b/i, "مصرف أبوظبي الإسلامي"],
  [/MASHREQ/i, "بنك المشرق"],
  [/DUBAI ISLAMIC BANK|\bDIB\b/i, "بنك دبي الإسلامي"],
  [/NATIONAL BANK OF ABU DHABI|\bNBAD\b/i, "البنك الوطني لأبوظبي"],
  [/UNION NATIONAL BANK|\bUNB\b/i, "بنك الاتحاد الوطني"],
  [/COMMERCIAL BANK OF DUBAI|\bCBD\b/i, "البنك التجاري لدبي"],
  [/EMIRATES ISLAMIC/i, "الإمارات الإسلامي"],
  [/RAK[\s-]?BANK|NATIONAL BANK OF RAS AL KHAIMAH/i, "بنك رأس الخيمة الوطني"],

  // ===== Kuwait =====
  [/NATIONAL BANK OF KUWAIT|\bNBK\b/i, "بنك الكويت الوطني"],
  [/KUWAIT FINANCE HOUSE|\bKFH\b/i, "بيت التمويل الكويتي"],
  [/BURGAN BANK/i, "بنك برقان"],
  [/GULF BANK/i, "البنك الخليجي"],

  // ===== Qatar =====
  [/QATAR NATIONAL BANK|\bQNB\b/i, "بنك قطر الوطني"],
  [/COMMERCIAL BANK OF QATAR/i, "البنك التجاري القطري"],
  [/DOHA BANK/i, "بنك الدوحة"],
  [/QATAR ISLAMIC BANK|\bQIB\b/i, "مصرف قطر الإسلامي"],
  [/MASRAF AL RAYAN/i, "مصرف الريان"],

  // ===== Bahrain =====
  [/BANK OF BAHRAIN AND KUWAIT|\bBBK\b/i, "بنك البحرين والكويت"],
  [/NATIONAL BANK OF BAHRAIN|\bNBB\b/i, "البنك الوطني البحريني"],
  [/BAHRAIN ISLAMIC BANK/i, "مصرف البحرين الإسلامي"],

  // ===== Oman =====
  [/BANK MUSCAT/i, "بنك مسقط"],
  [/NATIONAL BANK OF OMAN|\bNBO\b/i, "البنك الوطني العُماني"],
  [/BANK DHOFAR/i, "بنك ظفار"],
  [/OMAN ARAB BANK/i, "البنك العربي العُماني"],

  // ===== Egypt =====
  [/BANQUE MISR/i, "بنك مصر"],
  [/COMMERCIAL INTERNATIONAL BANK|\bCIB\b.*EGYPT/i, "البنك التجاري الدولي (مصر)"],
  [/BANK OF ALEXANDRIA/i, "بنك الإسكندرية"],
  [/ARAB AFRICAN INTERNATIONAL BANK|\bAAIB\b/i, "البنك العربي الأفريقي الدولي"],

  // ===== Jordan / Lebanon =====
  [/\bARAB BANK\b/i, "البنك العربي"],
  [/BANK OF JORDAN/i, "بنك الأردن"],
  [/BANK AUDI/i, "بنك عودة"],
  [/BLOM BANK/i, "بنك بلوم"],
  [/BYBLOS BANK/i, "بنك بيبلوس"],

  // ===== International — USA =====
  [/JPMORGAN CHASE|CHASE BANK/i, "جي بي مورغان تشيس"],
  [/BANK OF AMERICA/i, "بنك أوف أمريكا"],
  [/CITIBANK|CITIGROUP/i, "سيتي بنك"],
  [/WELLS FARGO/i, "ويلز فارغو"],
  [/GOLDMAN SACHS/i, "غولدمان ساكس"],
  [/MORGAN STANLEY/i, "مورغان ستانلي"],
  [/AMERICAN EXPRESS|\bAMEX\b/i, "أمريكان إكسبريس"],
  [/CAPITAL ONE/i, "كابيتال ون"],
  [/\bUS BANK\b|U\.S\. BANK/i, "يو إس بنك"],
  [/BANK OF NEW YORK|BNY MELLON/i, "بنك نيويورك ميلون"],
  [/PNC BANK/i, "بنك PNC"],
  [/TRUIST/i, "بنك تروست"],
  [/DISCOVER/i, "ديسكفر"],

  // ===== International — Europe =====
  [/\bHSBC\b/i, "إتش إس بي سي"],
  [/BARCLAYS/i, "باركليز"],
  [/LLOYDS/i, "لويدز بنك"],
  [/NATWEST|NATIONAL WESTMINSTER/i, "ناتويست بنك"],
  [/STANDARD CHARTERED/i, "ستاندرد تشارترد"],
  [/SANTANDER/i, "بنك سانتاندر"],
  [/BNP PARIBAS/i, "بي إن بي باريبا"],
  [/SOCIÉTÉ GÉNÉRALE|SOCIETE GENERALE/i, "سوسيتيه جنرال"],
  [/CREDIT AGRICOLE/i, "كريدي أغريكول"],
  [/DEUTSCHE BANK/i, "دويتشه بنك"],
  [/COMMERZBANK/i, "كومرتس بنك"],
  [/\bING BANK\b|\bING GROUP\b/i, "بنك إيه إن جي"],
  [/ABN AMRO/i, "بنك ABN أمرو"],
  [/UNICREDIT/i, "يوني كريدت"],
  [/INTESA SANPAOLO/i, "إنتيسا سان باولو"],
  [/\bUBS\b/i, "بنك UBS"],
  [/CREDIT SUISSE/i, "كريدي سويس"],
  [/RAIFFEISEN/i, "بنك رايفايزن"],
  [/NORDEA/i, "بنك نورديا"],
  [/\bDNB BANK\b/i, "بنك دي إن بي"],
  [/\bSEB BANK\b/i, "بنك SEB"],
  [/SWEDBANK/i, "سويدبنك"],

  // ===== International — Asia & Other =====
  [
    /INDUSTRIAL AND COMMERCIAL BANK OF CHINA|\bICBC\b/i,
    "البنك الصناعي والتجاري الصيني",
  ],
  [/CHINA CONSTRUCTION BANK|\bCCB\b/i, "بنك تشاينا كونستراكشن"],
  [/BANK OF CHINA/i, "بنك الصين"],
  [/AGRICULTURAL BANK OF CHINA/i, "بنك الزراعة الصيني"],
  [/BANK OF COMMUNICATIONS/i, "بنك المواصلات الصيني"],
  [/STATE BANK OF INDIA|\bSBI\b/i, "بنك ولاية الهند"],
  [/HDFC BANK/i, "بنك HDFC"],
  [/ICICI BANK/i, "بنك ICICI"],
  [/AXIS BANK/i, "بنك آكسيس"],
  [/MITSUBISHI UFJ|\bMUFG\b/i, "بنك ميتسوبيشي UFJ"],
  [/SUMITOMO MITSUI/i, "بنك سوميتومو ميتسوي"],
  [/MIZUHO/i, "بنك ميزوهو"],
  [/\bDBS BANK\b/i, "بنك DBS"],
  [/\bOCBC\b/i, "بنك OCBC"],
  [/\bUOB\b/i, "بنك UOB"],
  [/MAYBANK/i, "بنك مايبنك"],
  [/BANGKOK BANK/i, "بنك بانكوك"],
  [/KASIKORN BANK/i, "بنك كاسيكورن"],
];

export function translateBankName(englishName: string): string {
  if (!englishName) return englishName;
  for (const [pattern, arabic] of BANK_NAME_AR) {
    if (pattern.test(englishName)) return arabic;
  }
  return englishName;
}

export function resolveBankLogoUrl(
  bankName: string,
  countryCodeOrName?: string,
): string | null {
  const raw = (bankName || "").trim();
  if (!raw || raw === "غير محدد") return null;

  const n = raw.toLowerCase();
  const countryUpper = (countryCodeOrName || "").trim().toUpperCase();
  const isKnownForeignCountry =
    Boolean(countryUpper) &&
    countryUpper !== "SA" &&
    countryUpper !== "SAU" &&
    !countryUpper.includes("SAUDI") &&
    !countryUpper.includes("سعودي") &&
    countryUpper !== "غير محدد";

  // 1. Al Rajhi Bank (مصرف الراجحي)
  if (/rajhi|راجح/.test(n)) {
    return "/assets/aistudio/Al_Rajhi_Bank_Logo.svg_87b7cb7b.webp";
  }

  // 2. Alinma Bank (مصرف الإنماء)
  if (/alinma|\binma\b|إنماء|انماء/.test(n)) {
    return "/assets/aistudio/Alinma_Bank_logo.svg_e9c94ebe.webp";
  }

  // 3. Riyad Bank (بنك الرياض)
  if (/riyad|الرياض/.test(n)) {
    return "/assets/aistudio/Riyad_Bank_logo.svg_b4f6e39c.webp";
  }

  // 4. Bank AlJazira (بنك الجزيرة)
  if (/jazira|jazeera|جزير/.test(n)) {
    return "/assets/aistudio/Aljazira_Bank_Logo_f72bceab.svg";
  }

  // 5. Bank Albilad (بنك البلاد)
  if (/al[\s-]?bilad|بنك البلاد|البلاد/.test(n)) {
    return "/assets/aistudio/bld_f623d647.png";
  }

  // 6. Banque Saudi Fransi (البنك السعودي الفرنسي)
  if (/saudi fransi|\bbsf\b|السعودي الفرنسي|بنك الفرنسي/.test(n)) {
    return "/assets/aistudio/bsf_285d7399.png";
  }

  // 7. Saudi Awwal Bank - SAB / SABB (البنك السعودي الأول)
  // Exclude UAE First Abu Dhabi Bank (أبوظبي الأول / FAB)
  if (
    !/abu[\s-]?dhabi|أبوظبي|ابوظبي|\bfab\b/.test(n) &&
    (/saudi awwal|saudi british|\bsabb?\b|alawwal|saudi hollandi|السعودي الأول|السعودي الاول|السعودي البريطاني|السعودي الهولندي|البنك الأول|البنك الاول|\bساب\b/.test(
      n,
    ) ||
      (!isKnownForeignCountry && /(?:^|\s)(?:الأول|الاول)(?:$|\s)/.test(n)))
  ) {
    return "/assets/aistudio/images_a51f7db3.png";
  }

  // 8. Saudi National Bank - SNB Alahli (البنك الأهلي السعودي)
  // Never match generic "national" (e.g. Arab National Bank, QNB, NBK) or non-Saudi Ahli banks
  const isNonSaudiAhli =
    /kuwait|jordan|united|egypt|qatar|oman|bahrain|\bahlibank\b|كويت|أردن|اردن|متحد|مصر|قطر|عمان|بحرين/.test(
      n,
    );

  if (
    !isNonSaudiAhli &&
    (/saudi national bank|\bsnb\b|national commercial bank|\bncb\b|samba|الأهلي السعودي|الاهلي السعودي|الأهلي التجاري|الاهلي التجاري|سامبا/.test(
      n,
    ) ||
      (!isKnownForeignCountry &&
        /al[\s-]?ahli|alahli|الأهلي|الاهلي/.test(n)))
  ) {
    return "/assets/aistudio/1720402059959_aff11845.png";
  }

  return null;
}

const COUNTRY_AR: Record<string, string> = {
  "UNITED STATES": "الولايات المتحدة",
  "UNITED KINGDOM": "المملكة المتحدة",
  "SAUDI ARABIA": "المملكة العربية السعودية",
  "UNITED ARAB EMIRATES": "الإمارات العربية المتحدة",
  KUWAIT: "الكويت",
  QATAR: "قطر",
  BAHRAIN: "البحرين",
  OMAN: "عُمان",
  JORDAN: "الأردن",
  EGYPT: "مصر",
  LEBANON: "لبنان",
  IRAQ: "العراق",
  YEMEN: "اليمن",
  GERMANY: "ألمانيا",
  FRANCE: "فرنسا",
  SPAIN: "إسبانيا",
  ITALY: "إيطاليا",
  NETHERLANDS: "هولندا",
  SWITZERLAND: "سويسرا",
  SWEDEN: "السويد",
  NORWAY: "النرويج",
  DENMARK: "الدنمارك",
  FINLAND: "فنلندا",
  CANADA: "كندا",
  AUSTRALIA: "أستراليا",
  CHINA: "الصين",
  JAPAN: "اليابان",
  INDIA: "الهند",
  SINGAPORE: "سنغافورة",
  MALAYSIA: "ماليزيا",
  THAILAND: "تايلاند",
  "SOUTH KOREA": "كوريا الجنوبية",
  TURKEY: "تركيا",
  RUSSIA: "روسيا",
  BRAZIL: "البرازيل",
  MEXICO: "المكسيك",
  INDONESIA: "إندونيسيا",
  PAKISTAN: "باكستان",
  BANGLADESH: "بنغلاديش",
  NIGERIA: "نيجيريا",
  "SOUTH AFRICA": "جنوب أفريقيا",
};

function translateCountry(englishCountry: string): string {
  if (!englishCountry) return englishCountry;
  const upper = englishCountry.toUpperCase();
  return COUNTRY_AR[upper] || englishCountry;
}

const clientCache = new Map<string, BinData | "error">();
const inFlight = new Map<string, Promise<BinData | "error">>();

async function fetchBin(bin: string): Promise<BinData | "error"> {
  const cached = clientCache.get(bin);
  if (cached && cached !== "error") return cached;
  if (inFlight.has(bin)) return inFlight.get(bin)!;

  const promise = fetch(`/api/bin?bin=${bin}`)
    .then((r) => r.json())
    .then((json): BinData | "error" => {
      if (json?.valid) return json as BinData;
      return "error";
    })
    .catch((): "error" => "error")
    .finally(() => inFlight.delete(bin));

  inFlight.set(bin, promise);
  const result = await promise;
  // Do not cache transient provider/network failures. A later render or
  // retry should be able to recover without requiring a full page reload.
  if (result !== "error") {
    clientCache.set(bin, result);
  } else {
    clientCache.delete(bin);
  }
  return result;
}

export function useBinData(cardNumber: string) {
  const [data, setData] = useState<BinData | null>(null);
  const [loading, setLoading] = useState(false);
  const bin = cardNumber?.replace(/\D/g, "").slice(0, 8);

  useEffect(() => {
    if (!bin || bin.length < 6) return;
    let cancelled = false;
    const run = async () => {
      const cached = clientCache.get(bin);
      if (cached) {
        if (!cancelled && cached !== "error") setData(cached);
        return;
      }
      if (!cancelled) setLoading(true);
      const result = await fetchBin(bin);
      if (!cancelled) {
        if (result !== "error") setData(result);
        setLoading(false);
      }
    };
    void run();
    return () => { cancelled = true; };
  }, [bin]);

  const bankNameAr = data ? translateBankName(data.bank?.name || "") : null;
  const countryAr = data ? translateCountry(data.country?.name || "") : null;

  return { data, loading, bankNameAr, countryAr };
}

export function BinInfo({ cardNumber }: BinInfoProps) {
  const [data, setData] = useState<BinData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const bin = cardNumber?.replace(/\D/g, "").slice(0, 8);
  useEffect(() => {
    if (!bin || bin.length < 6) return;

    let cancelled = false;

    const run = async () => {
      const cached = clientCache.get(bin);

      if (cached && cached !== "error") {
        if (!cancelled) {
          setData(cached);
          setLoading(false);
        }
        return;
      }

      if (!cancelled) {
        setLoading(true);
        setError("");
      }

      const result = await fetchBin(bin);

      if (!cancelled) {
        if (result === "error") {
          setError("تعذّر التحقق من BIN");
        } else {
          setData(result);
        }
        setLoading(false);
      }
    };

    void run();

    return () => {
      cancelled = true;
    };
  }, [bin]);
  if (!bin || bin.length < 6) return null;

  if (loading) {
    return (
      <div className="mt-3 flex items-center gap-2 rounded-xl bg-gray-50/80 border border-gray-200/80 px-3 py-2 text-xs text-gray-500">
        <span className="w-3 h-3 border-2 border-gray-300 border-t-gray-600 rounded-full animate-spin" />
        جاري التحقق من BIN...
      </div>
    );
  }

  if (error) {
    return (
      <div className="mt-3 rounded-xl bg-red-50/60 border border-red-100 px-3 py-2 text-xs text-red-500">
        ⚠ {error}
      </div>
    );
  }

  if (!data) return null;

  const schemeKey = data.scheme?.toUpperCase() || "";
  const typeKey = data.type?.toUpperCase() || "";
  const schemeColor =
    SCHEME_COLORS[schemeKey] || "bg-gray-100 text-gray-700 border-gray-200";
  const typeColor = TYPE_COLORS[typeKey] || "bg-gray-100 text-gray-700";

  const bankNameAr = translateBankName(data.bank?.name || "");
  const countryAr = translateCountry(data.country?.name || "");

  return (
    <div className="mt-3 rounded-xl border border-blue-100/80 bg-blue-50/40 overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 border-b border-blue-100/80 bg-blue-50/60">
        <span className="text-xs font-bold text-blue-700">معلومات BIN</span>
        <div className="flex items-center gap-1.5">
          <span
            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${schemeColor}`}
          >
            {data.scheme || "غير محدد"}
          </span>
          <span
            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${typeColor}`}
          >
            {typeKey === "CREDIT"
              ? "ائتماني"
              : typeKey === "DEBIT"
                ? "مدين"
                : typeKey === "PREPAID"
                  ? "مدفوع مسبقاً"
                  : data.type || "غير محدد"}
          </span>
        </div>
      </div>

      <div className="px-3 py-2 space-y-1.5 text-xs">
        <Row
          label="البنك"
          value={bankNameAr}
        />
        <Row label="العلامة" value={data.brand} />
        <Row label="العملة" value={data.country?.currency} />
        <Row
          label="الدولة"
          value={`${countryAr}${data.country?.alpha2 ? ` (${data.country.alpha2})` : ""}`}
        />
        {data.bank?.phone && (
          <Row label="هاتف البنك" value={data.bank.phone} />
        )}
      </div>
    </div>
  );
}

function Row({
  label,
  value,
  originalValue,
}: {
  label: string;
  value?: string;
  originalValue?: string;
}) {
  if (!value) return null;
  return (
    <div className="flex items-start justify-between gap-2">
      <span className="text-gray-500 shrink-0">{label}:</span>
      <div className="text-right">
        <span className="text-gray-800 font-medium break-all">{value}</span>
        {originalValue && (
          <div className="text-[10px] text-gray-400 break-all">
            {originalValue}
          </div>
        )}
      </div>
    </div>
  );
}
