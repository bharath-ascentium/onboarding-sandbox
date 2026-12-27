// ShareholderScreen.tsx - Complete Migration with contextHandlers and Confirmation Dialog
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Building, DollarSign, User } from "lucide-react";
import {
  ArrayField,
  Button,
  CustomModal,
  DeleteConfirmation,
  StakeholderInfo,
} from "@incorp-inc/storybook-package";
import {
  checkChanges,
  autoShareholderRelationships,
  useDynamicShareholderLogic,
  generateGUID,
} from "@incorp-inc/commons-package";
import RenderFields from "./RenderFields";
import {
  ModalFooter,
  ModalHeader,
  TabNavigation,
} from "./stakeholderComponents";

interface serverFunctionType {
  encryptValue: (value: any) => Promise<string>;
  decryptValue: (value: any) => Promise<any>;
}

// Types (keep all existing interfaces)
interface DirectorDetail {
  id?: string;
  idKey: string;
  fullName: string;
  email: string;
  dateOfBirth: string;
  contactNumber: string;
  relationship: string;
  nationality: string;
  gender: string;
  uniqueId?: any;
  uniqueIdIssuedDate?: string;
  uniqueIdExpiryDate?: string;
  isNewShareholder?: boolean;
}

interface ShareholderData {
  id: string;
  fullName?: string;
  companyName?: string;
  relationship: string;

  sharePercentage?: number;
  isShareholderRole?: boolean;
  shareDetailsComplete?: boolean;
  isNewShareholder?: boolean;
  shareholderType: string;
  isDirectorShareholder?: boolean;
  isAutoShareholder?: boolean;
  canBeShareholder?: boolean;
  shouldShowShareholderOption?: boolean;
  nationality?: string;
  // Add new array-based share details
  shareholdingDetails?: ShareholdingDetail[];
  [key: string]: any;
}

// 2. Add new interface for shareholding details
interface ShareholdingDetail {
  id: string;
  isNewShareholder?: boolean;
  shareholdingCurrency: string;
  shareholdingClass: string;
  noOfShares: string | number;
  issuedShareCapital: string | number;
  paidUpShareCapital: string | number;
  paidUpAmount?: string | number;
}

interface DeleteState {
  isOpen: boolean;
  shareholderToDelete: string | null;
}

interface ShareholderScreenProps {
  field: {
    id: string;
    type: string;
    dependsOn?: string;
    dependedOn: string;
    validations: string[];
    label: string;
    ctaText?: string;
    notFoundText?: string;
    description?: string;
    popupInformation?: any[];
    auditEvents?: {
      eventName: string;
    };
    serverFunctions?: serverFunctionType;
    tabFields?: {
      [key: string]: any[];
    };
    contextHandlers?: any; // Context handlers from parent
    envKeys?: any;
    userDetails?: any;
  };
}

interface PaidUpCapitalData {
  id: string;
  currency: string;
  shareClass: string;
  totalShares: number;
  issuedShareCapital: number;
  paidUpShareCapital: number;
  paidUpAmount?: number;
  isNewShareholder?: boolean;
}

// Add new interface for confirmation state
interface ConfirmationState {
  isOpen: boolean;
  updatedData: any | null;
  previousData: any | null;
}

// Constants
const TABLE_HEADERS = [
  { title: "Name", key: "fullName", className: "whitespace-nowrap" },
  { title: "Role", key: "relationship", className: "" },
  {
    title: "Share Percentage (%)",
    key: "sharePercentage",
    className: "text-right",
  },
  { title: "Number of Shares", key: "noOfShares", className: "text-right" },
];

const ICON_MAP = {
  User,
  Building,
  DollarSign,
};

// Utility Functions (keep all existing utility functions)
const createUniqueId = (prefix: string = "shareholder") =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

const isAutoShareholderRelationship = (relationship: string): boolean =>
  autoShareholderRelationships.some((rel) =>
    relationship?.toLowerCase().includes(rel.toLowerCase())
  );

const canBeShareholderRelationship = (relationship: string): boolean => {
  const excludedRelationships = [
    "Auditor",
    "Company Secretary",
    "Alternate Director",
  ];
  return !excludedRelationships.some((rel) =>
    relationship?.toLowerCase().includes(rel.toLowerCase())
  );
};

const groupFieldsByLayout = (fields: any[]) => {
  const groups: any[] = [];
  let currentRowGroup: any[] = [];

  fields.forEach((field, index) => {
    if (field.layout === "row") {
      currentRowGroup.push(field);
    } else {
      if (currentRowGroup.length > 0) {
        groups.push({
          type: "row",
          fields: [...currentRowGroup],
        });
        currentRowGroup = [];
      }
      groups.push({
        type: "full",
        fields: [field],
      });
    }
  });

  if (currentRowGroup.length > 0) {
    groups.push({
      type: "row",
      fields: currentRowGroup,
    });
  }

  return groups;
};

const getDefaultShareDetails = (
  paidUpCapitalData: PaidUpCapitalData[]
): ShareholdingDetail[] => {
  if (!paidUpCapitalData || paidUpCapitalData.length === 0) {
    return [
      {
        id: createUniqueId("share-detail"),
        isNewShareholder: true,
        shareholdingCurrency: "Singapore Dollar",
        shareholdingClass: "Ordinary",
        noOfShares: 0,
        issuedShareCapital: 0,
        paidUpShareCapital: 0,
      },
    ];
  }

  const defaultData = paidUpCapitalData[0];
  const defaultCurrency = defaultData.currency || "Singapore Dollar";
  const defaultShareClass = defaultData.shareClass || "Ordinary";
  return [
    {
      id: createUniqueId("share-detail"),
      isNewShareholder: true,
      shareholdingCurrency: defaultCurrency,
      shareholdingClass: defaultShareClass,
      noOfShares: defaultData.totalShares || 0,
      issuedShareCapital:
        defaultData.issuedShareCapital || defaultData.paidUpAmount || 0,
      paidUpShareCapital:
        defaultData.paidUpShareCapital || defaultData.paidUpAmount || 0,
    },
  ];
};

const hasCompleteShareDetails = (shareholder: ShareholderData): boolean => {
  // Check for new array format
  if (
    shareholder.shareholdingDetails &&
    Array.isArray(shareholder.shareholdingDetails)
  ) {
    return shareholder.shareholdingDetails.some(
      (detail) =>
        !!(
          detail.shareholdingCurrency &&
          detail.shareholdingClass &&
          detail.noOfShares !== undefined &&
          detail.noOfShares !== null &&
          detail.noOfShares !== "" &&
          detail.issuedShareCapital !== undefined &&
          detail.issuedShareCapital !== null &&
          detail.issuedShareCapital !== "" &&
          detail.paidUpShareCapital !== undefined &&
          detail.paidUpShareCapital !== null &&
          detail.paidUpShareCapital !== ""
        )
    );
  }

  // Fallback to old format check for migration purposes
  return !!(
    shareholder.shareholdingCurrency &&
    shareholder.shareholdingClass &&
    shareholder.noOfShares !== undefined &&
    shareholder.noOfShares !== null &&
    shareholder.noOfShares !== "" &&
    shareholder.paidUpAmount !== undefined &&
    shareholder.paidUpAmount !== null &&
    shareholder.paidUpAmount !== ""
  );
};

const shouldShowConditionalField = (
  fieldConfig: any,
  shareholderData: any
): boolean => {
  if (fieldConfig.type !== "conditional" || !fieldConfig.dependsOn) {
    return true;
  }

  const dependentValue = shareholderData?.[fieldConfig.dependsOn];

  if (fieldConfig.dependsOn === "uniqueId") {
    if (dependentValue && typeof dependentValue === "object") {
      if (fieldConfig.showWhen === "nric" && dependentValue.nric) {
        return true;
      } else if (fieldConfig.showWhen === "fin" && dependentValue.fin) {
        return true;
      } else if (
        fieldConfig.showWhen === "passport" &&
        dependentValue.passport
      ) {
        return true;
      } else if (Object.keys(dependentValue).length > 0) {
        const selectedType = Object.keys(dependentValue)[0];
        return selectedType === fieldConfig.showWhen;
      }
    }
    return false;
  } else if (fieldConfig.hideWhen && Array.isArray(fieldConfig.hideWhen)) {
    return !fieldConfig.hideWhen.includes(dependentValue);
  } else if (fieldConfig.showWhen) {
    return dependentValue === fieldConfig.showWhen;
  } else {
    return dependentValue === fieldConfig.showWhen;
  }
};

const getVisibleFields = (fields: any[], shareholderData: any) => {
  return fields.filter((field) => {
    if (field.type === "conditional") {
      return shouldShowConditionalField(field, shareholderData);
    }
    return true;
  });
};

// Add this helper function to create stable data structure
const arrayToObjectById = (array: any[]) => {
  if (!Array.isArray(array)) return {};
  return array.reduce((acc, item) => {
    if (item && item.id) {
      acc[item.id] = item;
    }
    return acc;
  }, {});
};

// Add this helper to compare arrays by their content, not reference
const arraysEqual = (a: any[], b: any[]): boolean => {
  if (!Array.isArray(a) || !Array.isArray(b)) return false;
  if (a.length !== b.length) return false;

  // Compare by stringified content to avoid reference issues
  return (
    JSON.stringify(a.sort((x, y) => (x.id || "").localeCompare(y.id || ""))) ===
    JSON.stringify(b.sort((x, y) => (x.id || "").localeCompare(y.id || "")))
  );
};

export function trackDirectorChanges(
  fetchedDirectorDetails: any,
  updatedShareholder: any,
  excludeFields: string[] = ["isNewShareholder"]
): any {
  const changes = checkChanges(
    fetchedDirectorDetails,
    updatedShareholder,
    excludeFields
  );
  return changes;
}

const useSelectedShareholders = (
  mappedData: Record<string, ShareholderData>
) => {
  return useMemo(() => {
    return Object.keys(mappedData);
  }, [mappedData]);
};

// Field Group Components - Updated to pass contextHandlers
const FieldGroup: React.FC<{
  group: any;
  contextHandlers?: any;
  hasDealOwnerLoggedIn?: boolean;
  handleSuccessCallback?: (action: string, id: string, value: any) => void;
  envKeys?: any;
  mappedShareholderData?: Record<string, ShareholderData>;
  modalState?: any;
  userDetails?: any;
}> = React.memo(
  ({
    group,
    contextHandlers,
    hasDealOwnerLoggedIn,
    handleSuccessCallback,
    envKeys,
    mappedShareholderData,
    modalState,
    userDetails,
  }) => {
    const getConditionalDisabled = (field: any) => {
      if (!field?.conditionalDisabled?.length) return field?.disabled;

      const shouldDisable = field.conditionalDisabled.some((rule: any) => {
        const value = modalState?.currentShareholder?.[rule.dependsOn];
        return value === rule.disableWhen;
      });

      return shouldDisable ? true : field?.disabled;
    };

    if (group.type === "row") {
      return (
        <div className="grid md:grid-cols-2 grid-cols-1 gap-5 md:gap-8">
          {group.fields.map((field: any, index: number) => {
            const disabled = getConditionalDisabled(field);

            return (
              <div key={`${field.id}-${index}`} className="flex-1">
                <RenderFields
                  field={{
                    ...field,
                    disabled,
                    envKeys,
                    ...(field?.ctaAction &&
                      (field?.ctaAction?.loginType == "dealOwner"
                        ? hasDealOwnerLoggedIn
                        : true)
                      ? {
                        ctaAction: {
                          show: field.ctaAction.show,
                          name: field.ctaAction.name,
                          onClick: (value: any) => {
                            handleSuccessCallback &&
                              handleSuccessCallback(
                                field.ctaAction.action,
                                field.id,
                                value
                              );
                          },
                        },
                      }
                      : {
                        ctaAction: {},
                      }),
                    contextHandlers,
                  }}
                />
              </div>
            );
          })}
        </div>
      );
    }

    return (
      <div className="w-full">
        {group.fields.map((field: any, index: number) => {
          const disabled = getConditionalDisabled(field);

          return (
            <RenderFields
              key={`${field.id}-${index}`}
              field={{
                ...field,
                disabled,
                contextHandlers,
                envKeys,
              }}
            />
          );
        })}
      </div>
    );
  }
);

// Main Component
const ShareholderScreen: React.FC<ShareholderScreenProps> = ({ field }) => {
  // Extract contextHandlers from field prop
  const { contextHandlers = {}, serverFunctions = {}, envKeys } = field;

  const {
    encryptValue = (v: any) => v,
    decryptValue = (v: any) => v
  } = (serverFunctions as serverFunctionType) || {};


  // Extract context handlers with fallbacks
  const {
    useForm = () => ({ updateFormValue: () => { } }),
    useWorkflow = () => ({ formData: {}, instanceId: null, currentStage: "", currentJurisdiction: "", hasDealOwnerLoggedIn: false }),
    LoggerFunctions = () => ({ logEvent: () => { } }),
    useFormField = () => ({ error: null })
  } = contextHandlers;

  // Use context handlers instead of direct imports
  const { updateFormValue } = useForm();
  const { error } = useFormField(field.id)
  const { formData, instanceId, currentStage, currentJurisdiction, hasDealOwnerLoggedIn } = useWorkflow();
  const [uniqueValueError, setUniqueValueError] = useState<{
    [key: string]: string;
  }>({});

  // Add new state for API error and loading
  const [apiError, setApiError] = useState<string | null>(null);
  const [isLoadingData, setIsLoadingData] = useState(false);

  // Data
  const directorDetails: DirectorDetail[] = formData[field.dependedOn] || [];

  const existingShareholderData: Record<string, ShareholderData> =
    useMemo(() => {
      const rawData = formData[field.id] || [];

      // If it's already an object, use it directly
      if (!Array.isArray(rawData) && typeof rawData === "object") {
        return rawData;
      }

      // If it's an array, convert to object format for internal use
      return arrayToObjectById(rawData);
    }, [formData[field.id]]);

  const paidUpCapitalData: PaidUpCapitalData[] =
    formData["paidUpCapital"] || [];

  // FIX: Add ref to track previous data to prevent unnecessary re-renders
  const prevDataRef: any = useRef<{
    directorDetails: DirectorDetail[];
    existingShareholderData: Record<string, ShareholderData>;
    paidUpCapitalData: PaidUpCapitalData[];
    mappedData?: Record<string, ShareholderData>;
  }>({
    directorDetails: [],
    existingShareholderData: {},
    paidUpCapitalData: [],
    mappedData: {},
  });

  // Custom hooks
  // FIX: Stable data mapping with proper dependency tracking
  const mappedShareholderData = useMemo(() => {
    const currentData = {
      directorDetails,
      existingShareholderData,
      paidUpCapitalData,
    };

    // Only recalculate if data actually changed
    const hasChanged =
      !arraysEqual(
        currentData.directorDetails,
        prevDataRef.current.directorDetails
      ) ||
      JSON.stringify(currentData.existingShareholderData) !==
      JSON.stringify(prevDataRef.current.existingShareholderData) ||
      !arraysEqual(
        currentData.paidUpCapitalData,
        prevDataRef.current.paidUpCapitalData
      );

    // If nothing has changed, always return the last mappedData (even when empty)
    if (!hasChanged && prevDataRef.current.mappedData !== undefined) {
      return prevDataRef.current.mappedData as Record<string, ShareholderData>;
    }

    // Update ref with current data
    prevDataRef.current = { ...currentData };

    // Your existing mapping logic here
    const mappedData: Record<string, ShareholderData> = {};
    const defaultShareDetails = getDefaultShareDetails(paidUpCapitalData); // This now returns array

    // Map directors to shareholders
    directorDetails.forEach((director: any) => {
      const directorId =
        director.idKey || director.id || createUniqueId("director");

      const existingShareholder = Object.values(existingShareholderData).find(
        (s) => s.id === director.idKey || s.id === director.id
      );

      const isAutoShareholder = isAutoShareholderRelationship(
        director.relationship
      );
      const canBeShareholder = canBeShareholderRelationship(
        director.relationship
      );
      const shouldBeShareholderWithDefaults = isAutoShareholder;

      // Handle shareholding details as array
      let shareholdingDetails: ShareholdingDetail[] = [];

      if (existingShareholder) {
        // Check if existing shareholder has the new array format
        if (
          existingShareholder.shareholdingDetails &&
          Array.isArray(existingShareholder.shareholdingDetails)
        ) {
          shareholdingDetails = existingShareholder.shareholdingDetails;
        }
        // Handle migration from old format to new array format
        else if (existingShareholder.isShareholderRole) {
          // Check if old format data exists
          if (
            existingShareholder.shareholdingCurrency ||
            existingShareholder.shareholdingClass ||
            existingShareholder.noOfShares ||
            existingShareholder.issuedShareCapital ||
            existingShareholder.paidUpShareCapital ||
            existingShareholder.paidUpAmount
          ) {
            shareholdingDetails = [
              {
                id: createUniqueId("share-detail"),
                isNewShareholder: existingShareholder.isNewShareholder || false,
                shareholdingCurrency:
                  existingShareholder.shareholdingCurrency ||
                  defaultShareDetails[0]?.shareholdingCurrency ||
                  "",
                shareholdingClass:
                  existingShareholder.shareholdingClass ||
                  defaultShareDetails[0]?.shareholdingClass ||
                  "",
                noOfShares:
                  existingShareholder.noOfShares !== undefined &&
                    existingShareholder.noOfShares !== null &&
                    existingShareholder.noOfShares !== ""
                    ? Number(existingShareholder.noOfShares) || 0
                    : Number(defaultShareDetails[0]?.noOfShares) || 0,
                issuedShareCapital:
                  existingShareholder.issuedShareCapital !== undefined &&
                    existingShareholder.issuedShareCapital !== null &&
                    existingShareholder.issuedShareCapital !== ""
                    ? Number(existingShareholder.issuedShareCapital) || 0
                    : Number(defaultShareDetails[0]?.issuedShareCapital) ||
                    Number(defaultShareDetails[0]?.paidUpShareCapital) ||
                    0,
                paidUpShareCapital:
                  existingShareholder.paidUpShareCapital !== undefined &&
                    existingShareholder.paidUpShareCapital !== null &&
                    existingShareholder.paidUpShareCapital !== ""
                    ? Number(existingShareholder.paidUpShareCapital) || 0
                    : existingShareholder.paidUpAmount !== undefined &&
                      existingShareholder.paidUpAmount !== null &&
                      existingShareholder.paidUpAmount !== ""
                      ? Number(existingShareholder.paidUpAmount) || 0
                      : Number(defaultShareDetails[0]?.paidUpShareCapital) ||
                      0,
              },
            ];
          } else if (!hasCompleteShareDetails(existingShareholder)) {
            // Use default share details if incomplete
            shareholdingDetails = [...defaultShareDetails];
          }
        }
      } else if (shouldBeShareholderWithDefaults) {
        // For auto-shareholders, use default share details
        shareholdingDetails = [...defaultShareDetails];
      }

      // Calculate totals from shareholding details array for backward compatibility
      const totalShares = shareholdingDetails.reduce(
        (sum, detail) => sum + Number(detail.noOfShares || 0),
        0
      );

      const totalIssuedShareCapital = shareholdingDetails.reduce(
        (sum, detail) =>
          sum +
          Number(
            detail.issuedShareCapital !== undefined
              ? detail.issuedShareCapital
              : detail.paidUpAmount || 0
          ),
        0
      );

      const totalPaidUpShareCapital = shareholdingDetails.reduce(
        (sum, detail) =>
          sum +
          Number(
            detail.paidUpShareCapital !== undefined
              ? detail.paidUpShareCapital
              : detail.paidUpAmount || 0
          ),
        0
      );

      mappedData[directorId] = {
        ...director,
        ...existingShareholder,
        id: directorId,
        fullName: existingShareholder?.fullName || director.fullName,
        relationship: director.relationship,
        uniqueId: existingShareholder?.uniqueId?.manuallyUpdated ? existingShareholder.uniqueId : director.uniqueId
          ? director.uniqueId
          : existingShareholder?.uniqueId
            ? existingShareholder.uniqueId
            : {},
        dateOfBirth: existingShareholder?.dateOfBirth || director.dateOfBirth,
        nationality: existingShareholder?.nationality || director.nationality,
        gender: existingShareholder?.gender || director.gender,
        email: existingShareholder?.email || director.email,
        contactNumber:
          existingShareholder?.contactNumber || director.contactNumber,
        residentialAddress:
          existingShareholder?.residentialAddress ||
          director?.residentialAddress,
        appointedDate:
          director.appointedDate || existingShareholder?.appointedDate,
        acraFetched: director.acraFetched || existingShareholder?.acraFetched,
        acraFetchedFields:
          existingShareholder?.acraFetchedFields || director.acraFetchedFields,

        // NEW: Add array-based shareholding details
        shareholdingDetails: shareholdingDetails,

        // Keep these for backward compatibility and calculations
        noOfShares: totalShares,
        issuedShareCapital: totalIssuedShareCapital,
        paidUpShareCapital: totalPaidUpShareCapital,
        paidUpAmount: totalPaidUpShareCapital,

        // Remove old single share detail fields to avoid confusion
        shareholdingCurrency: undefined,
        shareholdingClass: undefined,

        isShareholderRole: existingShareholder
          ? totalShares > 0
          : isAutoShareholder,
        isDirectorShareholder: !isAutoShareholder && canBeShareholder,
        isAutoShareholder: isAutoShareholder,
        canBeShareholder,
        shouldShowShareholderOption: canBeShareholder && !isAutoShareholder,
        shareholderType: existingShareholder?.shareholderType || "personal",
        isNewShareholder: director.fullName
          ? false
          : existingShareholder?.isNewShareholder,
      };
    });

    // Add standalone shareholders
    Object.values(existingShareholderData).forEach((shareholder) => {
      const isAlreadyMapped = Object.values(mappedData).some(
        (mapped) => mapped.id === shareholder.id
      );

      if (!isAlreadyMapped) {
        const shareholderId = shareholder.id || createUniqueId("standalone");

        // Handle shareholding details for standalone shareholders
        let shareholdingDetails: ShareholdingDetail[] = [];

        // Check if shareholder has new array format
        if (
          shareholder.shareholdingDetails &&
          Array.isArray(shareholder.shareholdingDetails)
        ) {
          shareholdingDetails = shareholder.shareholdingDetails;
        }
        // Migrate from old format or create default
        else {
          // Check if old format data exists
          if (
            shareholder.shareholdingCurrency ||
            shareholder.shareholdingClass ||
            shareholder.noOfShares ||
            shareholder.issuedShareCapital ||
            shareholder.paidUpShareCapital ||
            shareholder.paidUpAmount
          ) {
            shareholdingDetails = [
              {
                id: createUniqueId("share-detail"),
                isNewShareholder: shareholder.isNewShareholder || false,
                shareholdingCurrency:
                  shareholder.shareholdingCurrency ||
                  defaultShareDetails[0]?.shareholdingCurrency ||
                  "",
                shareholdingClass:
                  shareholder.shareholdingClass ||
                  defaultShareDetails[0]?.shareholdingClass ||
                  "",
                noOfShares:
                  shareholder.noOfShares !== undefined &&
                    shareholder.noOfShares !== null &&
                    shareholder.noOfShares !== ""
                    ? Number(shareholder.noOfShares) || 0
                    : Number(defaultShareDetails[0]?.noOfShares) || 0,
                issuedShareCapital:
                  shareholder.issuedShareCapital !== undefined &&
                    shareholder.issuedShareCapital !== null &&
                    shareholder.issuedShareCapital !== ""
                    ? Number(shareholder.issuedShareCapital) || 0
                    : Number(defaultShareDetails[0]?.issuedShareCapital) ||
                    Number(defaultShareDetails[0]?.paidUpShareCapital) ||
                    0,
                paidUpShareCapital:
                  shareholder.paidUpShareCapital !== undefined &&
                    shareholder.paidUpShareCapital !== null &&
                    shareholder.paidUpShareCapital !== ""
                    ? Number(shareholder.paidUpShareCapital) || 0
                    : shareholder.paidUpAmount !== undefined &&
                      shareholder.paidUpAmount !== null &&
                      shareholder.paidUpAmount !== ""
                      ? Number(shareholder.paidUpAmount) || 0
                      : Number(defaultShareDetails[0]?.paidUpShareCapital) ||
                      0,
              },
            ];
          } else {
            // Use default share details for new shareholders
            shareholdingDetails = [...defaultShareDetails];
          }
        }

        // Calculate totals from shareholding details array
        const totalShares = shareholdingDetails.reduce(
          (sum, detail) => sum + Number(detail.noOfShares || 0),
          0
        );

        const totalIssuedShareCapital = shareholdingDetails.reduce(
          (sum, detail) =>
            sum +
            Number(
              detail.issuedShareCapital !== undefined
                ? detail.issuedShareCapital
                : detail.paidUpAmount || 0
            ),
          0
        );

        const totalPaidUpShareCapital = shareholdingDetails.reduce(
          (sum, detail) =>
            sum +
            Number(
              detail.paidUpShareCapital !== undefined
                ? detail.paidUpShareCapital
                : detail.paidUpAmount || 0
            ),
          0
        );

        mappedData[shareholderId] = {
          ...shareholder,
          id: shareholderId,

          // NEW: Add array-based shareholding details
          shareholdingDetails: shareholdingDetails,

          // Keep for backward compatibility
          noOfShares: totalShares,
          issuedShareCapital: totalIssuedShareCapital,
          paidUpShareCapital: totalPaidUpShareCapital,
          paidUpAmount: totalPaidUpShareCapital,

          // Remove old fields
          shareholdingCurrency: undefined,
          shareholdingClass: undefined,

          isShareholderRole: shareholder.isShareholderRole || false,
          isDirectorShareholder: false,
          isNewShareholder: shareholder.isNewShareholder || false,
          shareholderType: shareholder.shareholderType || "personal",
          relationship:
            shareholder.relationship ||
            (shareholder.shareholderType === "corporate"
              ? "Corporate Shareholder"
              : "Shareholder"),
          isAutoShareholder: false,
          canBeShareholder: true,
          shouldShowShareholderOption: false,
          placeOfIncorporation: shareholder.placeOfIncorporation || "Singapore",
          uniqueId: shareholder.uniqueId || {},
        };
      }
    });

    // Store the mapped data in ref for next comparison
    prevDataRef.current.mappedData = mappedData;

    return mappedData;
  }, [directorDetails, existingShareholderData, paidUpCapitalData]);

  const initialSelectedShareholders = useSelectedShareholders(
    mappedShareholderData
  );

  // State
  const [modalState, setModalState] = useState<any>({
    isOpen: false,
    currentShareholder: null,
    activeTab: null,
    isNewShareholder: false,
    shareholderType: null,
  });

  // Add new state for confirmation dialog
  const [confirmationState, setConfirmationState] = useState<ConfirmationState>({
    isOpen: false,
    updatedData: null,
    previousData: null,
  });

  // Dynamic logic hook - use the one from contextHandlers if available
  const {
    selectedShareholders,
    setSelectedShareholders,
    removedShareholdersData,
    setRemovedShareholdersData,
    shareholderTypes,
    shareholderEntityTypes,
    getFieldsForType,
    checkTypeCompletion,
    getCompletionStatus,
    getTabsForShareholder,
    generateFieldsForType,
    validateAndClearDependentDates,
    calculateAndUpdateSharePercentages,
    addNewShareholder: createNewShareholderWithLogic,
  } = useDynamicShareholderLogic(
    field,
    mappedShareholderData,
    updateFormValue,
    instanceId,
    modalState.currentShareholder,
    modalState.activeTab
  );

  const { logEvent } = LoggerFunctions();

  const [deleteState, setDeleteState] = useState<DeleteState>({
    isOpen: false,
    shareholderToDelete: null,
  });

  const [shareholderTypeModal, setShareholderTypeModal] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);

  // Effects
  const initializationDepsString = useMemo(() => {
    return JSON.stringify({
      mappedDataKeys: Object.keys(mappedShareholderData).sort(),
      selectedKeys: initialSelectedShareholders.sort(),
      directorCount: directorDetails.length,
      shareholderCount: Object.keys(existingShareholderData).length,
    });
  }, [
    mappedShareholderData,
    initialSelectedShareholders,
    directorDetails.length,
    Object.keys(existingShareholderData).length,
  ]);

  useEffect(() => {
    if (!isInitialized && Object.keys(mappedShareholderData).length > 0) {
      setSelectedShareholders(initialSelectedShareholders);

      const dataWithPercentages = calculateAndUpdateSharePercentages(
        mappedShareholderData
      );

      // FIX: Always save as array format
      updateFormValue(field.id, Object.values(dataWithPercentages));
      setIsInitialized(true);
    }
  }, [initializationDepsString, isInitialized]);

  const tableData = useMemo(() => {
    const currentFormData = mappedShareholderData;
    const allPeopleIds = Object.keys(currentFormData);

    return allPeopleIds
      .map((id) => {
        const shareholderData = currentFormData[id];
        if (!shareholderData) return null;
        if (shareholderData.isInActive) return null;

        const completionStatus = getCompletionStatus(shareholderData);

        let displayName =
          shareholderData.fullName || shareholderData.companyName || "N/A";

        let relationship = null;
        if (shareholderData.relationship) {
          if (shareholderData.relationship === "Beneficial Owner") {
            if (shareholderData?.isBoAndDirector) {
              relationship = [
                { relation: "Director", type: "director" },
                { relation: "BO", type: "bo" },
              ];
            } else {
              relationship = [{ relation: "BO", type: "bo" }];
            }
          } else if (
            shareholderData.relationship === "Director" &&
            shareholderData?.isDirectorAndBo
          ) {
            relationship = [
              { relation: "Director", type: "director" },
              { relation: "BO", type: "bo" },
            ];
          } else {
            const relationshipMap: Record<string, any> = {
              Director: { relation: "Director", type: "director" },
              Shareholder: { relation: "Shareholder", type: "shareholder" },
              Secretary: { relation: "Secretary", type: "secretary" },
              Officer: { relation: "Officer", type: "officer" },
              "Beneficial Owner": {
                relation: "Beneficial",
                type: "beneficial",
              },
            };

            relationship = relationshipMap[shareholderData.relationship]
              ? [relationshipMap[shareholderData.relationship]]
              : [{ relation: shareholderData.relationship, type: "default" }];
          }
          if (
            ["Director", "Beneficial Owner"]?.includes(
              shareholderData.relationship
            ) &&
            shareholderData.isShareholderRole
          ) {
            relationship = [
              ...relationship,
              { relation: "Shareholder", type: "shareholder" },
            ];
          }
        }
        if (shareholderData?.relationship != "Corporate Shareholder") {
          displayName = shareholderData.companyName || displayName;
        }

        let status = "Director";
        if (shareholderData.isShareholderRole) {
          status = shareholderData.isNewShareholder
            ? "New Shareholder"
            : "Shareholder";
        } else if (shareholderData.isNewShareholder) {
          status = "New Shareholder";
        }

        const sharePercentage =
          shareholderData.isShareholderRole && shareholderData.noOfShares > 0
            ? `${shareholderData.sharePercentage || 0}%`
            : "-";

        const noOfShares =
          shareholderData.isShareholderRole && shareholderData.noOfShares > 0
            ? shareholderData.noOfShares.toLocaleString()
            : "-";

        return {
          id: shareholderData.id,
          fullName: displayName,
          relationship: relationship,
          status: status,
          sharePercentage: sharePercentage,
          shareholdingClass: shareholderData.isShareholderRole
            ? shareholderData.shareholdingClass || "-"
            : "-",
          shareholdingCurrency: shareholderData.isShareholderRole
            ? shareholderData.shareholdingCurrency || "-"
            : "-",
          issuedShareCapital: shareholderData.isShareholderRole
            ? `${shareholderData.issuedShareCapital}` || "-"
            : "-",
          paidUpShareCapital: shareholderData.isShareholderRole
            ? `${shareholderData.paidUpShareCapital}` || "-"
            : "-",
          paidUpAmount: shareholderData.isShareholderRole
            ? `${shareholderData.paidUpAmount}` || "-"
            : "-",
          noOfShares: noOfShares,
          isNewShareholder: shareholderData.isNewShareholder,
          isComplete: shareholderData?.isInActiveParty?.isInActiveConnectedParty ? false : completionStatus.isComplete,
          warnings: shareholderData?.isInActiveParty?.isInActiveConnectedParty ? [] : completionStatus.warnings,
          shareholderType:
            shareholderData.shareholderType === "corporate"
              ? "Corporate"
              : "Individual",
          isAutoShareholder: shareholderData.isAutoShareholder,
          isShareholderRole: shareholderData.isShareholderRole || false,
        };
      })
      .filter(Boolean);
  }, [mappedShareholderData, getCompletionStatus]);

  const totalShares = useMemo(() => {
    const total = tableData.reduce((sum, item: any) => {
      if (item.isShareholderRole && item.noOfShares !== "-") {
        const shares =
          typeof item.noOfShares === "string"
            ? parseInt(item.noOfShares.replace(/,/g, ""))
            : item.noOfShares;
        return sum + (isNaN(shares) ? 0 : shares);
      }
      return sum;
    }, 0);
    return total.toLocaleString();
  }, [tableData]);

  const openShareholderModal = useCallback(
    (shareholderId: string) => {
      const shareholder = mappedShareholderData[shareholderId];
      if (!shareholder) return;

      const availableTabs = getTabsForShareholder(shareholder);
      const firstTab =
        availableTabs[0]?.id || shareholderEntityTypes[0]?.id || "personal";
      setModalState({
        isOpen: true,
        currentShareholder: shareholder,
        activeTab: firstTab,
        isNewShareholder: !!shareholder.isNewShareholder,
        shareholderType: shareholder.shareholderType,
      });

      // Clear any previous errors when opening modal
      setApiError(null);
    },
    [mappedShareholderData, getTabsForShareholder, shareholderEntityTypes]
  );

  const handleTableEdit = useCallback(
    (index: number) => {
      const shareholder = tableData[index];
      if (shareholder) {
        openShareholderModal(shareholder.id);
      }
    },
    [tableData, openShareholderModal]
  );

  const handleTableDelete = useCallback(
    (index: number) => {
      const item = tableData[index];
      if (item && item.isNewShareholder) {
        setDeleteState({
          isOpen: true,
          shareholderToDelete: item.id,
        });
      }
    },
    [tableData]
  );

  const confirmDelete = useCallback(() => {
    if (!deleteState.shareholderToDelete) return;

    const newSelected = selectedShareholders.filter(
      (id) => id !== deleteState.shareholderToDelete
    );
    setSelectedShareholders(newSelected);

    const updatedData = { ...mappedShareholderData };
    delete updatedData[deleteState.shareholderToDelete];

    const dataWithPercentages = calculateAndUpdateSharePercentages(updatedData);

    updateFormValue(field.id, Object.values(dataWithPercentages));

    setRemovedShareholdersData((prev) => {
      const updated = { ...prev };
      delete updated[deleteState.shareholderToDelete!];
      return updated;
    });

    setDeleteState({ isOpen: false, shareholderToDelete: null });
  }, [
    deleteState.shareholderToDelete,
    selectedShareholders,
    mappedShareholderData,
    calculateAndUpdateSharePercentages,
    updateFormValue,
    field.id,
    setSelectedShareholders,
    setRemovedShareholdersData,
  ]);

  const getIconComponent = useCallback((iconName: string) => {
    return ICON_MAP[iconName as keyof typeof ICON_MAP] || User;
  }, []);

  const showShareholderTypeModal = useCallback(() => {
    setShareholderTypeModal(true);
  }, []);

  const handleShareholderTypeSelection = useCallback(
    (typeId: string) => {
      setShareholderTypeModal(false);
      const defaultShareDetails = getDefaultShareDetails(paidUpCapitalData);

      const newShareholder = {
        ...createNewShareholderWithLogic(typeId),
        shareholdingDetails: defaultShareDetails,
        isNewShareholder: true,
        isShareholderRole: true,
        shareholderType: typeId,
        relationship:
          typeId === "corporate"
            ? "Corporate Shareholder"
            : typeId === "uhpCorporate"
              ? "UHP"
              : "Shareholder",
        uniqueId: typeId === "corporate" ? undefined : {
          "citizenshipCheck": "yes",
          "nric": {
            "nricNumber": ""
          }
        },
      };

      const availableTabs = getTabsForShareholder(newShareholder);
      const firstTab = availableTabs[0]?.id || typeId;
      setModalState({
        isOpen: true,
        currentShareholder: newShareholder,
        activeTab: firstTab,
        isNewShareholder: true,
        shareholderType: typeId,
      });

      // Clear any previous errors
      setApiError(null);
    },
    [createNewShareholderWithLogic, getTabsForShareholder, paidUpCapitalData]
  );

  const getEmailExist = () => {
    const normalizedUserEmail = field?.userDetails?.email?.toLowerCase();
    const currentShareholderId =
      modalState.currentShareholder.id;
    console.log("inside shareholder get email exist", normalizedUserEmail, currentShareholderId, modalState)

    const filteredShareholders = Object.values(mappedShareholderData ?? {}).filter(
      (shareholder) =>
        shareholder?.id !== currentShareholderId
    );

    const isClientEmailExist = filteredShareholders?.some(
      (shareholder) =>
        shareholder?.email?.toLowerCase() === normalizedUserEmail
    );
    return isClientEmailExist
  }

  const getCurrentTabFields = useCallback(() => {
    if (!modalState.currentShareholder || !modalState.activeTab) return [];

    let fields = generateFieldsForType(
      modalState.activeTab,
      modalState.currentShareholder,
      updateCurrentShareholder
    );

    if (modalState.activeTab === "personal") {
      const relationship = modalState.currentShareholder.relationship;

      const shouldShowShareholderQuestion =
        relationship && ["Director", "Beneficial Owner"].includes(relationship);

      if (shouldShowShareholderQuestion) {
        const shareholderQuestionField = {
          id: "isShareHolderRole",
          type: "radio",
          label: `Is this ${relationship} also a Shareholder?`,
          value: modalState.currentShareholder.isShareholderRole ? "Yes" : "No",
          disabled:
            modalState?.currentShareholder?.acraFetched &&
            modalState?.currentShareholder?.acraFetchedFields?.includes(
              "isShareholderRole"
            ),
          required: true,
          layout: "row",
          options: [
            { value: "Yes", label: "Yes" },
            { value: "No", label: "No" },
          ],
          contextHandlers,
          onChange: (e: any) => {
            const isYes = e.target.value === "Yes";
            if (isYes) {
              const defaultShareDetails =
                getDefaultShareDetails(paidUpCapitalData);
              const updatableFields = {
                shareholdingDetails: [...defaultShareDetails],
              };
              updateCurrentShareholder(
                "isShareholderRole",
                isYes,
                updatableFields
              );
            } else {
              const updatableFields = {
                noOfShares: "-",
                sharePercentage: "-",
                issuedShareCapital: "-",
                paidUpShareCapital: "-",
                paidUpAmount: "-",
                shareholdingCurrency: "-",
                shareholdingClass: "-",
              };
              updateCurrentShareholder(
                "isShareholderRole",
                isYes,
                updatableFields
              );
            }
          },
        };

        const relationshipIndex = fields.findIndex((f) =>
          Array.isArray(f.fields)
            ? f.fields.some((field: any) => field.id === "relationship")
            : f.id === "relationship"
        );

        if (relationshipIndex !== -1) {
          fields.splice(relationshipIndex + 1, 0, {
            type: "full",
            fields: [shareholderQuestionField],
          });
        } else {
          fields.unshift({
            type: "full",
            fields: [shareholderQuestionField],
          });
        }
      }
    }

    const visibleFields = getVisibleFields(
      fields.flatMap((g) => g.fields || [g]),
      modalState.currentShareholder
    );



    // Filter out addClientAdmin if the email already exists
    const updatedVisibleFields = modalState.currentShareholder?.acraFetched ? visibleFields.filter(field => field.id !== 'addClientAdmin') : getEmailExist()
      ? visibleFields.filter(field => field.id !== 'addClientAdmin')
      : visibleFields;

    return groupFieldsByLayout(updatedVisibleFields);
  }, [
    modalState.currentShareholder,
    modalState.activeTab,
    generateFieldsForType,
    contextHandlers,
  ]);
  const getTabsForCurrentShareholder = useCallback(() => {
    if (!modalState.currentShareholder) return [];

    const baseTabs = getTabsForShareholder(modalState.currentShareholder);

    if (!modalState.currentShareholder.isShareholderRole) {
      return baseTabs.filter((tab) => tab.id !== "shares");
    }

    return baseTabs;
  }, [modalState.currentShareholder, getTabsForShareholder]);



  const updateClientAdminDetails = (updatedShareholder: any) => {
    const capacity = field.userDetails?.capacity ?? [];

    const isDirector = capacity.includes("Director");
    const isBeneficialOwner = capacity.includes("BO");

    let relationship: "Director" | "Beneficial Owner" | "Shareholder" = "Shareholder";
    let isDirectorAndBo = false;

    if (isDirector && isBeneficialOwner) {
      relationship = "Director";
      isDirectorAndBo = true;
    } else if (isDirector) {
      relationship = "Director";
    } else if (isBeneficialOwner) {
      relationship = "Beneficial Owner";
    }

    const residency = field.userDetails?.residencyIdentification;

    let uniqueId: any;

    if (residency) {
      if (residency.singaporeResident === "yes" || residency?.nric?.nricNumber) {
        uniqueId = {
          citizenshipCheck: "yes",
          nric: {
            nricNumber: residency.nric?.nricNumber || "",
          }
        };
      } else {
        if (residency.employmentPass === "yes") {
          uniqueId = {
            citizenshipCheck: "no",
            employmentStatus: "yes",
            fin: residency.fin?.finNumber
              ? { finNumber: residency.fin.finNumber }
              : {},
          };
        }
        else if (residency.employmentPass === "no") {
          uniqueId = {
            citizenshipCheck: "no",
            employmentStatus: "no",
            passport: {
              passportNumber: residency.passport?.passportNumber || "",
            }

          }

        }
      }
    }


    updatedShareholder = {
      ...updatedShareholder,
      fullName: field.userDetails?.fullName,
      email: field.userDetails?.email,
      nationality: field.userDetails?.nationality,
      relationship,
      isDirectorAndBo,
      uniqueId: uniqueId || undefined,
    };
    return updatedShareholder
  }


  const updateCurrentShareholder = useCallback(
    (fieldId: string, value: any, bulkUpdate?: any, fieldValues?: any) => {
      if (!modalState.currentShareholder) return;
      console.log("inside shareholder values ", fieldId, value, field?.userDetails)

      let updatedShareholder = {
        ...modalState.currentShareholder,
        [fieldId]: value,
        ...(bulkUpdate && {
          ...bulkUpdate,
        }),
      };

      if (fieldId == 'email' && !updatedShareholder?.acraFetched) {
        console.log("inside shareholder", value?.toLowerCase(), field?.userDetails?.email, getEmailExist())
        if (value?.toLowerCase() == field?.userDetails?.email?.toLowerCase() && !getEmailExist()) {
          console.log("inside shareholder updating fields by checking")
          updatedShareholder = { ...updateClientAdminDetails(updatedShareholder), addClientAdmin: true }
        } else {
          console.log("inside shareholder updating fields by else")
          updatedShareholder = {
            ...updatedShareholder,
            addClientAdmin: false,
          };
        }

      }

      if (fieldId === 'addClientAdmin' && !updatedShareholder?.acraFetched) {
        if (value === true) {
          updatedShareholder = updateClientAdminDetails(updatedShareholder)
        }
        else {
          updatedShareholder = {
            ...updatedShareholder,
            fullName: "",
            email: "",
            nationality: "Singaporean",
            relationship: "Shareholder",
            isDirectorAndBo: false,
            uniqueId: {
              citizenshipCheck: "yes",
              nric: {
                nricNumber: "",
              }
            }
          }
        }
      }

      if (fieldId === "relationship" && value === "Beneficial Owner") {
        updatedShareholder = {
          ...updatedShareholder,
          isShareholderRole: true,
          isAutoShareholder: true,
        };
      }

      if (fieldId === "relationship" && value === "Corporate Shareholder") {
        updatedShareholder = {
          ...updatedShareholder,
          isShareholderRole: true,
          shareholderType: "corporate",
        };
      }

      if (fieldId === "relationship" && value === "Shareholder") {
        updatedShareholder = {
          ...updatedShareholder,
          isShareholderRole: true,
          isDirectorAndBo: false,
          isBoAndDirector: false,
        };
      }

      if (fieldValues?.checkValueUpdate) {
        const checkvalueUpdate = fieldValues?.checkValueUpdate;
        if (checkvalueUpdate?.updateFrom) {
          if (checkvalueUpdate?.checkIf === value) {
            const keyValue =
              modalState.currentShareholder?.[checkvalueUpdate?.updateFrom];
            updatedShareholder = {
              ...updatedShareholder,
              [checkvalueUpdate?.updateFields]: keyValue
                ? JSON.parse(JSON.stringify(keyValue))
                : null,
            };
          } else {
            updatedShareholder = {
              ...updatedShareholder,
              contactAddressDetails: null,
            };
          }
        }

        if (checkvalueUpdate?.checkFor) {
          if (
            modalState.currentShareholder?.[`${checkvalueUpdate?.checkFor}`] ==
            checkvalueUpdate?.checkIf
          ) {
            updatedShareholder = {
              ...updatedShareholder,
              [checkvalueUpdate?.updateFields]: value,
            };
          }
        }
      }

      if (fieldId.includes("IssueDate") || fieldId.includes("issueDate")) {
        const { updatedData, hasChanges } = validateAndClearDependentDates(
          fieldId,
          value,
          updatedShareholder,
          field
        );

        if (hasChanges) {
          updatedShareholder = updatedData;
        }
      }

      const newModalState = {
        ...modalState,
        currentShareholder: { ...updatedShareholder },
        lastUpdate: Date.now(),
      };
      setModalState(newModalState);

      saveShareholderData(true, newModalState.currentShareholder)
    },
    [modalState, validateAndClearDependentDates, field, getFieldsForType]
  );

  const saveShareholderData = useCallback(async (isFormChange: boolean = false, newCurrentShareholder?: any) => {
    const currentShareholder =
      newCurrentShareholder || modalState.currentShareholder;
    if (!currentShareholder) return;

    const completionStatus = getCompletionStatus(currentShareholder);

    let shareholdingDetails =
      currentShareholder.shareholdingDetails || [];

    shareholdingDetails = shareholdingDetails.map(
      (detail: ShareholdingDetail) => ({
        ...detail,
        noOfShares: Number(detail.noOfShares) || 0,
        issuedShareCapital:
          Number(
            detail.issuedShareCapital !== undefined
              ? detail.issuedShareCapital
              : detail.paidUpAmount
          ) || 0,
        paidUpShareCapital:
          Number(
            detail.paidUpShareCapital !== undefined
              ? detail.paidUpShareCapital
              : detail.paidUpAmount
          ) || 0,
      })
    );

    const totalShares = shareholdingDetails.reduce(
      (sum: number, detail: { noOfShares: number }) => sum + detail.noOfShares,
      0
    );
    const totalIssuedShareCapital = shareholdingDetails.reduce(
      (sum: number, detail: { issuedShareCapital: number }) =>
        sum + detail.issuedShareCapital,
      0
    );
    const totalPaidUpShareCapital = shareholdingDetails.reduce(
      (sum: number, detail: { paidUpShareCapital: number }) =>
        sum + detail.paidUpShareCapital,
      0
    );

    const updatedShareholder = {
      ...currentShareholder,
      shareholdingDetails,
      noOfShares: totalShares,
      issuedShareCapital: totalIssuedShareCapital,
      paidUpShareCapital: totalPaidUpShareCapital,
      paidUpAmount: totalPaidUpShareCapital,
      ...Object.keys(completionStatus.statusByType).reduce((acc, typeId) => {
        acc[`${typeId}Complete`] = completionStatus.statusByType[typeId];
        return acc;
      }, {} as any),
    };

    if (modalState.shareholderType) {
      updatedShareholder.shareholderType = modalState.shareholderType;
    }

    const updatedData = {
      ...mappedShareholderData,
      [updatedShareholder.id]: updatedShareholder,
    };

    const dataWithPercentages = calculateAndUpdateSharePercentages(updatedData);
    updateFormValue(field.id, Object.values(dataWithPercentages));

    if (
      modalState.isNewShareholder &&
      !selectedShareholders.includes(updatedShareholder.id)
    ) {
      setSelectedShareholders((prev) => [...prev, updatedShareholder.id]);
    }

    if (!isFormChange) {
      const availableTabs = getTabsForCurrentShareholder();
      const currentTabIndex = availableTabs.findIndex(
        (tab) => tab.id === modalState.activeTab
      );
      const nextTab = availableTabs[currentTabIndex + 1];

      if (updatedShareholder.isInActiveParty?.isInActiveConnectedParty) {
        closeModal();

      } else if (nextTab) {
        setModalState({ ...modalState, activeTab: nextTab.id });
      } else {
        closeModal();
      }
    }

    if (field?.auditEvents) {
      logEvent(`${currentStage}-${field?.auditEvents?.eventName}`, {
        fieldName:
          updatedShareholder?.fullName || updatedShareholder?.companyName,
        fieldId: updatedShareholder?.id,
        relationship: updatedShareholder?.relationship,
      });
    }

    const fetchedDirectorDetails =
      directorDetails?.filter(
        (director) => director.id === updatedShareholder.id
      ) || [];
    if (fetchedDirectorDetails?.length > 0) {
      const existingDetailsChanged = trackDirectorChanges(
        fetchedDirectorDetails[0],
        updatedShareholder
      );

      if (Object.keys(existingDetailsChanged).length > 0) {
        await logEvent("Onboarding-Update_Officer_Details", {
          ...existingDetailsChanged,
          id: updatedShareholder.id,
        });
      }
    }
  }, [
    modalState,
    getCompletionStatus,
    mappedShareholderData,
    calculateAndUpdateSharePercentages,
    updateFormValue,
    field.id,
    selectedShareholders,
    setSelectedShareholders,
    getTabsForCurrentShareholder,
    directorDetails,
    logEvent,
  ]);

  const closeModal = useCallback(() => {
    setModalState({
      isOpen: false,
      currentShareholder: null,
      activeTab: null,
      isNewShareholder: false,
      shareholderType: null,
    });
    // Clear errors when closing modal
    setApiError(null);
  }, []);

  const isCurrentModalDataValid = useCallback((): boolean => {
    if (!modalState.currentShareholder || !modalState.activeTab) return false;
    if (modalState?.currentShareholder?.isInActiveParty?.isInActiveConnectedParty && modalState.activeTab == 'personal') return true;
    return checkTypeCompletion(
      modalState.currentShareholder,
      modalState.activeTab,
      !shareholderTypes.find((t) => t.id === modalState.activeTab)
        ?.isShareDetails
    );
  }, [modalState, checkTypeCompletion, shareholderTypes]);
  console.log(modalState.currentShareholder, 'modalState.currentShareholdermodalState.currentShareholder')
  const hasTabErrors = useCallback(
    (tabId: string): boolean => {
      if (!modalState.currentShareholder) return false;
      console.log('Calling thisssss')
      return !checkTypeCompletion(
        modalState.currentShareholder,
        tabId,
        !shareholderTypes.find((t) => t.id === tabId)?.isShareDetails
      );
    },
    [modalState, checkTypeCompletion, shareholderTypes]
  );

  const constructDynamicSharesLogicDisplay = useCallback(
    (shareholderData: any) => {
      const aggregateShareholdingDetails = (shareholderData: any) => {
        const aggregatedMap = new Map();

        Object.values(shareholderData).forEach((shareholder: any) => {
          if (
            shareholder.shareholdingDetails &&
            Array.isArray(shareholder.shareholdingDetails) &&
            shareholder.isShareholderRole
          ) {
            shareholder.shareholdingDetails.forEach(
              (detail: ShareholdingDetail) => {
                const currency = detail.shareholdingCurrency || "Singapore Dollar";
                const shareClass = detail.shareholdingClass || "Ordinary";
                const key = `${currency}-${shareClass}`;

                if (aggregatedMap.has(key)) {
                  const existing = aggregatedMap.get(key);
                  existing.totalShares +=
                    parseInt(String(detail.noOfShares)) || 0;
                  existing.issuedShareCapital +=
                    parseFloat(
                      String(
                        detail.issuedShareCapital !== undefined
                          ? detail.issuedShareCapital
                          : detail.paidUpAmount
                      )
                    ) || 0;
                  existing.paidUpShareCapital +=
                    parseFloat(
                      String(
                        detail.paidUpShareCapital !== undefined
                          ? detail.paidUpShareCapital
                          : detail.paidUpAmount
                      )
                    ) || 0;
                } else {
                  aggregatedMap.set(key, {
                    currency,
                    shareClass,
                    totalShares: parseInt(String(detail.noOfShares)) || 0,
                    issuedShareCapital:
                      parseFloat(
                        String(
                          detail.issuedShareCapital !== undefined
                            ? detail.issuedShareCapital
                            : detail.paidUpAmount
                        )
                      ) || 0,
                    paidUpShareCapital:
                      parseFloat(
                        String(
                          detail.paidUpShareCapital !== undefined
                            ? detail.paidUpShareCapital
                            : detail.paidUpAmount
                        )
                      ) || 0,
                    hideEdit: true,
                    isNewShareholder: false,
                  });
                }
              }
            );
          }
        });

        return Array.from(aggregatedMap.values());
      };

      const aggregatedValues = aggregateShareholdingDetails(shareholderData);
      const valueArray = aggregatedValues.length > 0 ? aggregatedValues : [];
      console.log("[constructDynamicSharesLogicDisplay] valueArray", valueArray);
      console.log("[constructDynamicSharesLogicDisplay] shareholderData", shareholderData);

      return {
        id: "paidUpCapital",
        hidetotal: true,
        type: "array",
        label: "Total Shares",
        hideAddNew: true,
        ctaText: "Add",
        required: true,
        itemFields: [
          {
            id: "currency",
            type: "select",
            label: "Currency",
            layout: "row",
            options: "api:fetch-countries?currency=true",
            defaultValue: "Singapore Dollar",
            placeholder: "Select currency",
            required: true,
          },
          {
            id: "shareClass",
            type: "select",
            layout: "row",
            options: [
              { value: "Ordinary", label: "Ordinary" },
              { value: "Preference", label: "Preference" },
            ],
            label: "Share Class",
            placeholder: "Enter Share Class",
            required: true,
          },
          {
            id: "totalShares",
            type: "number",
            layout: "row",
            label: "Total Shares",
            className: "text-right",
            placeholder: "Enter Total Shares",
            required: true,
          },
          {
            id: "issuedShareCapital",
            type: "number",
            layout: "row",
            className: "text-right",
            label: "Total Issued Share Capital",
            placeholder: "Enter Total Issued Share Capital",
            required: true,
          },
          {
            id: "paidUpShareCapital",
            type: "number",
            layout: "row",
            className: "text-right",
            label: "Total Paid-Up Share Capital",
            placeholder: "Enter Total Paid-Up Share Capital",
            required: true,
          },
        ],
        value: valueArray,
      };
    },
    []
  );

  const constructSharesLogicDisplay = useMemo(() => {
    return constructDynamicSharesLogicDisplay(mappedShareholderData);
  }, [mappedShareholderData, constructDynamicSharesLogicDisplay]);

  // New function to handle data update after confirmation
  const applyDataUpdate = useCallback(() => {
    if (!confirmationState.updatedData) return;

    const updatedData = confirmationState.updatedData;
    // Update the modal state with the merged data
    setModalState({
      ...modalState,
      currentShareholder: updatedData,
    });

    // Also save to form data
    const updatedShareholderData = {
      ...mappedShareholderData,
      [updatedData.id]: updatedData,
    };

    const dataWithPercentages = calculateAndUpdateSharePercentages(updatedShareholderData);
    updateFormValue(field.id, Object.values(dataWithPercentages));


    // Close confirmation modal
    setConfirmationState({
      isOpen: false,
      updatedData: null,
      previousData: null,
    });
  }, [confirmationState, modalState, mappedShareholderData, calculateAndUpdateSharePercentages, updateFormValue, field.id]);

  // Function to cancel the update and revert
  const cancelDataUpdate = useCallback(() => {
    // Simply close the confirmation dialog without applying changes
    setConfirmationState({
      isOpen: false,
      updatedData: null,
      previousData: null,
    });
  }, []);

  // UPDATED: Enhanced handleSuccessCallback with proper error handling
  const handleSuccessCallback = async (action: string, id: string, value: any) => {
    if (id === 'email') {
      try {
        // Clear any previous errors
        setApiError(null);
        setIsLoadingData(true);

        const emailValue = await encryptValue(value?.toLowerCase());
        let apiBaseUrl = window.location.origin;

        if (apiBaseUrl.includes('localhost') && apiBaseUrl.startsWith('https')) {
          apiBaseUrl = apiBaseUrl.replace('https://', 'http://');
        }

        const url = `${apiBaseUrl}/api${action}?uniqueId=${emailValue}&jurisdiction=${currentJurisdiction}&instanceId=${instanceId}`;

        const response = await fetch(url, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
          redirect: 'manual'
        });

        // Check if response is OK
        if (!response.ok) {
          throw new Error(`API request failed with status ${response.status}`);
        }

        const data = await response.json();

        if (data?.success) {
          const userData = data?.result;
          const currentShareholder = modalState.currentShareholder;

          let updatedData: any = {};

          if (currentShareholder?.acraFetched && currentShareholder?.acraFetchedFields) {
            const acraFetchedFields = currentShareholder.acraFetchedFields;
            updatedData = { ...currentShareholder };

            const mergeFields = (source: any, target: any, prefix: string = '') => {
              Object.keys(source).forEach(key => {
                const fullPath = prefix ? `${prefix}.${key}` : key;
                const value = source[key];

                const isAcraField = acraFetchedFields.includes(fullPath);

                if (!isAcraField) {
                  if (value && typeof value === 'object' && !Array.isArray(value)) {
                    if (!target[key]) target[key] = {};
                    mergeFields(value, target[key], fullPath);
                  } else {
                    target[key] = value;
                  }
                }
              });
            };

            mergeFields(userData, updatedData);

            updatedData.id = currentShareholder.id;
            updatedData.acraFetched = currentShareholder.acraFetched;
            updatedData.acraFetchedFields = currentShareholder.acraFetchedFields;
            updatedData.shareholdingDetails = currentShareholder.shareholdingDetails;

          } else {
            updatedData = {
              ...userData,
              id: currentShareholder?.id || userData.id,
              ...(currentShareholder?.relationship && {
                relationship: currentShareholder.relationship
              }),
              ...(currentShareholder?.isShareholderRole !== undefined && {
                isShareholderRole: currentShareholder.isShareholderRole
              }),
              ...(currentShareholder?.isNewShareholder !== undefined && {
                isNewShareholder: currentShareholder.isNewShareholder
              }),
              shareholdingDetails: currentShareholder.shareholdingDetails
            };
          }
          updatedData = {
            ...updatedData,
            existingUserFetch: true
          }
          // Show confirmation modal
          setConfirmationState({
            isOpen: true,
            updatedData: updatedData,
            previousData: currentShareholder,
          });
        } else {
          // Handle case where success is false
          const errorMessage = data?.message || data?.error || 'Failed to fetch data from InCorp';
          setApiError('No record found for the provided email.');
          console.error('API Error:', errorMessage);
        }
      } catch (err) {
        console.error('Error in handleSuccessCallback:', err);

        setApiError('No record found for the provided email.');
      } finally {
        setIsLoadingData(false);
      }
    }
  };
  console.log(getTabsForCurrentShareholder(), 'getTabsForCurrentShareholder()getTabsForCurrentShareholder()')
  // Render
  return (
    <div className="">
      <StakeholderInfo
        title={field?.label}
        ctaText={field?.ctaText || "Add"}
        notFoundText={field?.notFoundText || "Not Found"}
        stakeHolderInfoList={tableData}
        tableHeader={TABLE_HEADERS}
        cardColumns={1}
        addNewClick={showShareholderTypeModal}
        useCardLayout={true}
        total=""
        {...(constructSharesLogicDisplay?.value?.length > 0 && {
          customComponent: (
            <ArrayField field={constructSharesLogicDisplay as any} />
          ),
        })}
        hideAddNew={false}
        hideTitle={true}
        handleEdit={handleTableEdit}
        handleDelete={handleTableDelete}
        totalText=""
        hideBorder={true}
        disabled={false}
        error={error}
      />

      {/* Dynamic Shareholder Type Selection Modal */}
      <CustomModal
        show={shareholderTypeModal}
        onClose={() => setShareholderTypeModal(false)}
      >
        <div className="h-full flex flex-col mx-4 bg-white rounded-sm">
          <ModalHeader
            title="Select Type of Connected Party​"
            onClose={() => setShareholderTypeModal(false)}
          />

          <div className="flex-1 px-6 py-4">
            <div className="space-y-4">
              <div className="flex max-md:flex-col gap-4">
                {shareholderEntityTypes.map((entityType) => {
                  const IconComponent = getIconComponent(entityType.icon);

                  return (
                    <button
                      key={entityType.id}
                      onClick={() =>
                        handleShareholderTypeSelection(entityType.id)
                      }
                      className="w-full p-4 border-2 border-gray-200 rounded-lg hover:border-blue-500 hover:bg-blue-50 transition-colors text-left"
                    >
                      <div className="flex min-w-40 justify-center items-start space-x-1">
                        <div className="text-center">
                          <h3 className="font-medium text-gray-900 text-base text-center">
                            {entityType.name}
                          </h3>
                          {entityType.description && (
                            <p className="text-xs text-gray-600">
                              {entityType.description}
                            </p>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </CustomModal>

      {/* Delete Confirmation Modal */}
      <DeleteConfirmation
        isOpen={deleteState.isOpen}
        onDelete={confirmDelete}
        onCancel={() =>
          setDeleteState({ isOpen: false, shareholderToDelete: null })
        }
        text="Are you sure you want to delete this shareholder? This action cannot be undone."
      />

      {/* Enhanced Shareholder Details Modal */}
      <CustomModal show={modalState.isOpen} onClose={closeModal}>
        <div className="bg-white h-[100vh] w-[100vw] md:w-[70vw] lg:w-[60vw] md:h-[85vh] flex flex-col">
          <ModalHeader
            title={`${modalState.currentShareholder?.fullName ||
              modalState.currentShareholder?.companyName ||
              modalState.currentShareholder?.name ||
              (modalState.currentShareholder?.relationship == "Director"
                ? "Director"
                : modalState.currentShareholder?.relationship ==
                  "Beneficial Owner"
                  ? "Beneficial Owner"
                  : "Shareholder")
              } Details`}
            onClose={closeModal}
          />

          <TabNavigation
            activeTab={modalState.activeTab}
            tabs={getTabsForCurrentShareholder().map((tab) => ({
              ...tab,
              icon: getIconComponent(tab.icon),
              hasError: modalState.currentShareholder?.isInActiveParty?.isInActiveConnectedParty && modalState.activeTab == 'personal' ? false : hasTabErrors(tab.id),
            }))}
            onTabChange={(tabId) => {
              setModalState({
                ...modalState,
                activeTab: tabId,
              })
            }
            }
          />

          <div className="flex-1 overflow-auto py-8 px-4 md:py-8 md:px-6">
            {/* Show Loading Indicator */}
            {isLoadingData && (
              <div className="mb-4 p-4 bg-blue-50 border border-blue-200 rounded-md">
                <div className="flex items-center">
                  <div className="animate-spin h-5 w-5 border-2 border-blue-500 border-t-transparent rounded-full mr-3"></div>
                  <p className="text-sm text-blue-800">Fetching data from InCorp...</p>
                </div>
              </div>
            )}

            {/* Show API Error if exists */}
            {apiError && (
              <div className="mb-6 p-3 bg-red-50 border border-red-200 rounded-md">
                <div className="flex items-center justify-center">
                  <div className="flex-shrink-0">
                    <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <div className="ml-3 flex-1">
                    <p className="text-sm text-red-800">{apiError}</p>
                  </div>
                  <div className="ml-auto pl-3">
                    <button
                      onClick={() => setApiError(null)}
                      className="inline-flex text-red-400 hover:text-red-600 focus:outline-none"
                      aria-label="Dismiss error"
                    >
                      <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-8">
              {getCurrentTabFields().map((group, index) => (
                <FieldGroup
                  key={`group-${index}`}
                  group={group}
                  contextHandlers={contextHandlers}
                  hasDealOwnerLoggedIn={hasDealOwnerLoggedIn}
                  handleSuccessCallback={handleSuccessCallback}
                  envKeys={envKeys} // Pass contextHandlers to FieldGroup
                  mappedShareholderData={mappedShareholderData}
                  modalState={modalState}
                  userDetails={field.userDetails}
                />
              ))}
            </div>
          </div>

          <ModalFooter
            onCancel={closeModal}
            onSave={saveShareholderData}
            isSaveDisabled={!isCurrentModalDataValid()}
            saveText={(() => {
              const availableTabs = getTabsForCurrentShareholder();
              const currentTabIndex = availableTabs.findIndex(
                (tab) => tab.id === modalState.activeTab
              );
              const isLastTab = currentTabIndex === availableTabs.length - 1;
              return isLastTab ? "Save Details" : "Next";
            })()}
          />
        </div>
      </CustomModal>

      {/* Data Update Confirmation Modal */}
      <CustomModal
        show={confirmationState.isOpen}
        onClose={cancelDataUpdate}
      >
        <div className="bg-white rounded-lg p-6 max-w-md mx-auto">
          <div className="mb-4">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              Found a Match
            </h3>
            <p className="text-gray-600">
              Are you ok to use the data from InCorp?
            </p>
          </div>

          <div className="flex justify-end gap-3 mt-6">
            <Button
              onClick={cancelDataUpdate}
              variant="outline"
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            >
              Cancel
            </Button>
            <Button
              onClick={applyDataUpdate}
              className="px-4 py-2 text-sm font-medium text-white border border-transparent rounded-md "
            >
              Proceed
            </Button>
          </div>
        </div>
      </CustomModal>
    </div>
  );
};

export default ShareholderScreen;
