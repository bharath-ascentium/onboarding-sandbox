/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, {
  createContext,
  useState,
  useContext,
  useEffect,
  ReactNode,
} from "react";
import { useWorkflow } from "./WorkflowContext";
import {
  constructAcraRecordsData,
  extractFlatFormData,
} from "../utils/workflowUtils";
import { toast } from "sonner";
import {
  FormContextType,
  generateGUID,
  normalizeValue,
  Triggers,
} from "@incorp-inc/commons-package";
import { LoggerFunctions } from "../hooks/useWorkflowHooks";
import { COMPANY_CHECK_KEYS, defaultValueFields } from "../utils/constants";
import { encryptValue } from "../utils/serverFunctionUtils";
import { fetchCompanyNameCheck, CompanyNameCheckResult } from "../utils/companyNameCheck";
import { mergeSavedFormData } from "../utils/mergeSavedFormData";

function sanitizePayload(data: any): any {
  if (
    data instanceof File ||
    data instanceof FileList ||
    (data && typeof data === "object" &&
      (data.constructor?.name === "FileList" || data.constructor?.name === "File"))
  ) return undefined;
  // if (data instanceof Date) return data.toISOString();
  if (typeof data === "string") {
    if (data.startsWith("http://") || data.startsWith("https://")) {
      return "__enc__" + btoa(encodeURIComponent(data));
    }
    return data;
  }
  if (Array.isArray(data)) return data.map(sanitizePayload).filter((v) => v !== undefined);
  if (data !== null && typeof data === "object") {
    const isDoc =
      typeof data.id === "string" &&
      data.id.includes("/") &&
      typeof data.name === "string" &&
      typeof data.type === "string" &&
      typeof data.uploadedAt === "string";
    const result: any = {};
    for (const [k, v] of Object.entries(data)) {
      if (k === "url" && isDoc) continue;
      const sanitized = sanitizePayload(v);
      if (sanitized !== undefined) result[k] = sanitized;
    }
    return result;
  }
  return data;
}

// Create the form context with default values
export const FormContext = createContext<FormContextType>({
  isDirty: {},
  isSubmitting: false,
  updateFormValue: () => { },
  validateField: async () => null,
  validateScreen: async () => false,
  saveFormData: async () => false,
  getFormDataForStep: () => ({}),
  clearErrors: () => { },
  resetFormData: () => { },
  setIsSubmitting: () => { },
  handleRegexCallBack: () => { },
  ctaLoader: false,
  disableIds: {},
  updateFileUpload: () => { },
});

/**
 * FormProvider component for managing form state across the workflow
 * @param {Object} props - Component props
 * @param {ReactNode} props.children - Child components
 * @returns {JSX.Element} FormProvider component
 */
export const FormProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const {
    currentJurisdiction,
    workflowDefinition,
    currentStep,
    currentScreen,
    instanceId,
    workflowVersion,
    lastAccessedScreen,
    lastAccessedStep,
    stageCompleted,
    formFieldIds,
    currentStage,
    emailId,
    formData,
    emailTemplateId,
    setFormData,
    userName,
    cssicEmail,
    firstStage,
    errors,
    onboardingType,
    setErrors,
    uniqueId,
    checkTerms,
    setCompletedAcraAttempts,
    completedAcraAttempts,
    showAcraConfirmationDetails,
    setShowAcraConfirmationDetails,
    apiVersion,
    dealName,
    envKeys,
    authToken,
    setShowUenResultsModal,
    setUenCtaResults,
    hasDealOwnerLoggedIn,
    setUenCtaLoading,
    companyNameCheckRef
  } = useWorkflow();
  const { logEvent } = LoggerFunctions();
  const [inputLoaderIds, setInputLoaderIds] =
    useState<Record<string, boolean>>();
  const [isDirty, setIsDirty] = useState<Record<string, boolean>>({});
  const [disableIds, setDisableIds] = useState<Record<string, boolean>>();
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [showWafError, setShowWafError] = useState<boolean>(false);
  // const [lastSaved, setLastSaved] = useState<Date | null>(null);
  // Auto-save form data when it changes
  useEffect(() => {
    const autoSave = async () => {
      if (
        workflowDefinition?.settings?.saveProgressAutomatically &&
        Object.keys(isDirty).length > 0
      ) {
        await saveFormData();
        // Edits made while saving still need their own save
        setIsDirty((prev) => (prev === isDirty ? {} : prev));
        // setLastSaved(new Date());
      }
    };

    // Use the interval from workflow settings or default to 30 seconds
    const interval = workflowDefinition?.settings?.saveProgressInterval || 1;
    const timer = setTimeout(autoSave, interval * 1000);

    return () => clearTimeout(timer);
  }, [formData, isDirty, workflowDefinition?.settings]);

  // Load saved form data when instance ID changes
  useEffect(() => {
    const loadSavedFormData = async () => {
      if (!instanceId) return;

      try {
        const response = await fetch(
          `/api/${apiVersion}/form-data/${instanceId}?jurisdiction=${currentJurisdiction}`
        );
        if (response.ok) {
          const data = await response.json();

          // If data is in structured format, extract flat form data
          if (data && typeof data === "object" && data.steps) {
            const flatData = extractFlatFormData(data);
            const syncedData = syncClientAdminState(flatData);
            setFormData(syncedData);
          } else {
            // Already flat data
            const syncedData = syncClientAdminState(data);
            setFormData(syncedData);
          }
        } else {
          console.error("Failed to load form data:", response.status);
        }
      } catch (error) {
        console.error("Error loading saved form data:", error);
      }
    };

    loadSavedFormData();
  }, [instanceId]);

  // useEffect(() => {
  //   if (stageCompleted) sendSubmissionEmail();
  // }, [stageCompleted]);

  /**
   * Get current screen fields from workflow definition
   * @returns {Array} Array of field objects for the current screen
   */
  const getCurrentScreenFields = () => {
    if (!workflowDefinition || !currentStep || !currentScreen) return [];

    const step = workflowDefinition.steps.find((s) => s.id === currentStep);
    if (!step) return [];

    const screen = step.screens.find((s) => s.id === currentScreen);
    if (!screen) return [];

    return screen.formFields || [];
  };
  const syncClientAdminState = (formData: any) => {
    // const { agentEmail, officerDetails = [] } = formData;

    // let foundClientAdmin = false;

    // const updatedOfficerDetails = officerDetails.map((officer: any) => {
    //   if (officer.email === agentEmail) {
    //     foundClientAdmin = true;

    //     // ensure isClientAdmin exists
    //     if (!officer.isClientAdmin) {
    //       return {
    //         ...officer,
    //         isClientAdmin: true,
    //       };
    //     }
    //   }
    //   return officer;
    // });

    // return {
    //   ...formData,
    //   addClientAdmin: foundClientAdmin,
    //   officerDetails: updatedOfficerDetails,
    // };
    return formData
  }

  /**
   * Update a single form value
   * @param {string} fieldId - ID of the field to update
   * @param {any} value - New value for the field
   */
  const updateFormValue = async (
    fieldId: string,
    value: any,
    bulkUpdate?: any,
    saveData?: boolean,
    triggers?: Triggers[],
    defaultValueUpdate?: boolean
  ) => {

    if (defaultValueUpdate && defaultValueFields?.includes(fieldId)) {
      try {
        const response = await fetch(
          `/api/${apiVersion}/form-data/${instanceId}?jurisdiction=${currentJurisdiction}`
        );
        if (!response.ok) {
          throw new Error("Failed to fetch existing form data");
        }
        const data = await response.json();
        if (data?.[fieldId]) {
          return
        };
      } catch (error) {
        console.error("Error loading saved form data:", error);
      }
    }

    let updatedValue = {
      [fieldId]: value,
      ...(bulkUpdate && { ...bulkUpdate }),
    };

    // Handle multiple triggers
    const triggerArray = Array.isArray(triggers) ? triggers : [triggers];

    triggerArray.forEach(async (trigger) => {
      if (trigger && trigger?.targetField) {
        const normalizedValue = normalizeValue(value);
        const normalizedUpdateWhen = normalizeValue(trigger?.updateWhen);
        if (
          typeof normalizedUpdateWhen === "string" &&
          normalizedUpdateWhen.includes("!")
        ) {
          if (normalizedValue !== normalizedUpdateWhen?.replace("!", "")) {
            updatedValue = {
              ...updatedValue,
              [trigger?.targetField]: trigger?.updatedValue,
            };
          }
        }

        if (trigger?.dependsOn) {
          const dependsOnValue = formData?.[trigger?.dependsOn];
          const normalizedDependsOnValue = normalizeValue(dependsOnValue);

          // Use normalized values for comparison
          if (normalizedDependsOnValue === normalizedUpdateWhen) {
            updatedValue = {
              ...updatedValue,
              [trigger?.targetField]: trigger?.formDataValue
                ? fieldId === trigger?.updatedValue
                  ? value
                  : formData?.[trigger?.updatedValue]
                : trigger?.updatedValue,
            };
          }
        }


        if (
          normalizedValue === normalizedUpdateWhen ||
          normalizedUpdateWhen === "any"
        ) {
          if (trigger?.targetField == "error") {
            setErrors({
              ...errors,
              [`${trigger?.updateKey}`]: trigger?.updatedValue,
            });
          }
          // Handle callFunction trigger
          if (trigger?.callFunction === "fetchAcraData" && trigger?.passValue) {
            const passValueField = trigger.passValue;
            const passValueData = formData[passValueField];

            if (passValueData) {
              try {

                handleRegexCallBack(passValueField, passValueData, {
                  [fieldId]: value,
                });
                // }
              } catch (error) {
                console.error("Error fetching ACRA data:", error);
              }

              // If return is true, exit the function early
              if (trigger?.return === true) {
                return;
              }
            }
          }
          else if (trigger?.callFunction === "toggleClientAdmin") {
            console.log("target this is inside the addClientAdmin trigger", value)
            setFormData((prev: any) => {
              const currentList = prev?.[trigger.targetField] || [];
              const exists = currentList.some(
                (item: any) => item.email === prev.agentEmail
              );

              const updatedList = (value && !exists)
                ? [
                  // ADD when true
                  ...currentList,
                  {
                    id: generateGUID(32),
                    fullName: prev.agentFullName,
                    email: prev.agentEmail,
                    nationality: prev.agentNationality,
                    isClientAdmin: true,
                  }
                ]
                : currentList.filter(
                  // REMOVE when false
                  (item: any) => !item.isClientAdmin
                );

              const updated = {
                ...prev,
                [fieldId]: value,
                [trigger.targetField]: updatedList,
              };

              saveFormData(updated);
              return updated;
            });
          }

          // Handle regular updatedValue trigger
          if (trigger?.updatedValue !== undefined) {
            // Check if targetField exists in formData and has length > 0 for array operations
            if (formData?.[trigger?.targetField]?.length > 0) {
              let emptyValues = {};
              if (Array.isArray(formData?.[trigger?.targetField])) {
                emptyValues = formData?.[trigger?.targetField]?.reduce(
                  (acc: any, field: any) => ({
                    ...acc,
                    [field]: "",
                  }),
                  {}
                );
              }
              updatedValue = {
                ...updatedValue,
                ...emptyValues,
                [trigger?.targetField]: trigger?.updatedValue,
              };
            } else if ((trigger as any)?.formDataValue) {
              updatedValue = {
                ...updatedValue,
                [trigger?.targetField]: formData?.[trigger?.updatedValue],
              };
            } else {
              // Direct update for non-array fields or empty arrays
              updatedValue = {
                ...updatedValue,
                [trigger?.targetField]: trigger?.updatedValue,
              };
            }
          }
        }
      }
    });
    // Rest of your existing logic...
    setFormData((prev: any) => ({
      ...prev,
      ...updatedValue,
      ...((fieldId === "uen" && prev?.incorporationType === "existing")
        ? {
          [COMPANY_CHECK_KEYS.checkStatus]: null,
          [COMPANY_CHECK_KEYS.bmStatus]: null,
          [COMPANY_CHECK_KEYS.cmsStatus]: null,
        }
        : {}),
    }));

    setIsDirty((prev) => ({
      ...prev,
      [fieldId]: true,
    }));

    // if (
    //   fieldId === "uen" &&
    //   !value &&
    //   workflowDefinition?.acraAttemptLimit &&
    //   completedAcraAttempts >= workflowDefinition?.acraAttemptLimit &&
    //   formData?.acraFetchedValues?.length > 0
    // ) {
    //   setShowAcraConfirmationDetails(true);
    // }

    if (saveData) {
      const additionalData = {
        ...formData,
        ...updatedValue,
      };
      saveFormData(additionalData);
    }

    if (errors[fieldId]) {
      setErrors((prev: any) => {
        const newErrors = { ...prev };
        delete newErrors[fieldId];
        return newErrors;
      });
    }
  };
  const handleRegexCallBack = async (
    id: string,
    value: string,
    formFieldUpdates = {}
  ) => {
    setInputLoaderIds({ ...inputLoaderIds, [id]: true });

    try {
      if (id === "uen") {
        // ── 0. Respect ACRA attempt limit ──────────────────────────────────────
        if (
          workflowDefinition?.acraAttemptLimit &&
          completedAcraAttempts >= workflowDefinition?.acraAttemptLimit
        ) {
          return;
        }

        setDisableIds({ ...disableIds, [id]: true });

        // ── 1. Fetch ACRA data ────────────────────────────────────────────────
        console.log("Calling ACRA API with UEN:", value);
        const response = await fetch(
          `/api/${apiVersion}/fetch-company-details?uen=${value}&instanceId=${instanceId}`
        );
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        const data = await response.json();

        if (data?.result?.acraFetchedValues?.length > 0) {
          // ── 2. ACRA fetch succeeded – build merged form data ────────────────
          const mergedFormData = {
            ...formData,
            ...data?.result,
            ...formFieldUpdates,
            acraRecordData: constructAcraRecordsData(
              formData?.acraRecordData || [],
              data?.acraFetchedData
            ),
          };

          const syncedData = syncClientAdminState(mergedFormData);
          setFormData(syncedData);
          saveFormData(syncedData);
          setErrors({});

          try {
            await logEvent(
              `Fetch_UEN-UEN_From_${data?.acraFetchedData?.fetchedFrom}`,
              { ...data?.acraFetchedData }
            );
          } catch (_) {
            // swallow logger errors
          }

          // ── 3. CMS check for existing-company flow ──────────────────────────
          // Only run when incorporationType is "existing" (i.e. this is a
          // take-over / existing company onboarding, NOT a new incorporation).
          // For new incorporation the CMS check is triggered by TextArrayField
          // via the "Check Availability" CTA, not here.
          const incorporationType =
            syncedData?.incorporationType ?? formData?.incorporationType;

          if (incorporationType === "existing" && hasDealOwnerLoggedIn) {
            const companyName =
              data?.result?.entityName ?? syncedData?.entityName;
            const jurisdiction = currentJurisdiction?.toUpperCase() ?? "SG";

            if (companyName) {
              const authToken = {
                "x-api-key": envKeys?.cmsApiKey,
                timeStamp: Date.now()
              }
              const encryptedAuthToken = await encryptValue(authToken)
              try {
                const cmsUrl =
                  `/api/${apiVersion}/cms` +
                  `?companyName=${encodeURIComponent(companyName)}` +
                  `&jurisdiction=${encodeURIComponent(jurisdiction)}` +
                  `&uen=${encodeURIComponent(value ?? "")}` +   // value = the UEN
                  `&incorpType=existing`;

                const cmsResponse = await fetch(cmsUrl, {
                  method: "GET",
                  headers: { "Content-Type": "application/json", 'auth_token': encryptedAuthToken },
                });

                // Parse structured response even on 409
                const cmsData =
                  cmsResponse.ok || cmsResponse.status === 409 || cmsResponse.status === 206
                    ? await cmsResponse.json().catch(() => null)
                    : null;

                const bmStatus: string = cmsData?.bm_status ?? "error";
                const cmsStatus: string = cmsData?.cms_status ?? "error";
                if (cmsStatus === "error" && cmsData?.cms_error) {
                  console.warn("[FormContext] CMS check failed:", cmsData.cms_error);
                }
                const cmsResults: any[] = cmsData?.results ?? [];

                const baseUpdate = {
                  [COMPANY_CHECK_KEYS.checkStatus]: "checked",
                  [COMPANY_CHECK_KEYS.bmStatus]: bmStatus,
                  [COMPANY_CHECK_KEYS.cmsStatus]: cmsStatus,
                };

                // ── Case 1: BM not_available — UEN/company name already registered ───────
                if (bmStatus === "not_available") {
                  toast.error(
                    "This UEN is already registered in our system. " +
                    "Please verify the UEN and try again."
                  );

                  const clearedData = { ...syncedData, ...baseUpdate };
                  setFormData(clearedData);
                  saveFormData(clearedData);

                  // Error on the UEN field (id === "uen")
                  setErrors((prev: any) => ({
                    ...prev,
                    [id]: "This UEN is already registered. Please verify and try a different UEN.",
                  }));

                  return; // stop — don't proceed with ACRA data
                }

                // ── Case 2: CMS match — UEN exists in our database ──────────────────────
                if (cmsStatus === "exact_match" || cmsStatus === "partial_match") {
                  const clearedData = { ...syncedData, ...baseUpdate };
                  setFormData(clearedData);
                  saveFormData(clearedData);
                  return;
                }

                // ── Case 3: BM available + CMS no_match — UEN is clean, proceed ─────────
                const updateData = { ...syncedData, ...baseUpdate };
                setFormData(updateData);
                saveFormData(updateData);

                // Clear any previous UEN error
                setErrors((prev: any) => {
                  const next = { ...prev };
                  delete next[id];
                  return next;
                });

              } catch (cmsErr) {
                console.error("CMS match check failed:", cmsErr);

                // Non-fatal — write error status but don't block
                const errorUpdate = {
                  ...syncedData,
                  [COMPANY_CHECK_KEYS.checkStatus]: "checked",
                  [COMPANY_CHECK_KEYS.bmStatus]: "error",
                  [COMPANY_CHECK_KEYS.cmsStatus]: "error",
                };
                setFormData(errorUpdate);
              }
            }
          }
          // ── End CMS check ───────────────────────────────────────────────────
        } else {
          // ACRA returned no data
          setErrors({
            ...errors,
            [id]:
              "Unable to fetch company details. Please check the UEN or enter details manually.",
          });

          try {
            await logEvent("Fetch_UEN-UEN_Not_Available", {
              ...data?.acraFetchedData,
            });
          } catch (_) { }

          let emptyValues = {};
          if (Array.isArray(formData?.acraFetchedValues)) {
            emptyValues = formData.acraFetchedValues.reduce(
              (acc: any, field: any) => ({ ...acc, [field]: "" }),
              {}
            );
          }
          setFormData({
            ...formData,
            acraFetchedValues: [],
            ...formFieldUpdates,
            ...emptyValues,
            ...(data?.attempts &&
              workflowDefinition?.acraAttemptLimit &&
              data.attempts >= workflowDefinition.acraAttemptLimit && {
              acraFetchedKeys: false,
            }),
            [id]: value,
          });
        }

        // ── 5. Track attempt count ──────────────────────────────────────────
        if (data?.attempts) {
          setCompletedAcraAttempts(data.attempts);
          if (
            workflowDefinition?.acraAttemptLimit &&
            data.attempts >= workflowDefinition.acraAttemptLimit &&
            data?.result?.acraFetchedValues?.length > 0
          ) {
            setShowAcraConfirmationDetails(true);
          }
        }
      }
    } catch (error: { attempts?: number } | any) {
      if (error?.attempts) {
        setCompletedAcraAttempts(error.attempts);
      }
      setErrors({
        ...errors,
        [id]:
          "Unable to fetch company details. Please check the UEN or enter details manually.",
      });
      try {
        await logEvent("Fetch_UEN-UEN_Not_Available", { [id]: value });
      } catch (_) { }

      let emptyValues = {};
      if (Array.isArray(formData?.acraFetchedValues)) {
        emptyValues = formData.acraFetchedValues.reduce(
          (acc: any, field: any) => ({ ...acc, [field]: "" }),
          {}
        );
      }
      setFormData({
        ...formData,
        acraFetchedValues: [],
        ...formFieldUpdates,
        ...emptyValues,
        ...(error?.attempts &&
          workflowDefinition?.acraAttemptLimit &&
          error.attempts >= workflowDefinition.acraAttemptLimit && {
          acraFetchedKeys: false,
        }),
        [id]: value,
      });
    } finally {
      setDisableIds({ ...disableIds, [id]: false });
      setInputLoaderIds({ ...inputLoaderIds, [id]: false });
    }
  };
  /**
   * Validate a specific field
   * @param {string} fieldId - ID of the field to validate
   * @param {any} value - Value to validate
   * @returns {Promise<any>} Validation errors or null
   */
  const validateField = async (fieldId: string, value: any) => {
    // Get field metadata from workflow definition
    const fields = getCurrentScreenFields();

    const fieldMetadata = fields.find((field) => field.id === fieldId);
    if (!fieldMetadata) return null;

    const validations = fieldMetadata.validations || [];

    // Skip validation if no rules defined
    if (!validations.length) {
      setErrors((prev: any) => {
        const newErrors = { ...prev };
        delete newErrors[fieldId];
        return newErrors;
      });
      return null;
    }

    try {
      // Call validation API
      const response = await fetch(`/api/${apiVersion}/validate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          jurisdiction: currentJurisdiction,
          fieldId,
          value,
          validations,
          metadata: fieldMetadata,
        }),
      });

      const result = await response.json();

      // Update errors state
      setErrors((prev: any) => ({
        ...prev,
        [fieldId]: result.errors,
      }));

      return result.errors;
    } catch (error) {
      console.error("Validation error:", error);

      // Handle client-side validation if API fails
      // This is a simplified validation approach
      const fieldErrors = [];

      if (validations.includes("required") && !value) {
        fieldErrors.push("This field is required");
      }

      for (const validation of validations) {
        if (validation.startsWith("minLength:")) {
          const minLength = parseInt(validation.split(":")[1]);
          if (value && value.length < minLength) {
            fieldErrors.push(`Must be at least ${minLength} characters`);
          }
        } else if (validation.startsWith("maxLength:")) {
          const maxLength = parseInt(validation.split(":")[1]);
          if (value && value.length > maxLength) {
            fieldErrors.push(`Must be no more than ${maxLength} characters`);
          }
        }
      }

      const fieldErrorResult = fieldErrors.length > 0 ? fieldErrors : null;

      setErrors((prev: any) => ({
        ...prev,
        [fieldId]: fieldErrorResult,
      }));

      return fieldErrorResult;
    }
  };

  /**
   * Validate all fields on the current screen
   * @returns {Promise<boolean>} Whether validation passed
   */
  const validateScreen = async () => {
    const fields = getCurrentScreenFields();
    const screenErrors: Record<string, any> = {};
    let isValid = true;

    for (const field of fields) {
      if (!field.id) continue;

      const value = formData[field.id];
      const fieldErrors = await validateField(field.id, value);

      if (fieldErrors) {
        screenErrors[field.id] = fieldErrors;
        isValid = false;
      }
    }

    setErrors(screenErrors);
    return isValid;
  };

  const updateFileUpload = async (
    e: any,
    instanceId: string,
    field: any,
    updateFunction: (fieldId: string, value: any) => void
  ) => {
    if (e?.target?.removeFile) {
      updateFunction(field.id, e.target.files);
      return;
    }

    const target = e.target;
    const fileInput = target as HTMLInputElement;
    const files = fileInput?.files as FileList;

    if (files != null && files.length > 0) {
      try {
        const formData = new FormData();

        // Add metadata
        formData.append("instanceId", instanceId);
        formData.append("fieldId", field.id);
        formData.append("fieldLabel", field.label);

        // Add all files
        for (let i = 0; i < files.length; i++) {
          formData.append("file", files[i]);
        }

        // Call document-upload API with await
        const response = await fetch(`/api/${apiVersion}/document-upload`, {
          method: "POST",
          body: formData,
        });

        if (response.ok) {
          const result = await response.json();
          // Update form value with the uploaded file metadata
          updateFunction(field.id, result.file);
          return; // Exit early since we've handled the update
        } else {
          // Handle error appropriately
          return;
        }
      } catch (error) {
        console.error("Error uploading files:", error);
        // Handle error appropriately
        return;
      }
    }
  };

  /**
   * Save form data to storage including file uploads
   * @returns {Promise<boolean>} Whether save was successful
   */
  const saveFormData = async (updatedData?: any) => {
    if (!instanceId || !currentJurisdiction) return false;
    const formValue = updatedData || formData;
    let formDataValue: any;
    try {
      // Create FormData object for file uploads
      setIsSubmitting(true);
      try {
        const response = await fetch(
          `/api/${apiVersion}/form-data/${instanceId}?jurisdiction=${currentJurisdiction}`
        );
        if (!response.ok) {
          throw new Error("Failed to fetch existing form data");
        }
        const data = await response.json();

        const isOnlySingaporeResidentYes = (obj: any) => {
          if (!obj) return true;
          const keys = Object.keys(obj);
          if (keys.length == 0) return true;
          return keys.length === 1 &&
            keys[0] === 'singaporeResident' &&
            obj.singaporeResident === 'yes';
        };


        formDataValue = {
          // ...data,
          ...formValue,
          residencyIdentification: isOnlySingaporeResidentYes(formValue?.residencyIdentification) ? data?.residencyIdentification : formValue?.residencyIdentification
        };
        const syncedFormData = syncClientAdminState(formDataValue);
        setFormData((prev: any) =>
          mergeSavedFormData(prev, formData, syncedFormData)
        );
      } catch {
        console.error("Error fetching existing form data");
        formDataValue = {
          ...formValue,
        };
      }
      const payload: Record<string, any> = {
        id: uniqueId,
        checkedTermsAndConditions: checkTerms,
        instanceId,
        workflowVersion: workflowVersion?.toString() || "",
        authToken: authToken || "",
        jurisdiction: currentJurisdiction,
        onboardingType: onboardingType || "",
        userName: userName || "",
        cssic: cssicEmail || "",
        dealName: formDataValue?.dealName || "",
      };

      if (!formDataValue?.lastAccessedStep) {
        payload.lastAccessedStep = lastAccessedStep || "";
      }
      if (!formDataValue?.lastAccessedScreen) {
        payload.lastAccessedScreen = lastAccessedScreen || "";
      }

      // Process form fields, skipping File/FileList (handled by document-upload)
      Object.entries(formDataValue).forEach(([fieldId, value]: any) => {
        if (
          value instanceof FileList ||
          value instanceof File ||
          (value && typeof value === "object" && (value.constructor?.name === "FileList" || value.constructor?.name === "File"))
        ) {
          return;
        }
        if (value instanceof Date) {
          payload[fieldId] = value.toISOString();
        } else {
          payload[fieldId] = value ?? "";
        }
      });

      if (emailId) {
        payload.emailId = emailId;
        payload.agentEmail = emailId;
      }
      // Send form data as JSON
      const response = await fetch(`/api/${apiVersion}/form-data`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sanitizePayload({
          ...payload,
          checkedTermsAndConditions: checkTerms,
          ...(payload?.serviceProvidersAddress == 'own' && { serviceProviderRegisteredAddress: '' }),
        })),
      });
      if (response.ok) {
        console.log("Form data saved successfully");
        // setLastSaved(new Date());
        setIsSubmitting(false);
        setFormData((prev: any) =>
          mergeSavedFormData(prev, formData, formDataValue)
        );
        return true;
      } else {
        if (response.status === 403) {
          setShowWafError(true);
        }
        console.error("Failed to save form data:", response.status);
        setIsSubmitting(false);
        setFormData((prev: any) =>
          mergeSavedFormData(prev, formData, formDataValue)
        );
        return false;
      }

    } catch (error) {
      console.error("Error saving form data:", error);
      setIsSubmitting(false);
      return false;
    }
  };
  /**
   * Get form data for a specific step
   * @param {string} stepId - ID of the step
   * @returns {Record<string, any>} Form data for the step
   */
  const getFormDataForStep = (stepId: string): Record<string, any> => {
    if (!workflowDefinition) return {};

    const step = workflowDefinition.steps.find((s) => s.id === stepId);
    if (!step) return {};

    const stepFields: string[] = [];

    // Collect all field IDs from all screens in this step
    step.screens.forEach((screen) => {
      if (screen.formFields && Array.isArray(screen.formFields)) {
        screen.formFields.forEach((field) => {
          if (field.id) {
            stepFields.push(field.id);
          }

          // Include conditional field IDs
          if (field.type === "conditional" && field.fields) {
            field.fields.forEach((subField) => {
              if (subField.id) {
                stepFields.push(subField.id);
              }
            });
          }
        });
      }
    });

    // Filter formData to only include fields from this step
    return Object.fromEntries(
      Object.entries(formData).filter(([key]) => stepFields.includes(key))
    );
  };

  /**
   * Clear all errors
   */
  const clearErrors = () => {
    setErrors({});
  };

  /**
   * Run the company name / UEN availability check and persist the result.
   * Lives here because it needs saveFormData; WorkflowContext (the parent
   * provider) reaches it through companyNameCheckRef, the modal via useWorkflow.
   */
  const runCompanyNameCheck = async (): Promise<CompanyNameCheckResult> => {
    let result: CompanyNameCheckResult;
    try {
      result = await fetchCompanyNameCheck({
        formData,
        jurisdiction: currentJurisdiction,
        apiVersion,
        cmsApiKey: envKeys?.cmsApiKey,
      });
    } catch (err) {
      console.error("Company name check failed:", err);
      result = { bmStatus: "error", cmsStatus: "error", results: [], checkedName: "" };
    }

    const statusKeys = {
      [COMPANY_CHECK_KEYS.checkStatus]: "checked",
      [COMPANY_CHECK_KEYS.bmStatus]: result.bmStatus,
      [COMPANY_CHECK_KEYS.cmsStatus]: result.cmsStatus,
    };
    const writeStatusKeys = () => {
      updateFormValue(COMPANY_CHECK_KEYS.checkStatus, "checked");
      updateFormValue(COMPANY_CHECK_KEYS.bmStatus, result.bmStatus);
      updateFormValue(COMPANY_CHECK_KEYS.cmsStatus, result.cmsStatus);
    };

    writeStatusKeys();
    await saveFormData({ ...formData, ...statusKeys });
    // saveFormData re-syncs formData from the server — re-apply so the keys stick
    writeStatusKeys();

    return result;
  };

  // Keep the ref pointing at the current closure (formData changes every edit)
  useEffect(() => {
    if (companyNameCheckRef) companyNameCheckRef.current = runCompanyNameCheck;
  });

  /**
   * Reset form data
   */
  const resetFormData = () => {
    setFormData({});
    setErrors({});
    setIsDirty({});
  };

  const value = {
    formData,
    errors,
    isDirty,
    isSubmitting,
    updateFormValue,
    validateField,
    validateScreen,
    saveFormData,
    getFormDataForStep,
    setFormData,
    setErrors,
    clearErrors,
    resetFormData,
    setIsSubmitting,
    handleRegexCallBack,
    updateFileUpload,
    inputLoaderIds,
    disableIds,
  };

  return (
    <FormContext.Provider value={value}>
      {children}
      {showWafError && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 99999,
            backdropFilter: "blur(6px)",
            WebkitBackdropFilter: "blur(6px)",
            backgroundColor: "rgba(0,0,0,0.45)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div
            style={{
              backgroundColor: "#fff",
              borderRadius: "12px",
              padding: "40px 36px",
              maxWidth: "420px",
              width: "90%",
              textAlign: "center",
              boxShadow: "0 24px 64px rgba(0,0,0,0.25)",
            }}
          >
            <div style={{ fontSize: "40px", marginBottom: "16px" }}>⚠️</div>
            <h2 style={{ fontSize: "18px", fontWeight: 600, marginBottom: "12px", color: "#111" }}>
              Technical Issue
            </h2>
            <p style={{ fontSize: "14px", color: "#555", lineHeight: 1.6 }}>
              We are facing some technical issue, please try again after sometime.
            </p>
          </div>
        </div>
      )}
    </FormContext.Provider>
  );
};

/**
 * Custom hook for using the FormContext
 * @returns {FormContextType} FormContext
 */
export const useForm = (): FormContextType => useContext(FormContext);
