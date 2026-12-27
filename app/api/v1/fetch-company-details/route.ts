/* eslint-disable @typescript-eslint/no-explicit-any */
import { getRedisHelper } from "@/main/services/redis";
import { processCurrencyForAPI } from "@/main/utils/currencyMapper";
import { generateGUID } from "@incorp-inc/commons-package";
import { NextRequest, NextResponse } from "next/server";

/**
 * Currency mapping utilities to normalize currency names from API responses
 */

/**
 * GET handler for retrieving form data by instance ID
 * @param {NextRequest} req - Request object
 * @param {string} req.url - Instance ID
 * @returns {Promise<NextResponse>} Response object
 */

/**
 * Create a global ID mapping to ensure same person gets same ID across director and shareholder roles
 */
const personIdMap = new Map<string, string>();

/**
 * Get or create a consistent ID for a person based on their identifier
 * @param {string} personIdentifier - The person's ID (officerId/shareholderId)
 * @returns {string} Consistent GUID for the person
 */
function getOrCreatePersonId(personIdentifier: string): string {
  if (personIdMap.has(personIdentifier)) {
    return personIdMap.get(personIdentifier)!;
  }

  const newId = generateGUID(32);
  personIdMap.set(personIdentifier, newId);
  return newId;
}

/**
 * Utility function to check if a value is null, undefined, or empty
 * Updated to handle Date objects properly
 */
function isNullOrEmpty(value: any): boolean {
  return (
    value === null ||
    value === undefined ||
    value === "" ||
    (Array.isArray(value) && value.length === 0) ||
    (typeof value === "object" &&
      value !== null &&
      !(value instanceof Date) && // Don't treat Date objects as empty
      Object.keys(value).length === 0)
  );
}

/**
 * Utility function to conditionally add properties to an object
 */
function addIfExists<T>(obj: T, key: keyof T, value: any): void {
  if (!isNullOrEmpty(value)) {
    obj[key] = value;
  }
}

/**
 * Utility function to filter out null/undefined/empty properties from an object
 * Updated to handle Date objects properly
 */
function filterNullProperties(obj: any): any {
  if (obj === null || obj === undefined) {
    return obj;
  }

  // Handle Date objects specifically
  if (obj instanceof Date) {
    return obj;
  }

  if (typeof obj !== "object") {
    return obj;
  }

  if (Array.isArray(obj)) {
    return obj
      .filter((item) => !isNullOrEmpty(item))
      .map((item) => filterNullProperties(item));
  }

  const filtered: any = {};
  for (const [key, value] of Object.entries(obj)) {
    if (!isNullOrEmpty(value)) {
      if (value instanceof Date) {
        // Handle Date objects directly
        filtered[key] = value;
      } else if (typeof value === "object" && value !== null) {
        const filteredValue = filterNullProperties(value);
        if (!isNullOrEmpty(filteredValue)) {
          filtered[key] = filteredValue;
        }
      } else {
        filtered[key] = value;
      }
    }
  }
  return filtered;
}

/**
 * Utility function to check if an address matches the special service provider address
 */
function isServiceProviderAddress(address: any): boolean {
  if (!address) return false;

  return (
    address.unitNo === "01" &&
    address.levelNo === "20" &&
    address.blkhseNo === "36" &&
    address.streetName === "ROBINSON ROAD" &&
    address.postalCode === "068877" &&
    address.buildingName === "CITY HOUSE"
  );
}

function formatAddress(address: any) {
  if (!address) return ""; // Return empty string instead of undefined
  const formattedAddress: any = {};
  addIfExists(
    formattedAddress,
    "addressLine1",
    `${address?.blkhseNo ? address?.blkhseNo : ""}`
  );
  addIfExists(
    formattedAddress,
    "addressLine2",
    `${address?.streetName ? address?.streetName : ""}`
  );
  addIfExists(
    formattedAddress,
    "city",
    `${address?.levelNo ? `#${address?.levelNo}` : ""}${address?.unitNo ? `-${address?.unitNo}` : ""
    }`
  );
  addIfExists(
    formattedAddress,
    "state",
    `${address?.buildingName ? address?.buildingName : ""}`
  );
  addIfExists(
    formattedAddress,
    "zipCode",
    `${address?.postalCode ? address?.postalCode : ""}`
  );

  // Only add country if other fields exist
  if (Object.keys(formattedAddress).length > 0) {
    formattedAddress.country = "Singapore";
    formattedAddress.countryCode = "SG";
  }

  return Object.keys(formattedAddress).length > 0 ? formattedAddress : ""; // Return empty string instead of undefined
}

function constructSSICCode(ssicValues: any) {
  if (!ssicValues?.code || !ssicValues?.description) return undefined;
  return `${ssicValues.code} - ${ssicValues.description}`;
}

/**
 * Enhanced constructUniqueId function to handle additional fields
 * @param {string} personIdType - The type of ID (NRIC, FIN, Passport, etc.)
 * @param {string} personId - The ID number
 * @param {object} additionalData - Optional additional data like issue dates, expiry dates, etc.
 * @returns {object} Structured uniqueId object
 */
function constructUniqueId(
  personIdType: string,
  personId: string,
  additionalData?: any
) {
  if (!personIdType || !personId) return undefined;

  const idType = personIdType?.toLowerCase();

  if (idType?.includes("fin")) {
    const finData: any = { finNumber: personId };
    addIfExists(finData, "finIssueDate", additionalData?.finIssueDate);
    addIfExists(finData, "finExpiryDate", additionalData?.finExpiryDate);
    return {
      singaporeResident: "no",
      employmentStatus: "yes",
      citizenshipCheck: "no",
      fin: finData,
    };
  } else if (idType?.includes("passport")) {
    const passportData: any = { passportNumber: personId };
    addIfExists(
      passportData,
      "passportIssueDate",
      additionalData?.passportIssueDate
    );
    addIfExists(
      passportData,
      "passportExpiryDate",
      additionalData?.passportExpiryDate
    );
    addIfExists(
      passportData,
      "passportCountry",
      additionalData?.passportCountry
    );
    return {
      singaporeResident: "no",
      employmentStatus: "no",
      citizenshipCheck: "no",
      passport: passportData,
    };
  } else if (idType?.includes("nric")) {
    const nricData: any = { nricNumber: personId };
    addIfExists(nricData, "nricIssueDate", additionalData?.nricIssueDate);
    return {
      singaporeResident: "yes",
      citizenshipCheck: "yes",
      nric: nricData,
    };
  } else {
    const otherData: any = {
      idNumber: personId,
      idType: personIdType,
    };
    addIfExists(otherData, "issueDate", additionalData?.issueDate);
    addIfExists(otherData, "expiryDate", additionalData?.expiryDate);
    return { Others: otherData };
  }
}

/**
 * Enhanced helper function to get all keys that have non-empty values, including nested object keys
 * @param {object} obj - The object to check
 * @param {string} prefix - Prefix for nested keys (used internally for recursion)
 * @param {string[]} excludeKeys - Array of keys to exclude from the result
 * @returns {string[]} Array of keys with non-empty values
 */
function getAcraFetchedFields(
  obj: any,
  prefix: string = "",
  excludeKeys?: string[]
): string[] {
  const fieldsWithValues: string[] = [];

  for (const [key, value] of Object.entries(obj)) {
    const currentKey = prefix ? `${prefix}.${key}` : key;

    // Skip if this key is in the exclude list
    if (excludeKeys && excludeKeys.includes(currentKey)) {
      continue;
    }

    // Skip financialYearEnd — it should never appear in acraFetchedFields
    if (key === "financialYearEnd") {
      continue;
    }

    if (!isNullOrEmpty(value)) {
      if (
        typeof value === "object" &&
        !Array.isArray(value) &&
        !(value instanceof Date)
      ) {
        // Check if the object has any non-empty properties
        const hasNonEmptyValues = Object.values(value as any).some(
          (v) => !isNullOrEmpty(v)
        );

        if (hasNonEmptyValues) {
          // Add the parent key
          fieldsWithValues.push(currentKey);
          // Recursively get nested keys, passing along the excludeKeys
          const nestedFields = getAcraFetchedFields(
            value,
            currentKey,
            excludeKeys
          );
          fieldsWithValues.push(...nestedFields);
        }
      } else {
        // Non-object value with content (including Date objects)
        fieldsWithValues.push(currentKey);
      }
    }
  }

  return fieldsWithValues;
}

/**
 * Fetches personal details for a given person ID with caching and proper auth token
 * @param {string} personId - The person ID
 * @param {string} role - The role (DIRECTOR, SECRETARY, SHAREHOLDER)
 * @param {string} uenId - The UEN ID
 * @param {string} authToken - The authentication token
 * @returns {Promise<any>} Personal details or null
 */
async function fetchPersonalDetails(
  personId: string,
  role: string,
  uenId: string,
  authToken: string
) {
  try {
    let userDetails;

    // Check if personId matches UEN format (9 digits followed by capital letter)
    const uenPattern = /^[0-9]{9}[A-Z]$/;

    if (uenPattern.test(personId)) {
      // Hit the entity basic information API for UEN format
      userDetails = await fetch(
        `${process.env.BIZFILE_API_BASE_URL}/api/acra/entityQuery/entityBasicInformation?uen=${personId}`,
        {
          headers: {
            token: authToken,
            "Content-Type": "application/json",
          },
        }
      );
    } else {
      // Hit the original people details API for other formats
      userDetails = await fetch(
        `${process.env.BIZFILE_API_BASE_URL}/api/acra/entityQuery/entityPeopleDetails?personId=${personId}&role=${role}&uen=${uenId}`,
        {
          headers: {
            token: authToken,
            "Content-Type": "application/json",
          },
        }
      );
    }

    if (!userDetails.ok) {
      throw new Error(
        `Failed to fetch personal details for ${personId}: ${userDetails.status} ${userDetails.statusText}`
      );
    }

    const personalDetails = await userDetails.json();

    let result;
    if (uenPattern.test(personId)) {
      // For UEN format, extract from entities array
      result = personalDetails?.entities?.[0] || null;
    } else {
      // For other formats, extract from persons array as before
      result = personalDetails?.entities?.[0]?.persons?.[0] || null;
    }

    return result;
  } catch (error) {
    console.error(`Error fetching personal details for ${personId}:`, error);
    return null;
  }
}

/**
 * Processes director details with personal information
 * @param {any[]} officerAppointmentDetails - Officer appointment details
 * @param {string} uenId - UEN ID
 * @param {string} authToken - Authentication token
 * @returns {Promise<any[]>} Processed director details
 */
async function processDirectorDetails(
  officerAppointmentDetails: any[],
  uenId: string,
  authToken: string
) {
  const activeDirectorsAndSecretaries = officerAppointmentDetails;

  // First, process all directors
  const directorDetailsPromises = activeDirectorsAndSecretaries.map(
    async (item: any) => {
      const inActiveOfficer = !(item?.status === "Active" && item?.position === "Director")
      const personalDetails = await fetchPersonalDetails(
        item.officerId,
        "OFFICER",
        uenId,
        authToken
      );
      const directorObject: any = {};

      addIfExists(directorObject, "fullName", item?.officerName);
      addIfExists(directorObject, "relationship", item?.position);

      directorObject.id = getOrCreatePersonId(item.officerId);

      if (item?.appointedDate) {
        directorObject.appointedDate = new Date(item.appointedDate);
      }

      directorObject.isNewShareholder = false;
      directorObject.acraFetched = true;

      if (personalDetails) {
        addIfExists(
          directorObject,
          "nationality",
          personalDetails.personNationality
        );

        const uniqueId = constructUniqueId(
          personalDetails.personIdType,
          personalDetails.personId
        );
        if (uniqueId) {
          directorObject.uniqueId = uniqueId;
        }

        if (personalDetails.personAddress) {
          let residentialAddress: any = {};
          if (personalDetails.personAddress.address1) {
            addIfExists(
              residentialAddress,
              "addressLine1",
              `${personalDetails.personAddress.address1
                ? personalDetails.personAddress.address1
                : ""
              }`
            );
            addIfExists(
              residentialAddress,
              "addressLine2",
              `${personalDetails.personAddress.address2
                ? personalDetails.personAddress.address2
                : ""
              }`
            );
          } else {
            residentialAddress = formatAddress(personalDetails.personAddress);
          }

          if (Object.keys(residentialAddress).length > 0) {
            directorObject.residentialAddress = residentialAddress;
          }
        }
      }

      const filteredDirectorObject = filterNullProperties(directorObject);
      const acraFetchedFields = getAcraFetchedFields(filteredDirectorObject, "", ["uniqueId", "residentialAddress"]);

      return {
        ...filteredDirectorObject,
        appointedDate: item?.appointedDate,
        acraFetchedFields,
        isInActive: inActiveOfficer,
        shareholderType: "personal",
        isAliasPresent: "No",
        ...(inActiveOfficer && {
          inactiveReason: item?.withdrawalReason,
          inActiveStatus: item?.status,
          withdrawalDate: item?.withdrawalDate,
          email: `${filteredDirectorObject?.id}-${filteredDirectorObject?.fullName?.toLowerCase()?.replace(/[^a-z0-9]/g, '_')}@nodomain.com`
        }),
      };
    }
  );

  const allDirectors = await Promise.all(directorDetailsPromises);

  // NEW: Merge directors with same ID, prioritizing active ones
  const mergedDirectorsMap = new Map();

  allDirectors.forEach(director => {
    const existingDirector = mergedDirectorsMap.get(director.id);

    if (!existingDirector) {
      // First time seeing this ID
      mergedDirectorsMap.set(director.id, director);
    } else {
      // ID already exists - merge with priority to active records
      if (!director.isInActive && existingDirector.isInActive) {
        // Current is active, existing is inactive - replace with active
        mergedDirectorsMap.set(director.id, {
          ...existingDirector,
          ...director,
          // Keep all relationships from both records
          allRelationships: [
            existingDirector.relationship,
            director.relationship
          ].filter((rel, index, self) => self.indexOf(rel) === index), // unique
        });
      } else if (director.isInActive && !existingDirector.isInActive) {
        // Current is inactive, existing is active - keep active, add relationship
        mergedDirectorsMap.set(director.id, {
          ...existingDirector,
          allRelationships: [
            existingDirector.relationship,
            director.relationship
          ].filter((rel, index, self) => self.indexOf(rel) === index),
        });
      } else {
        // Both active or both inactive - merge and keep track of all relationships
        mergedDirectorsMap.set(director.id, {
          ...existingDirector,
          ...director,
          allRelationships: [
            existingDirector.relationship,
            director.relationship
          ].filter((rel, index, self) => self.indexOf(rel) === index),
        });
      }
    }
  });

  return Array.from(mergedDirectorsMap.values());
}

/**
 * Processes shareholder details with personal information - Updated with consistent ID generation
 * @param {any[]} shareholders - Shareholders data
 * @param {string} uenId - UEN ID
 * @param {string} authToken - Authentication token
 * @returns {Promise<any[]>} Processed shareholder details
 */
async function processShareholderDetails(
  shareholders: any[],
  uenId: string,
  authToken: string
) {
  const activeShareholdersMap: any = {};
  // First, group active shareholders by ID only (not by shareType and currency anymore)
  shareholders.forEach((item: any) => {
    // Check if shareholder ID matches UEN format (9 digits followed by capital letter)
    const uenPattern = /^[0-9]{9}[A-Z]$/;
    const isCompanyShareholder = uenPattern.test(item?.shareholderId);
    const inActiveOfficer = !(item?.status === "Active")
    // Normalize the currency using the mapping function
    const normalizedCurrency = processCurrencyForAPI(item?.currency || "SGD");
    const normalizedShareClass =
      item?.shareType || item?.shareClass || item?.shareholdingClass || "";
    const normalizedNoOfShares =
      Number(item?.shareAllotted ?? item?.noOfShares ?? item?.totalShares ?? 0) || 0;
    const normalizedIssuedShareCapital =
      item?.issuedShareCapital ?? item?.issuedCapital;
    const normalizedPaidUpShareCapital =
      item?.paidUpShareCapital ?? item?.paidUpAmount ?? item?.paidUpCapital;

    // Use shareholderId as the key (no longer combining with shareType and currency)
    const shareholderKey = item?.shareholderId;

    if (activeShareholdersMap[shareholderKey]) {
      // If shareholder exists, add to their shareholding details array
      const existingShareholding = activeShareholdersMap[
        shareholderKey
      ].shareholdingDetails.find(
        (detail: any) =>
          detail.shareholdingClass === normalizedShareClass &&
          detail.shareholdingCurrency === normalizedCurrency
      );

      if (existingShareholding) {
        // If same shareType and currency exists, add to existing shares
        existingShareholding.noOfShares =
          (Number(existingShareholding.noOfShares) || 0) + normalizedNoOfShares;
        const issuedShareCapital = normalizedIssuedShareCapital;
        const paidUpShareCapital = normalizedPaidUpShareCapital;

        if (issuedShareCapital !== undefined && issuedShareCapital !== null) {
          existingShareholding.issuedShareCapital =
            (existingShareholding.issuedShareCapital || 0) + issuedShareCapital;
          existingShareholding.issuedCapital =
            (existingShareholding.issuedCapital || 0) + issuedShareCapital;
        }

        if (paidUpShareCapital !== undefined && paidUpShareCapital !== null) {
          existingShareholding.paidUpShareCapital =
            (existingShareholding.paidUpShareCapital || 0) + paidUpShareCapital;
          existingShareholding.paidUpAmount =
            (existingShareholding.paidUpAmount || 0) + paidUpShareCapital;
        }

        // Re-generate acraFetchedFields after updating values
        const filteredExistingShareholding =
          filterNullProperties(existingShareholding);
        const updatedAcraFields = getAcraFetchedFields(
          filteredExistingShareholding, "", ["uniqueId", "residentialAddress"]
        );
        existingShareholding.acraFetchedFields = updatedAcraFields;
      } else {
        // Add new shareholding detail for different shareType or currency
        const newShareholdingDetail: any = {
          id: generateGUID(32), // Generate unique ID for each shareholding detail
          isNewShareholder: false,
          acraFetched: true, // Add acraFetched flag
          shareholdingCurrency: normalizedCurrency,
          shareholdingClass: normalizedShareClass,
          noOfShares: normalizedNoOfShares,
        };

        const issuedShareCapital = normalizedIssuedShareCapital;
        const paidUpShareCapital = normalizedPaidUpShareCapital;

        if (issuedShareCapital !== undefined && issuedShareCapital !== null) {
          newShareholdingDetail.issuedShareCapital = issuedShareCapital;
          newShareholdingDetail.issuedCapital = issuedShareCapital;
        }

        if (paidUpShareCapital !== undefined && paidUpShareCapital !== null) {
          newShareholdingDetail.paidUpShareCapital = paidUpShareCapital;
          newShareholdingDetail.paidUpAmount = paidUpShareCapital;
        }

        // Filter out null properties and add acraFetchedFields for this shareholding detail
        const filteredNewShareholdingDetail = filterNullProperties(
          newShareholdingDetail
        );
        const newShareholdingAcraFields = getAcraFetchedFields(
          filteredNewShareholdingDetail, "", ["uniqueId", "residentialAddress"]
        );
        filteredNewShareholdingDetail.acraFetchedFields =
          newShareholdingAcraFields;

        activeShareholdersMap[shareholderKey].shareholdingDetails.push(
          filteredNewShareholdingDetail
        );
      }

      // --- Priority logic: decide whether the current item's status fields should
      //     overwrite the already-stored record's status fields.
      //
      //   Rule 1: Active always beats Withdrawn.
      //   Rule 2: If both have the same active/inactive state, the record with
      //           the more recent appointmentDate wins.
      const existing = activeShareholdersMap[shareholderKey];
      const existingIsInActive = existing.isInActive;
      const currentIsInActive = inActiveOfficer;

      const existingDate = existing.appointedDate
        ? new Date(existing.appointedDate).getTime()
        : 0;
      const currentDate = item?.appointmentDate
        ? new Date(item.appointmentDate).getTime()
        : 0;

      const shouldReplaceStatus =
        // Current is Active and existing is Inactive → replace
        (!currentIsInActive && existingIsInActive) ||
        // Same status → pick the most recent appointmentDate
        (currentIsInActive === existingIsInActive && currentDate > existingDate);

      if (shouldReplaceStatus) {
        activeShareholdersMap[shareholderKey] = {
          ...existing,
          isInActive: currentIsInActive,
          appointedDate: item?.appointmentDate,
          cessationDate: item?.cessationDate,
          ...(currentIsInActive && {
            inactiveReason: item?.withdrawalReason,
            inActiveStatus: item?.status,
            withdrawalDate: item?.withdrawalDate,
          }),
        };
      }
    } else {
      // Create new shareholder with shareholding details array
      const baseShareholderData: any = {
        // Use consistent ID generation based on shareholderId
        id: getOrCreatePersonId(item?.shareholderId),
        shareholderId: item?.shareholderId,
        isNewShareholder: false,
        acraFetched: true,
        shareholdingDetails: [],
      };

      // Create the first shareholding detail
      const shareholdingDetail: any = {
        id: generateGUID(32), // Generate unique ID for each shareholding detail
        isNewShareholder: false,
        acraFetched: true, // Add acraFetched flag
        shareholdingCurrency: normalizedCurrency,
        shareholdingClass: normalizedShareClass,
        noOfShares: normalizedNoOfShares,
      };

      const issuedShareCapital = normalizedIssuedShareCapital;
      const paidUpShareCapital = normalizedPaidUpShareCapital;

      if (issuedShareCapital !== undefined && issuedShareCapital !== null) {
        shareholdingDetail.issuedShareCapital = issuedShareCapital;
        shareholdingDetail.issuedCapital = issuedShareCapital;
      }

      if (paidUpShareCapital !== undefined && paidUpShareCapital !== null) {
        shareholdingDetail.paidUpShareCapital = paidUpShareCapital;
        shareholdingDetail.paidUpAmount = paidUpShareCapital;
      }

      // Filter out null properties and add acraFetchedFields for this shareholding detail
      const filteredShareholdingDetail =
        filterNullProperties(shareholdingDetail);
      const shareholdingAcraFields = getAcraFetchedFields(
        filteredShareholdingDetail, "", ["uniqueId", "residentialAddress"]
      );
      filteredShareholdingDetail.acraFetchedFields = shareholdingAcraFields;

      baseShareholderData.shareholdingDetails.push(
        filteredShareholdingDetail
      );

      if (item?.appointmentDate) {
        baseShareholderData.appointmentDate = new Date(item.appointmentDate);
      }

      if (isCompanyShareholder) {
        // Corporate shareholder
        baseShareholderData.relationship = "Corporate Shareholder";
        baseShareholderData.placeOfIncorporation = "Singapore";
        baseShareholderData.shareholderType = "corporate";
        addIfExists(
          baseShareholderData,
          "companyName",
          item?.shareholderName
        );
      } else {
        // Individual shareholder
        baseShareholderData.relationship = "Shareholder";
        baseShareholderData.nationality = "Singaporean"; // Default, will be updated from API
        baseShareholderData.shareholderType = "personal";
        addIfExists(baseShareholderData, "fullName", item?.shareholderName);
      }

      // Set initial status fields for a brand-new entry
      activeShareholdersMap[shareholderKey] = {
        ...baseShareholderData,
        isInActive: inActiveOfficer,
        appointedDate: item?.appointmentDate,
        cessationDate: item?.cessationDate,
        ...(inActiveOfficer && {
          inactiveReason: item?.withdrawalReason,
          inActiveStatus: item?.status,
          withdrawalDate: item?.withdrawalDate,
        }),
      };
    }
  });

  // Fetch personal details for each unique shareholder
  const shareholderDetailsPromises = Object.values(activeShareholdersMap).map(
    async (shareholder: any) => {

      const personalDetails = await fetchPersonalDetails(
        shareholder.shareholderId,
        "SHAREHOLDER",
        uenId,
        authToken
      );

      const shareholderObject: any = { ...shareholder };

      // Check if shareholder should be treated as corporate
      const uenPattern = /^[0-9]{9}[A-Z]$/;
      const isUenFormat = uenPattern.test(shareholder.shareholderId);
      const isCorporateShareholder =
        isUenFormat || (!isUenFormat && !personalDetails);

      if (isCorporateShareholder) {
        // Corporate shareholder - use company details
        shareholderObject.shareholderType = "corporate";
        shareholderObject.relationship = "Corporate Shareholder";
        shareholderObject.isShareholderRole = true;

        if (personalDetails) {
          addIfExists(
            shareholderObject,
            "companyName",
            personalDetails.name ||
            shareholder.companyName ||
            shareholder.fullName
          );
          addIfExists(
            shareholderObject,
            "uniqueIdentificationNumber",
            personalDetails.uen
          );

          const officeAddress = formatAddress(
            personalDetails.entityRegisteredAddressDetails?.registeredAddress
          );
          if (officeAddress) {
            shareholderObject.officeAddress = officeAddress;
          }

          if (personalDetails?.entityRegistrationKeyDates?.registrationDate) {
            shareholderObject.incorporation = new Date(
              personalDetails.entityRegistrationKeyDates.registrationDate
            );
          }
        } else {
          // Use original name as company name if no API data
          addIfExists(
            shareholderObject,
            "companyName",
            shareholder.fullName || shareholder.companyName
          );
        }

        // Remove individual-specific fields
        delete shareholderObject.fullName;
        delete shareholderObject.nationality;
        delete shareholderObject.uniqueId;
        delete shareholderObject.residentialAddress;
      } else {
        // Individual shareholder
        shareholderObject.isShareholderRole = true;

        if (personalDetails) {
          addIfExists(
            shareholderObject,
            "nationality",
            personalDetails.personNationality || shareholder.nationality
          );

          const uniqueId = constructUniqueId(
            personalDetails.personIdType,
            personalDetails.personId
          );
          if (uniqueId) {
            shareholderObject.uniqueId = uniqueId;
          }

          if (personalDetails.personAddress) {
            const residentialAddress: any = {};
            addIfExists(
              residentialAddress,
              "addressLine1",
              personalDetails.personAddress.address1
            );
            addIfExists(
              residentialAddress,
              "addressLine2",
              personalDetails.personAddress.address2
            );

            if (Object.keys(residentialAddress).length > 0) {
              shareholderObject.residentialAddress = residentialAddress;
            }
          }
        }
      }

      // Filter out null properties and add acraFetchedFields
      const filteredShareholderObject = filterNullProperties(shareholderObject);

      // Keep legacy top-level share fields for UI compatibility while preserving array model.
      if (
        Array.isArray(filteredShareholderObject.shareholdingDetails) &&
        filteredShareholderObject.shareholdingDetails.length > 0
      ) {
        const totalShares = filteredShareholderObject.shareholdingDetails.reduce(
          (sum: number, detail: any) => sum + (Number(detail?.noOfShares) || 0),
          0
        );
        const totalPaidUpAmount =
          filteredShareholderObject.shareholdingDetails.reduce(
            (sum: number, detail: any) =>
              sum +
              (Number(detail?.paidUpAmount ?? detail?.paidUpShareCapital) || 0),
            0
          );
        const firstShareDetail = filteredShareholderObject.shareholdingDetails[0] || {};

        filteredShareholderObject.noOfShares = totalShares;
        filteredShareholderObject.paidUpAmount = totalPaidUpAmount;
        filteredShareholderObject.shareholdingCurrency =
          firstShareDetail.shareholdingCurrency || "";
        filteredShareholderObject.shareholdingClass =
          firstShareDetail.shareholdingClass || "";
      }

      const acraFetchedFields = getAcraFetchedFields(filteredShareholderObject, "", ["uniqueId", "residentialAddress"]);

      return {
        ...filteredShareholderObject,
        acraFetchedFields,
        isInActive: shareholder?.isInActive,
        ...(filteredShareholderObject.shareholderType == 'personal' && {
          isAliasPresent: "No",
        }),
        appointedDate: shareholder?.appointedDate,
        withdrawalDate: shareholder?.withdrawalDate,
        ...(shareholder?.isInActive && {
          inactiveReason: shareholder?.inactiveReason,
          inActiveStatus: shareholder?.inActiveStatus,
          withdrawalDate: shareholder?.withdrawalDate,
          cessationDate: shareholder?.cessationDate,
          email: `${filteredShareholderObject?.id}-${filteredShareholderObject?.fullName?.toLowerCase()?.replace(/[^a-z0-9]/g, '_')}@nodomain.com`
        }),
      };
    }
  );

  return Promise.all(shareholderDetailsPromises);
}

/**
 * Enhances individual shareholders with director data if they are also directors
 */
function enhanceofficerDetails(directorDetails: any[], officerDetails: any[]) {
  // Create a map of directors by their original identifier for quick lookup
  const directorMap = new Map();
  directorDetails.forEach((director) => {
    // We need to find the original identifier used to create this director
    // Since we're using consistent IDs, we can match by the generated ID
    directorMap.set(director.id, director);
  });

  // Process shareholders and merge with director data if they are also directors
  const enhancedShareholders = officerDetails.map((shareholder) => {
    const matchingDirector = directorMap.get(shareholder.id);

    if (matchingDirector) {
      // Shareholder is also a director - merge the data
      const mergedObject: any = { ...shareholder };

      // Add director-specific fields
      addIfExists(
        mergedObject,
        "fullName",
        matchingDirector.fullName || shareholder.fullName
      );
      addIfExists(
        mergedObject,
        "appointedDate",
        matchingDirector.appointedDate
      );
      addIfExists(
        mergedObject,
        "nationality",
        matchingDirector.nationality || shareholder.nationality
      );

      if (matchingDirector.uniqueId || shareholder.uniqueId) {
        mergedObject.uniqueId =
          matchingDirector.uniqueId || shareholder.uniqueId;
      }

      if (
        matchingDirector.residentialAddress ||
        shareholder.residentialAddress
      ) {
        mergedObject.residentialAddress =
          matchingDirector.residentialAddress || shareholder.residentialAddress;
      }

      // Keep shareholder-specific fields
      mergedObject.relationship = "Shareholder";
      mergedObject.acraFetched = true;
      mergedObject.isShareholderRole = true;

      // Filter out null properties and create comprehensive acraFetchedFields
      const filteredMergedObject = filterNullProperties(mergedObject);
      const comprehensiveAcraFields =
        getAcraFetchedFields(filteredMergedObject, "", ["uniqueId", "residentialAddress"]);

      return {
        ...filteredMergedObject,
        acraFetchedFields: comprehensiveAcraFields,
      };
    } else {
      // Standalone shareholder - return as is
      return shareholder;
    }
  });

  return enhancedShareholders;
}

async function handleUenDataInRedis(
  redis: any,
  instanceId: string,
  uenId: string
): Promise<number> {
  const expiryInMonths = 1;
  let attempts = 1;

  try {
    const redisFetchedUenData = await redis.get(`${instanceId}-acraKeys`);

    if (redisFetchedUenData) {
      const parsedData = redisFetchedUenData;

      if (parsedData?.uen?.includes?.(uenId)) {
        attempts = parsedData.attempts || 1;
      } else {
        // If UEN is not in the cached data, add it
        parsedData.uen.push(uenId);
        parsedData.attempts += 1;
        await redis.set(
          `${instanceId}-acraKeys`,
          JSON.stringify(parsedData),
          expiryInMonths * 30 * 24 * 60 * 60
        );
        attempts = parsedData.attempts;
      }
    } else {
      // Create new UEN data entry
      const uenData = {
        uen: [uenId],
        instanceId: instanceId,
        attempts: 1,
      };
      attempts = 1;
      await redis.set(
        `${instanceId}-acraKeys`,
        JSON.stringify(uenData),
        expiryInMonths * 30 * 24 * 60 * 60
      );
    }
  } catch (err) {
    console.error("Error updating UEN data in Redis:", err);
  }

  return attempts;
}

export async function GET(req: NextRequest) {
  // Clear the personIdMap at the start of each request to ensure fresh IDs for each company
  personIdMap.clear();

  const { searchParams } = new URL(req.url);
  const uenId = searchParams.get("uen");
  const instanceId = searchParams.get("instanceId");

  if (!uenId) {
    return NextResponse.json(
      {
        error: "UEN Number is required",
        updatedFormData: { acraFetchedValues: [], uen: uenId },
      },
      { status: 400 }
    );
  }

  try {
    const expiryInWeeks = 2;
    const redis = getRedisHelper();
    await redis.delete(`company:${uenId}`);
    const attempts = await handleUenDataInRedis(redis, instanceId!, uenId);
    try {
      const cachedData = await redis.get(`company:${uenId}`, true);
      if (cachedData) {
        console.log("Data found in cache", uenId);
        return NextResponse.json(
          {
            result: cachedData,
            attempts: attempts,
            acraFetchedData: {
              uen: uenId,
              timestamp: new Date(),
              fetchedFrom: "redis",
            },
          },
          { status: 200 }
        );
      }
    } catch {
      console.log("No cached data found");
    }

    const tokenResponse = await fetch(
      `${process.env.BIZFILE_API_BASE_URL}/authorizeServer/oauth/token?grant_type=client_credentials`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${Buffer.from(
            `${process.env.BIZFILE_USERNAME}:${process.env.BIZFILE_PASSWORD}`
          ).toString("base64")}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
      }
    );
    const { access_token: authToken } = await tokenResponse.json();

    const fetchWithAuth = async (endpoint: string, description: string) => {
      const url = `${process.env.BIZFILE_API_BASE_URL}/api/acra${endpoint}`;
      try {
        const response = await fetch(url, {
          headers: { token: authToken },
        });
        const result = await response.json();
        return result;
      } catch (error) {
        console.error(`Error fetching ${description}:`, error);
      }
    };

    const results = await Promise.allSettled([
      fetchWithAuth(
        `/entityQuery/entityBasicInformation?uen=${uenId}`,
        "Entity details"
      ),
      fetchWithAuth(
        `/entityQuery/coShareholdersDetails?uen=${uenId}`,
        "Officer details"
      ),
      fetchWithAuth(
        `/entityQuery/coFyeLlpAnnualDeclaration?uen=${uenId}`,
        "Financial year end details"
      ),
      fetchWithAuth(
        `/entityQuery/coCapitalDetails?uen=${uenId}`,
        "Paid-up capital details"
      ),
    ]);

    const [entityResult, officerResult, fyeResult, capitalResult] = results;
    const responseData = {
      entityDetails:
        entityResult.status === "fulfilled"
          ? {
            ...entityResult.value?.entities?.[0],
          }
          : null,
      officerDetails:
        officerResult.status === "fulfilled"
          ? officerResult.value?.entities?.[0]
          : null,
      financialYearEndDetails:
        fyeResult.status === "fulfilled"
          ? fyeResult.value?.entities?.[0]
          : null,
      capitalDetails:
        capitalResult.status === "fulfilled"
          ? capitalResult.value?.entities?.[0]
          : null,
    };

    // Process directors and secretaries with personal details
    const directorDetails = responseData?.entityDetails?.entityOfficersRecord
      ?.officerAppointmentDetails
      ? await processDirectorDetails(
        responseData.entityDetails.entityOfficersRecord
          .officerAppointmentDetails,
        uenId,
        authToken
      )
      : [];

    const auditor = directorDetails
      .filter(item => item.relationship === "Auditor" && item.inActiveStatus === "Active").map((dir: any) => (
        {
          fullName: dir.fullName
        }
      ))

    // Process shareholders with personal details
    const shareholdersData = responseData?.officerDetails?.shareholders;
    const shareholderRecords = Array.isArray(shareholdersData)
      ? shareholdersData
      : [
        ...(Array.isArray(shareholdersData?.individual)
          ? shareholdersData.individual
          : []),
        ...(Array.isArray(shareholdersData?.corporate)
          ? shareholdersData.corporate
          : []),
      ];

    const officerDetails = shareholderRecords.length
      ? await processShareholderDetails(
        shareholderRecords,
        uenId,
        authToken
      )
      : [];

    // Enhance individual shareholders with director data if they are also directors
    const enhancedofficerDetails = enhanceofficerDetails(
      directorDetails,
      officerDetails
    );

    // Build updatedFormData with null checks
    const updatedFormData: any = { uen: uenId };

    // Add entity details with null checks
    if (responseData?.entityDetails) {
      const entityDetails = responseData.entityDetails;

      addIfExists(updatedFormData, "entityName", entityDetails.name);
      addIfExists(
        updatedFormData,
        "corporationType",
        entityDetails?.entityConstnDetailsAndType?.companyType
      );
      // Handle address - check if it's the special service provider address
      const registeredAddressData =
        entityDetails.entityRegisteredAddressDetails?.registeredAddress;

      if (isServiceProviderAddress(registeredAddressData)) {
        // Special case: service provider address
        const serviceProviderAddress = formatAddress(registeredAddressData);
        if (serviceProviderAddress) {
          updatedFormData.serviceProviderRegisteredAddress =
            serviceProviderAddress;
          updatedFormData.serviceProvidersAddress = "serciceProvider";
        }
      } else {
        // Regular case: registered office address
        const registeredAddress = formatAddress(registeredAddressData);
        if (registeredAddress) {
          updatedFormData.registeredOfficeAddress = registeredAddress;
        }
      }

      if (entityDetails?.entityRegistrationKeyDates?.registrationDate) {
        updatedFormData.registrationDate = new Date(
          entityDetails.entityRegistrationKeyDates.registrationDate
        );
      }

      // Former names - Fixed date handling
      if (entityDetails?.entityNameAndFormerDetails?.formerNames?.length > 0) {
        const formerNames = entityDetails.entityNameAndFormerDetails.formerNames
          .map(
            (list: { formerName: string; formerNameEffectiveDate: string }) => {
              const formerNameObj: any = { acraFetched: true, hideEdit: true };
              addIfExists(formerNameObj, "formerName", list?.formerName);

              if (list?.formerNameEffectiveDate) {
                const dateObj = new Date(list.formerNameEffectiveDate);

                if (!isNaN(dateObj.getTime())) {
                  formerNameObj.effectiveDate = dateObj;
                }
              }

              const filtered = filterNullProperties(formerNameObj);

              return filtered;
            }
          )
          .filter((item: any) => Object.keys(item).length > 1);

        if (formerNames.length > 0) {
          updatedFormData.formerNames = formerNames;
        }
      }

      // Industry codes
      const industryCodeValues: any = {};
      const primaryCode = constructSSICCode(
        entityDetails?.entitySsicDetails?.primarySSIC
      );
      const secondaryCode = constructSSICCode(
        entityDetails?.entitySsicDetails?.secondarySSIC
      );

      if (primaryCode) {
        industryCodeValues.primaryIndustryCode = {
          primaryIndustryCodeOption: primaryCode,
        };
      }

      if (secondaryCode) {
        industryCodeValues.secondaryIndustryCode = {
          secondaryIndustryCodeOption: secondaryCode,
        };
      }

      if (Object.keys(industryCodeValues).length > 0) {
        updatedFormData.industryCodeValues = industryCodeValues;
      }
      if (Object.keys(responseData.entityDetails).length > 0) {
        updatedFormData.placeOfRegistration = "Singapore";
      }
    }

    // Add directors if available
    if (directorDetails.length > 0) {
      updatedFormData.directorDetails = directorDetails;
    }

    // Add shareholders if available
    if (enhancedofficerDetails.length > 0) {
      updatedFormData.officerDetails = enhancedofficerDetails;
    }

    // Add auditors if available
    if (auditor.length > 0) {
      updatedFormData.externalAuditors = auditor[0].fullName
    }

    // Add financial year end
    if (responseData.financialYearEndDetails?.fyeDates?.length > 0) {
      const validDates = responseData.financialYearEndDetails.fyeDates
        .map((date: string) => new Date(date))
        .filter((date: Date) => !isNaN(date.getTime()));

      if (validDates.length > 0) {
        updatedFormData.financialYearEnd = validDates.reduce(
          (latest: Date, current: Date) => (current > latest ? current : latest)
        );
      }
    }

    // Add paid up capital with currency mapping
    if (responseData?.capitalDetails?.shareDetails?.length > 0) {
      const shareDetail = responseData.capitalDetails.shareDetails[0];
      const paidUpCapitalObj: any = { hideEdit: true };

      // Normalize the currency before adding it
      const normalizedCurrency = processCurrencyForAPI(
        shareDetail?.currency || "SGD"
      );

      addIfExists(paidUpCapitalObj, "currency", normalizedCurrency);
      addIfExists(paidUpCapitalObj, "shareClass", shareDetail?.shareType);
      addIfExists(paidUpCapitalObj, "totalShares", shareDetail?.shareAllotted);
      addIfExists(paidUpCapitalObj, "issuedCapital", shareDetail?.issuedShareCapital);
      addIfExists(paidUpCapitalObj, "paidUpAmount", shareDetail?.paidUpShareCapital);
      addIfExists(
        paidUpCapitalObj,
        "issuedShareCapital",
        shareDetail?.issuedShareCapital
      );
      addIfExists(
        paidUpCapitalObj,
        "paidUpShareCapital",
        shareDetail?.paidUpShareCapital
      );

      if (Object.keys(paidUpCapitalObj).length > 1) {
        // More than just hideEdit
        updatedFormData.paidUpCapital = [paidUpCapitalObj];
      }
    }

    // Filter out any null properties from the final object
    const filteredFormData = filterNullProperties(updatedFormData);

    // Generate acraFetchedValues array with all field keys that have values
    const acraFetchedValues = getAcraFetchedFields(filteredFormData, "", [
      "uen",
    ]);

    // Add the acraFetchedValues array to the final object
    const finalFormData = {
      ...filteredFormData,
      acraFetchedValues: acraFetchedValues,
    };

    await redis.set(
      `company:${uenId}`,
      finalFormData,
      expiryInWeeks * 7 * 24 * 60 * 60
    );

    return NextResponse.json(
      {
        result: finalFormData,
        attempts: attempts,
        acraFetchedData: {
          uen: uenId,
          timestamp: new Date(),
          fetchedFrom: "acra",
        },
      },
      { status: 200 }
    );
  } catch (error) {
    const redis = getRedisHelper();
    const attempts = await handleUenDataInRedis(redis, instanceId!, uenId);
    console.error(`Error fetching details for ${uenId}:`, error);
    return NextResponse.json(
      {
        error: "Internal server error",
        updatedFormData: {
          acraFetchedValues: [],
          uen: uenId,
          attempts: attempts,
        },
      },
      { status: 500 }
    );
  }
}
