import fs from "fs";
import path from "path";
import PizZip from "pizzip";
import Docxtemplater from "docxtemplater";
import { parseISO, getYear } from "date-fns";
import { normalizeValue } from "@incorp-inc/commons-package";

// Type definitions
interface Address {
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  zipCode?: string;
  country?: string;
  formattedAddress?: string;
}

interface UniqueId {
  NRIC?: {
    nricNumber?: string;
  };
}

interface Document {
  number?: string;
  issueDate?: string;
  expiryDate?: string;
  employer?: string;
  country?: string;
}

interface StockCodeValue {
  stockCode?: string;
  nameOfStockExchange?: string;
  stockCountry?: string;
}

interface LicenseDetail {
  licenseNo?: string;
  regulatorName?: string;
  regulatorCountry?: string;
}

interface IndividualShareholder {
  fullName?: string;
  alias?: string;
  relationship?: string;
  shareholderType?: string;
  companyName?: string;
  shareholdingCurrency?: string;
  shareholdingClass?: string;
  noOfShares?: string;
  issuedShareCapital?: string;
  paidUpShareCapital?: string;
  sharePercentage?: string;
  gender?: string;
  isInActiveParty?: any;
  isInActive?: boolean;
  dateOfBirth?: string;
  placeOfBirth?: string;
  nationality?: string;
  residentialAddress?: Address;
  contactAddressDetails?: Address;
  contactNumber?: string;
  email?: string;
  uniqueId?: UniqueId;
  passportDocument?: Document[];
  finDocument?: Document[];
  sameAsResidentialAddress?: boolean;
  uniqueIdentificationNumber?: string;
  officeAddress?: Address;
  incorporation?: string;
  placeOfIncorporation?: string;
  corporateStockCodeValues?: StockCodeValue[];
  corporateLicenseDetails?: LicenseDetail[];
  statuaryBoard?: string;
}

interface IndustryCode {
  primaryIndustryCodeOption?: string;
  primaryBusinessDescription?: string;
  secondaryIndustryCodeOption?: string;
  secondaryBusinessDescription?: string;
}

interface SignatureKey {
  name?: string;
  dateTime?: string;
  localDateTime?: Date;
}

interface InputData {
  corporationType?: string;
  serviceProvidersAddress?: string;
  registeredOfficeAddress?: Address;
  principleAddressDetails?: Address;
  serviceProviderRegisteredAddress?: Address;
  servicesAvailed?: string[];
  adHocService?: string;
  proposedNames?: string[];
  industryCodeValues?: {
    primaryIndustryCode?: IndustryCode;
    secondaryIndustryCode?: IndustryCode;
  };
  otherCountriesOperation?: string[];
  clientPrincipalCountries?: string[];
  stockCodeValues?: StockCodeValue[];
  licenseDetails?: LicenseDetail[];
  financialYearEnd?: string;
  officerDetails?: IndividualShareholder[];
  signatureKeys?: SignatureKey[];
  [key: string]: any;
}

interface ProcessedIndividual {
  individualNumber: string;
  fullName: string;
  alias: string;
  shareholdingCurrency: string;
  shareholdingClass: string;
  noOfShares: string;
  issuedShareCapital: string;
  paidUpShareCapital: string;
  sharePercentage: string;
  gender: string;
  dateOfBirth: string;
  placeOfBirth: string;
  nationality: string;
  residentialAddress: string;
  contactAddressDetails: string;
  contactNumber: string;
  email: string;
  nricNumber: string;
  finNumber: string;
  finIssueDate: string;
  finExpiryDate: string;
  finEmployer: string;
  passportNumber: string;
  passportIssueDate: string;
  isInActiveParty?: any;
  passportExpiryDate: string;
  passportCountry: string;
  uboYes: string;
  uboNo: string;
  uboNA: string;
  ubo25PercentOrMore: string;
  uboSignificantController: string;
  uboExecutiveAuthority: string;
  isDirector: string;
  isGeneralPartner: string;
  isLimitedPartner: string;
  isPartnerLLP: string;
  isManager: string;
  isAuthorisedRep: string;
  isShareholder: string;
  isOtherRole: string;
  otherRoleValue: string;
}

interface ProcessedCorporate {
  corporateNumber: string;
  corpName: string;
  corpIsShareholder: string;
  corpIsGeneralPartner: string;
  corpIsLimitedPartner: string;
  corpIsPartnerLLP: string;
  corpShareholdingCurrency: string;
  corpShareholdingClass: string;
  corpNoOfShares: string;
  corpIssuedShareCapital: string;
  corpPaidUpShareCapital: string;
  corpSharePercentage: string;
  corpUEN: string;
  corpStockCode: string;
  corpStockName: string;
  corpStockCountry: string;
  corpLicenseNo: string;
  corpLicenseName: string;
  corpLicenseCountry: string;
  corpRegisteredAddress: string;
  corpIncorporationDate: string;
  corpIncorporationPlace: string;
}

interface ProcessedUHP {
  uhpNumber: string;
  uhpName: string;
  uhpStockCode: string;
  uhpStockName: string;
  uhpStockCountry: string;
  uhpLicenseNo: string;
  uhpLicenseName: string;
  uhpLicenseCountry: string;
  uhpStatutoryBoard: string;
}

function safeDateParse(dateValue: any): Date | null {
  if (!dateValue) return null;

  try {
    let parsedDate: Date;

    if (typeof dateValue === "string") {
      parsedDate = parseISO(dateValue);
    } else if (dateValue instanceof Date) {
      parsedDate = dateValue;
    } else {
      parsedDate = new Date(dateValue);
    }

    if (isNaN(parsedDate.getTime())) {
      return null;
    }

    return parsedDate;
  } catch (error) {
    console.warn("Error parsing date:", error);
    return null;
  }
}

const DEFAULT_TIMEZONE = "Asia/Singapore";

function formatDate(
  dateValue: any,
  timezone: string = DEFAULT_TIMEZONE
): string {
  if (!dateValue) return "";

  try {
    // Handle new date-only format: yyyy-MM-dd
    if (
      typeof dateValue === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(dateValue)
    ) {
      const [year, month, day] = dateValue.split("-");
      const date = new Date(Number(year), Number(month) - 1, Number(day));

      return new Intl.DateTimeFormat("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      }).format(date);
    }

    const date = safeDateParse(dateValue);
    if (!date) return "";

    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: "UTC",
      month: "long",
      day: "numeric",
      year: "numeric",
    });

    return formatter.format(date);
  } catch (error) {
    console.warn("Error formatting date with timezone:", error);
    return "";
  }
}


function formatDateWithOffset(dateValue: any, offsetHours: number = 8): string {
  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];

  if (
    typeof dateValue === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(dateValue)
  ) {
    const [year, month, day] = dateValue.split("-");

    return `${months[Number(month) - 1]} ${Number(day)}, ${year}`;
  }

  const date = safeDateParse(dateValue);
  if (!date) return "";

  const offsetMs = offsetHours * 60 * 60 * 1000;
  const localDate = new Date(date.getTime() + offsetMs);



  const month = months[localDate.getUTCMonth()];
  const day = localDate.getUTCDate();
  const year = localDate.getUTCFullYear();

  return `${month} ${day}, ${year}`;
}

function formatTime(
  dateValue: any,
  timezone: string = DEFAULT_TIMEZONE
): string {
  const date = safeDateParse(dateValue);
  if (!date) return "";

  try {
    const timeFormatter = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });

    return timeFormatter.format(date);
  } catch (error) {
    console.warn("Error formatting time with timezone:", error);
    const fallbackFormatter = new Intl.DateTimeFormat("en-US", {
      timeZone: "UTC",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
    return fallbackFormatter.format(date);
  }
}

export {
  formatDate,
  formatDateWithOffset,
  formatTime,
  safeDateParse,
};

function prepareCorporationTypeFlags(data: any): void {
  const typeMap: Record<string, string> = {
    Private_company_limited_by_shares: "PRIVATE COMPANY LIMITED BY SHARES",
    public_company_non_listed: "PUBLIC COMPANY (NON-LISTED)",
    public_company_listed: "PUBLIC COMPANY (LISTED)",
    foreign_company: "FOREIGN COMPANY",
    offshore_company: "OFFSHORE COMPANY",
    limited_partnership: "LIMITED PARTNERSHIP",
    limited_liability_partnership: "LIMITED LIABILITY PARTNERSHIP",
    variable_capital_company: "VARIABLE CAPITAL COMPANY",
    public_company_limited_by_guarantee: "Public Company Limited by Guarantee",
    "PRIVATE COMPANY LIMITED BY SHARES": "PRIVATE COMPANY LIMITED BY SHARES",
    "PUBLIC COMPANY (NON-LISTED)": "PUBLIC COMPANY (NON-LISTED)",
    "PUBLIC COMPANY (LISTED)": "PUBLIC COMPANY (LISTED)",
    "FOREIGN COMPANY": "FOREIGN COMPANY",
    "OFFSHORE COMPANY": "OFFSHORE COMPANY",
    "LIMITED PARTNERSHIP": "LIMITED PARTNERSHIP",
    "LIMITED LIABILITY PARTNERSHIP": "LIMITED LIABILITY PARTNERSHIP",
    "VARIABLE CAPITAL COMPANY": "VARIABLE CAPITAL COMPANY",
  };

  const corporationType = (data.corporationType || "").trim();

  data.isPrivateCompany = false;
  data.isPublicNonListed = false;
  data.isPublicListed = false;
  data.isForeignCompany = false;
  data.isOffshoreCompany = false;
  data.isLimitedPartnership = false;
  data.isLLP = false;
  data.isVCC = false;
  data.isOtherCorpType = false;
  data.otherCorpType = "";
  data.isPublicGuarantee = false;

  const label = typeMap[corporationType] || "";

  switch (label) {
    case "PRIVATE COMPANY LIMITED BY SHARES":
      data.isPrivateCompany = true;
      break;
    case "PUBLIC COMPANY (NON-LISTED)":
      data.isPublicNonListed = true;
      break;
    case "PUBLIC COMPANY (LISTED)":
      data.isPublicListed = true;
      break;
    case "Public Company Limited by Guarantee":
      data.isPublicGuarantee = true;
      break;
    case "FOREIGN COMPANY":
      data.isForeignCompany = true;
      break;
    case "OFFSHORE COMPANY":
      data.isOffshoreCompany = true;
      break;
    case "LIMITED PARTNERSHIP":
      data.isLimitedPartnership = true;
      break;
    case "LIMITED LIABILITY PARTNERSHIP":
      data.isLLP = true;
      break;
    case "VARIABLE CAPITAL COMPANY":
      data.isVCC = true;
      break;
    default:
      data.isOtherCorpType = true;
      data.otherCorpType = corporationType;
      break;
  }
}

function resolveAddressFlags(data: any): void {
  if (data.serviceProvidersAddress === "own") {
    const addr = data.registeredOfficeAddress || {};
    data.ownAddress = [
      addr.addressLine1,
      addr.addressLine2,
      addr.district,
      addr.city,
      addr.zipCode,
      addr.country,
    ]
      .filter(Boolean)
      .join(", ");

    data.isOwnAddress = true;
    data.isServiceProviderAddress = false;
    data.serviceProviderAddress = "";

    const principle = data.principleAddressDetails || {};
    data.principleAddress = [
      principle.addressLine1,
      principle.addressLine2,
      principle.district,
      principle.city,
      principle.zipCode,
      principle.country,
    ]
      .filter(Boolean)
      .join(", ");
  } else {
    const spAddr = data.serviceProviderRegisteredAddress || {};
    data.serviceProviderAddress = [
      spAddr.addressLine1,
      spAddr.addressLine2,
      spAddr.district,
      spAddr.city,
      spAddr.state,
      spAddr.country,
      spAddr.zipCode,
    ]
      .filter(Boolean)
      .join(", ");
    data.isOwnAddress = false;
    data.isServiceProviderAddress = true;
    data.ownAddress = "";
    const principle = data.principleAddressDetails || {};
    data.principleAddress = [
      principle.addressLine1,
      principle.addressLine2,
      principle.district,
      principle.city,
      principle.country,
      principle.zipCode,
    ]
      .filter(Boolean)
      .join(", ");
  }
}

function resolveServices(data: any): void {
  const rawServices = data.servicesAvailed || [];
  const cleaned = rawServices.map((s: any) => s.trim().toLowerCase());

  data.inc = cleaned.includes("incorporation");
  data.cs = cleaned.includes("corporate_secretarial");
  data.nd = cleaned.includes("nominee_director");
  data.ro = cleaned.includes("registered_address");
  data.ad = cleaned.includes("ad-hoc-service");
  data.adHocService = data.adHocService || "";
}

export async function generateDocument(data: InputData) {
  try {
    const templatePath = path.join(process.cwd(), "public", "CDDDocument.docx");
    const content = fs.readFileSync(templatePath, "binary");
    const zip = new PizZip(content);

    const doc = new Docxtemplater(zip, {
      paragraphLoop: true,
      linebreaks: true,
      nullGetter: () => "",
    });

    const processedData: any = { ...data };

    processedData.contactNumber = data.contactNumber || "N/A";
    processedData.email = data.email || "N/A";
    processedData.mobileNumber = data.mobileNumber || "N/A";
    processedData.contactEmail = data.contactEmail || "N/A";
    processedData.corporateWebsite = data.corporateWebsite || "N/A";
    processedData.alias = data.alias || data?.aliasField?.alias || "N/A";
    processedData.externalAuditors = data.externalAuditors || "N/A";

    // Extract proposedNames into separate keys
    const proposedNameData: Record<string, string> = {};
    for (let index = 0; index < 3; index++) {
      proposedNameData[`proposedName${index + 1}`] =
        data.proposedNames?.[index] || "N/A";
    }
    // data.proposedNames?.forEach((name, index) => {
    //   proposedNameData[`proposedName${index + 1}`] = name;
    // });

    // Map Industry Codes
    processedData.primaryIndustryCodeOption =
      data.industryCodeValues?.primaryIndustryCode?.primaryIndustryCodeOption ||
      "";
    processedData.primaryBusinessDescription =
      data.industryCodeValues?.primaryIndustryCode
        ?.primaryBusinessDescription || "";
    processedData.secondaryIndustryCodeOption =
      data.industryCodeValues?.secondaryIndustryCode
        ?.secondaryIndustryCodeOption || "";
    processedData.secondaryBusinessDescription =
      data.industryCodeValues?.secondaryIndustryCode
        ?.secondaryBusinessDescription || "";

    // Process corporation type, address, and services
    prepareCorporationTypeFlags(processedData);
    resolveAddressFlags(processedData);
    resolveServices(processedData);

    // Process arrays
    processedData.otherCountriesOperation =
      data.otherCountriesOperation && data.otherCountriesOperation.length > 0
        ? data.otherCountriesOperation.join(", ")
        : "N/A";
    processedData.clientPrincipalCountries =
      data.clientPrincipalCountries && data.clientPrincipalCountries.length > 0
        ? data.clientPrincipalCountries.join(", ")
        : "N/A";
    processedData.stockCodeValues = Array.isArray(data.stockCodeValues)
      ? data.stockCodeValues
      : [
        {
          stockCode: data.stockCode || "N/A",
          nameOfStockExchange: data.nameOfStockExchange || "N/A",
          stockCountry: data.stockCountry || "N/A",
        },
      ];
    processedData.licenseDetails = Array.isArray(data.licenseDetails)
      ? data.licenseDetails
      : [
        {
          licenseNo: data.licenseNo || "N/A",
          regulatorName: data.regulatorName || "N/A",
          regulatorCountry: data.regulatorCountry || "N/A",
        },
      ];

    // Process dates
    processedData.registrationDate = formatDate(data.registrationDate) || "";
    if (data.financialYearEnd) {
      const date = safeDateParse(data.financialYearEnd);
      if (date) {
        processedData.financialYearEnd = formatDate(date);
      } else {
        console.warn(
          "Invalid date for financialYearEnd:",
          data.financialYearEnd
        );
        processedData.financialYearEnd = "";
      }
    }

    // Helper function to convert number to ordinal
    const numberToOrdinal = (num: number): string => {
      const ordinals = [
        "First",
        "Second",
        "Third",
        "Fourth",
        "Fifth",
        "Sixth",
        "Seventh",
        "Eighth",
        "Ninth",
        "Tenth",
        "Eleventh",
        "Twelfth",
        "Thirteenth",
        "Fourteenth",
        "Fifteenth",
        "Sixteenth",
        "Seventeenth",
        "Eighteenth",
        "Nineteenth",
        "Twentieth",
      ];
      return ordinals[num] || `${num + 1}th`;
    };
    function isNotNull<T>(value: T | null): value is T {
      return value !== null;
    }
    const officerDetails = data.officerDetails
      ?.map((person) => person?.isInActive ? null : person)
      ?.filter(isNotNull) || [];
    // ===== PROCESS ALL INDIVIDUAL SHAREHOLDERS =====
    const allIndividuals: ProcessedIndividual[] = officerDetails
      .filter((person) => {
        const rel = (person.relationship || "").trim().toLowerCase();
        return (
          rel !== "uhp" &&
          rel !== "corporate shareholder" &&
          person.shareholderType !== "corporate" &&
          !normalizeValue(person?.isInActiveParty?.isInActiveConnectedParty)
        );
      })
      .map((person: any, index) => {
        // Process addresses
        const residentialAddress = person?.residentialAddress || {};
        const formattedResidential = [
          residentialAddress.addressLine1,
          residentialAddress.addressLine2,
          residentialAddress.district,
          residentialAddress.city,
          residentialAddress.zipCode,
          residentialAddress.country,
        ]
          .filter(Boolean)
          .join(", ");

        const contactAddress = person?.contactAddressDetails || {};
        const formattedContact = [
          contactAddress.addressLine1,
          contactAddress.addressLine2,
          contactAddress.district,
          contactAddress.city,
          contactAddress.zipCode,
          contactAddress.country,
        ]
          .filter(Boolean)
          .join(", ");

        // Process identification documents
        const nric = person?.uniqueId?.nric?.nricNumber || "";
        const passport = person?.uniqueId?.passport || {};
        const fin = person?.uniqueId?.fin || {};

        // Determine UBO status
        const isUBO =
          person.relationship === "Beneficial Owner" ||
          (person?.relationship === "Director" && person?.isDirectorAndBo);
        const ubo25Share = isUBO && Number(person.sharePercentage || 0) >= 25;

        // Resolve boTypes based on relationship
        const effectiveBoType =
          person.relationship === "Beneficial Owner"
            ? person?.boTypes
            : (person?.relationship === "Director" && person?.isDirectorAndBo)
              ? person?.boTypesForDirector?.boTypes
              : undefined;

        const uboMore = effectiveBoType == "ultimatelyOwnAllAssets"
        const uboMore1 = effectiveBoType == "ultimateControl"
        const uboMore2 = effectiveBoType == "executiveAuthority"
        // Process role flags
        const role = (person.relationship || "").trim();
        const standardRoles = [
          "Director",
          "General Partner (LP)",
          "Limited Partner (LP)",
          "Partner (LLP)",
          "Manager (LP / LLP)",
          "Authorised Representative",
          "Shareholder",
        ];
        const isOtherRole = !standardRoles.includes(role);

        // Determine the Shareholder
        const isShareholder = role === "Shareholder" || person.isShareholderRole == true

        const roleFlags = {
          isDirector: (role === "Director" || (role == "Beneficial Owner" && person?.isBoAndDirector)) ? "☑" : "☐",
          isGeneralPartner: role === "General Partner (LP)" ? "☑" : "☐",
          isLimitedPartner: role === "Limited Partner (LP)" ? "☑" : "☐",
          isPartnerLLP: role === "Partner (LLP)" ? "☑" : "☐",
          isManager: role === "Manager (LP / LLP)" ? "☑" : "☐",
          isAuthorisedRep: role === "Authorised Representative" ? "☑" : "☐",
          isShareholder: isShareholder ? "☑" : "☐",
          isOtherRole: isOtherRole ? "☑" : "☐",
          otherRoleValue: isOtherRole ? role : "",
        };

        return {
          individualNumber: numberToOrdinal(index),
          fullName: person.fullName || "",
          alias: person.alias || person?.aliasField?.alias || "N/A",
          shareholdingCurrency: person.shareholdingCurrency || "",
          shareholdingClass: person.shareholdingClass || "",
          noOfShares: person.noOfShares || "",
          issuedShareCapital: person.issuedShareCapital || "",
          paidUpShareCapital: person.paidUpShareCapital || "",
          sharePercentage: person.sharePercentage || "",
          gender: person.gender || "",
          shareholdingDetails: person.isShareholderRole ? person.shareholdingDetails || "" : "",
          dateOfBirth: formatDate(person.dateOfBirth),
          placeOfBirth: person.placeOfBirth || "",
          nationality: person.nationality || "",
          residentialAddress: formattedResidential,
          contactAddressDetails: formattedContact,
          contactNumber: person.contactNumber || "N/A",
          email: person.email || "N/A",
          nricNumber: nric,
          finNumber: fin?.finNumber || "",
          finIssueDate: formatDate(fin?.finIssueDate),
          finExpiryDate: formatDate(fin?.finExpiryDate),
          finEmployer: fin?.finEmployeer || "N/A",
          passportNumber: passport?.passportNumber || fin?.passportNumber || "",
          passportIssueDate:
            formatDate(passport?.passportIssueDate) ||
            formatDate(fin?.passportIssueDate),
          passportExpiryDate:
            formatDate(passport?.passportExpiryDate) ||
            formatDate(fin?.passportExpiryDate),
          passportCountry:
            passport?.passportCountry || fin?.passportCountry || "",
          uboYes: isUBO ? "☑" : "☐",
          uboMore: uboMore ? "☑" : "☐",
          uboControl: uboMore1 ? "☑" : "☐",
          uboHandle: uboMore2 ? "☑" : "☐",
          uboNo: isUBO ? "☐" : "☑",
          uboNA: "☐",
          ubo25PercentOrMore: ubo25Share ? "☑" : "☐",
          uboSignificantController: "☐",
          uboExecutiveAuthority: "☐",
          ...roleFlags,
        };
      });

    // ===== PROCESS ALL CORPORATE SHAREHOLDERS =====
    const corporateRoles = [
      "Corporate Shareholder",
      "General Partner (LP)",
      "Limited Partner (LP)",
      "Partner (LLP)",
    ];

    const allCorporates: ProcessedCorporate[] = officerDetails
      .filter((person) => {
        return (
          person.shareholderType === "corporate" &&
          corporateRoles.includes((person.relationship || "").trim())
        );
      })
      .map((person: any, index) => {
        const stock = Array.isArray(person.corporateStockCodeValues)
          ? person.corporateStockCodeValues[0] || {}
          : {};

        const license = Array.isArray(person.corporateLicenseDetails)
          ? person.corporateLicenseDetails[0] || {}
          : {};

        return {
          corporateNumber: numberToOrdinal(index),
          corpName: person.companyName || person.fullName || "",
          corpIsShareholder:
            person.relationship === "Corporate Shareholder" ? "☑" : "☐",
          corpIsGeneralPartner:
            person.relationship === "General Partner (LP)" ? "☑" : "☐",
          corpIsLimitedPartner:
            person.relationship === "Limited Partner (LP)" ? "☑" : "☐",
          corpIsPartnerLLP: person.relationship === "Partner (LLP)" ? "☑" : "☐",
          corpShareholdingCurrency: person.shareholdingCurrency || "",
          corpShareholdingClass: person.shareholdingClass || "",
          shareholdingDetails: person.shareholdingDetails || "",
          corpNoOfShares: person.noOfShares || "",
          corpIssuedShareCapital: person.issuedShareCapital || "",
          corpPaidUpShareCapital: person.paidUpShareCapital || "",
          corpSharePercentage: person.sharePercentage || "",
          corpUEN: person.uniqueIdentificationNumber || "",
          corpStockCode: stock.stockCode || "N/A",
          corpStockName: stock.nameOfStockExchange || "N/A",
          corpStockCountry: stock.stockCountry || "N/A",
          corpLicenseNo: license.licenseNo || "N/A",
          corpLicenseName: license.regulatorName || "N/A",
          corpLicenseCountry: license.regulatorCountry || "N/A",
          corpRegisteredAddress: person.officeAddress?.formattedAddress || "",
          corpIncorporationDate: formatDate(person.incorporation),
          corpIncorporationPlace: person.placeOfIncorporation || "",
        };
      });

    // ===== PROCESS ALL UHP ENTITIES =====
    const allUHPs: ProcessedUHP[] = officerDetails
      .filter(
        (person) => (person.relationship || "").trim().toLowerCase() === "uhp"
      )
      .map((person: any, index) => {
        const stock = Array.isArray(person.corporateStockCodeValues)
          ? person.corporateStockCodeValues[0] || {}
          : {};

        const license = Array.isArray(person.corporateLicenseDetails)
          ? person.corporateLicenseDetails[0] || {}
          : {};

        return {
          uhpNumber: numberToOrdinal(index),
          uhpName: person.companyName || person.fullName || "",
          shareholdingDetails: person.shareholdingDetails || "",
          uhpStockCode: stock.stockCode || "N/A",
          uhpStockName: stock.nameOfStockExchange || "N/A",
          uhpStockCountry: stock.stockCountry || "N/A",
          uhpLicenseNo: license.licenseNo || "N/A",
          uhpLicenseName: license.regulatorName || "N/A",
          uhpLicenseCountry: license.regulatorCountry || "N/A",
          uhpStatutoryBoard: person?.governmentEntityDetails?.governmentEntity || "",
        };
      });

    // ===== PROCESS SIGNATURE DATA =====
    let signatureData: Partial<any> = {};
    if (Array.isArray(data.signatureKeys) && data.signatureKeys.length > 0) {
      const firstSignature =
        data.signatureKeys?.find((sig: any) => (sig.type == "onboarding" && sig.userRole === 'clientAdmin')) || {};
      signatureData = {
        customerName: firstSignature.name || "",
        customerSignature: firstSignature.name || "",
        customerDateTime: firstSignature.localDateTime,
      };
    }
    const capacityData = data.capacity?.join("\n") || "";

    const reasonsData = data.reasonForSgIncorporation?.join("\n") || "";

    const otherAscentiumOffices = Array.isArray(data.otherAscentiumOffices)
      ? data.otherAscentiumOffices?.join("\n")
      : "N/A";
    // ===== PROCESS ADDITIONAL DATA =====
    const uniqueIdValue =
      data?.residencyIdentification?.nric?.nricNumber ||
      data?.residencyIdentification?.fin?.finNumber ||
      data?.residencyIdentification?.passport?.passportNumber ||
      "";

    const specifyFundsSource = data.specifyFundsSource?.join("\n") || "N/A";
    const sourceOfFundingExplaination = data.sourceOfFundingExplaination || "N/A";
    const purposeAndNatureOfBusiness = Array.isArray(
      data.purposeAndNatureOfBusiness
    )
      ? data.purposeAndNatureOfBusiness?.filter(item => item != "all_the_above").join("\n") || ""
      : "";

    const onboardMeetDetails = data?.onboardingMeetDetails || {};

    const processMeetData = {
      isFacetoFace: onboardMeetDetails?.faceToFace?.enabled ? "☑" : "☐",
      isFacetoFaceDirector: onboardMeetDetails?.faceToFace?.director
        ? "☑"
        : "☐",
      isFacetoFaceBo: onboardMeetDetails?.faceToFace?.bo ? "☑" : "☐",
      isFacetoFaceisAuthorizedPartner: onboardMeetDetails?.faceToFace
        ?.authorised
        ? "☑"
        : "☐",
      isNonFacetoFace: onboardMeetDetails?.nonFaceToFace?.enabled ? "☑" : "☐",
      isNonFacetoFaceDirector: onboardMeetDetails?.nonFaceToFace?.director
        ? "☑"
        : "☐",
      isNonFacetoFaceBo: onboardMeetDetails?.nonFaceToFace?.bo ? "☑" : "☐",
      isNonFacetoFaceAuthorizedPartner: onboardMeetDetails?.nonFaceToFace
        ?.authorised
        ? "☑"
        : "☐",
      isNonApplicable: onboardMeetDetails?.governmentProject?.enabled ? "☑" : "☐",
      isNonApplicableComments: onboardMeetDetails?.governmentProject?.comments ? onboardMeetDetails?.governmentProject?.comments : "",

    };
    // ===== COMBINE ALL DATA =====
    const finalData: any = {
      ...processedData,
      ...proposedNameData,
      ...signatureData,
      ...processMeetData,
      allIndividuals,
      allCorporates,
      allUHPs,
      uniqueIdValue,
      specifyFundsSource,
      sourceOfFundingExplaination,
      purposeAndNatureOfBusiness,
      capacity: capacityData,
      otherAscentiumOffices: otherAscentiumOffices,
      reasonForSgIncorporation: reasonsData,
      ...(data?.otherReasonForExistingSgIncorporationDetails && {
        otherReasonForExistingSgIncorporationDetails:
          `Other Reasons: ${data.otherReasonForExistingSgIncorporationDetails}`,
      }),
    };

    // Render the document
    doc.render(finalData);

    const buffer = doc.toBuffer();

    return { success: true, buffer };
  } catch (error) {
    console.error("❌ Document generation failed:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error occurred",
    };
  }
}

export default generateDocument;