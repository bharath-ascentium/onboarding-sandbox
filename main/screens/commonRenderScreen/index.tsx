// CommonRenderScreen.tsx - Fixed Complete Flow Issue
"use client";

import { useForm } from "@/main/contexts/FormContext";
import { LoadedScreen, useWorkflow } from "@/main/contexts/WorkflowContext";
import WorkflowLayout from "@/main/layouts/WorkflowLayout";
import { FormField, useIsMobile, ValidationError } from "@incorp-inc/commons-package";
import { Button, ScreenDescription } from "@incorp-inc/storybook-package";
import RenderFields from "@/main/components/storybookOverrides/RenderFields";
import { AiFieldBadge } from "@/main/formBridge/AiFieldBadge";
import React, {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  useCallback,
} from "react";
import { LoggerFunctions } from "@/main/hooks/useWorkflowHooks";
import { useFormField } from "@/main/hooks/useFormField";
import { COMPANY_CHECK_KEYS, verificationStatus } from "@/main/utils/constants";
import { decryptValue, encryptValue } from "@/main/utils/serverFunctionUtils";
import { Link, X } from "lucide-react";
import { toast } from "sonner";
import ExistingIncorpStatusBanner from "@/main/components/existingIncorpStatusBanner";

// Extended FormField type to include layout property and conditionalHidden
interface ExtendedFormField extends FormField {
  layout?: "row" | "col";
  width?: "full" | "half" | "third" | "quarter";
  heading?: string;
  fields?: ExtendedFormField[];
  hasError?: boolean;
  disabled?: boolean;
  enableWhen?: string;
  navPills?: any[];
  itemFields?: ExtendedFormField[];
  hideView?: boolean;
  hideWhen?: string;
  conditionalHidden?: Array<{
    dependsOn: string;
    formDataValue: boolean;
    hideWhen?: string;
    showWhen?: string;
  }>;
}

// Define a proper type for the field group
interface FieldGroup {
  fields: ExtendedFormField[];
  layout: "row" | "col";
  id: string;
  heading?: string;
}

// Define type for heading sections
interface HeadingSection {
  heading?: string;
  fieldGroups: FieldGroup[];
  id: string;
}

/**
 * Check if a field should be hidden based on conditionalHidden logic
 */
const shouldHideFieldByConditionalHidden = (
  field: ExtendedFormField,
  formData: any
): boolean => {
  if (!field.conditionalHidden || !Array.isArray(field.conditionalHidden)) {
    return false;
  }

  for (const hiddenRule of field.conditionalHidden) {
    const { dependsOn, formDataValue, hideWhen, showWhen } = hiddenRule;

    // Get the value from formData or state
    let dependentValue: any;
    if (formDataValue === false) {
      // Check from state/context (like onboardingType from useWorkflow context)
      // You might need to pass this from context or props
      dependentValue = formData[dependsOn];
    } else {
      // Check from formData
      dependentValue = formData[dependsOn];
    }

    // Handle hideWhen logic
    if (hideWhen !== undefined) {
      if (dependentValue === hideWhen) {
        return true; // Hide the field
      }
    }

    // Handle showWhen logic
    if (showWhen !== undefined) {
      if (dependentValue !== showWhen) {
        return true; // Hide the field (only show when condition matches)
      }
    }
  }

  return false; // Don't hide the field
};

/**
 * Form screen component with dynamic layout support
 * @returns {JSX.Element} Form screen with dynamic layout
 */
export default function CommonRenderScreen(props: any): React.JSX.Element {
  const {
    getLockedStatus,
    currentStage,
    emailTemplateId,
    emailVerificationStatus,
    acraAttempts,
  } = props;

  const {
    navigateToNextScreen,
    currentScreenDetails,
    validationErrors,
    currentStep,
    currentScreen,
    formData,
    errors,
    setGetEmailLockedTimer,
    setEmailVerified,
    setCurrentStage,
    instanceStatus,
    setEmailTemplateId,
    completedAcraAttempts,
    workflowDefinition,
    instanceId,
    onboardingType,
    setCompletedAcraAttempts,
    setShowAcraConfirmationDetails,
    computeNextForScroll,
    getScreenById,
    updateLastScreenInView,
    registerScreenRef,
    setShowAllScreens,
    showAllScreens,
    setCurrentStep,
    setCurrentScreen,
    // Added: stage and visibility helpers from context
    getStepStage,
    getStepsInStage,
    filterVisibleScreens,
    loadedScreens,
    setLoadedScreens,
    lastScreenInView,
    envKeys,
    // UEN confirmation states
    uenCtaLoading,
    setUenCtaLoading,
    uenCtaResults,
    setUenCtaResults,
    showUenResultsModal,
    setShowUenResultsModal,
    hasDealOwnerLoggedIn,
    setFormData,

  } = useWorkflow();

  const { updateFormValue, handleRegexCallBack, saveFormData, inputLoaderIds, disableIds } =
    useForm();

  // ---- New: manage stacked rendering (loaded screens) ----
  const [boundaryReached, setBoundaryReached] = useState<boolean>(false);
  const [endOfFlow, setEndOfFlow] = useState<boolean>(false);

  // Sentinel to trigger "append next on scroll"
  const bottomSentinelRef = useRef<HTMLDivElement | null>(null);
  const isMobile = useIsMobile();

  // Memoize computeNextForScroll to prevent it from changing on every render
  const memoizedComputeNextForScroll = useCallback(computeNextForScroll, []);

  // Load preference
  useEffect(() => {
    try {
      const saved = localStorage.getItem("workflow_showAllScreens");
      if (saved !== null) setShowAllScreens(saved === "true");
    } catch { }
    setGetEmailLockedTimer(getLockedStatus);
    setCurrentStage(currentStage);
    // setEmailVerified(emailVerificationStatus);
    setEmailTemplateId(emailTemplateId);
    setCompletedAcraAttempts(acraAttempts);
  }, []);

  // Persist preference
  useEffect(() => {
    try {
      localStorage.setItem("workflow_showAllScreens", String(showAllScreens));
    } catch { }
  }, [showAllScreens]);

  // Helper function to get the first accessible screen in workflow
  const getFirstAccessibleScreen = useCallback(() => {
    if (!workflowDefinition?.steps?.length) return null;

    for (const step of workflowDefinition.steps) {
      if (step.screens?.length) {
        for (const screen of step.screens) {
          return { stepId: step.id, screenId: screen.id };
        }
      }
    }
    return null;
  }, [workflowDefinition]);

  // Helper function to check if a screen should be visible based on conditions
  const shouldShowScreenWithConditions = useCallback((step: any, screen: any, formData: any, onboardingType: string): boolean => {
    // First check if the step should be skipped
    // if (shouldSkipStep && shouldSkipStep(step.id)) {
    //   return false;
    // }

    // Check conditionalHidden rules at screen level
    if (screen.conditionalHidden && Array.isArray(screen.conditionalHidden)) {
      for (const hiddenRule of screen.conditionalHidden) {
        const { dependsOn, formDataValue, hideWhen, showWhen } = hiddenRule;

        let dependentValue: any;
        if (formDataValue === false) {
          // Check from context (like onboardingType)
          dependentValue = dependsOn === 'onboardingType' ? onboardingType : formData[dependsOn];
        } else {
          // Check from formData
          dependentValue = formData[dependsOn];
        }

        // Handle hideWhen logic
        if (hideWhen !== undefined) {
          if (dependentValue === hideWhen) {
            return false; // Hide the screen
          }
        }

        // Handle showWhen logic
        if (showWhen !== undefined) {
          if (dependentValue !== showWhen) {
            return false; // Hide the screen (only show when condition matches)
          }
        }
      }
    }

    return true; // Show the screen by default
  }, []);

  // Helper: get all visible screens for the current stage (single-page mode)
  const getAllVisibleScreensForCurrentStage = useCallback(() => {
    if (!workflowDefinition?.steps?.length || !currentStep) return [];

    // Find the current stage
    const currentStageValue = getStepStage(currentStep);
    if (!currentStageValue) return [];

    // Get all steps in the current stage
    const stepsInStage = getStepsInStage(currentStageValue);

    // Collect all visible screens in order for the current stage
    let allScreens: LoadedScreen[] = [];
    for (const stepId of stepsInStage) {
      const step = workflowDefinition.steps.find((s) => s.id === stepId);
      if (!step) continue;
      // Use filterVisibleScreens to get visible screens for this step
      const visibleScreens = filterVisibleScreens(
        step.screens || [],
        formData,
        onboardingType
      );
      for (const screen of visibleScreens) {
        allScreens.push({ stepId: step.id, screenId: screen.id });
      }
    }
    return allScreens;
  }, [
    workflowDefinition,
    currentStep,
    getStepStage,
    getStepsInStage,
    filterVisibleScreens,
    formData,
    onboardingType,
  ]);

  // Helper function to get ALL accessible screens in workflow order with proper filtering
  const getAllAccessibleScreens = useCallback(() => {
    if (!workflowDefinition?.steps?.length) return [];

    const allScreens: LoadedScreen[] = [];
    for (const step of workflowDefinition.steps) {
      // Use filterVisibleScreens to get visible screens for this step
      const visibleScreens = filterVisibleScreens(
        step.screens || [],
        formData,
        onboardingType
      );
      for (const screen of visibleScreens) {
        allScreens.push({ stepId: step.id, screenId: screen.id });
      }
    }
    return allScreens;
  }, [workflowDefinition, filterVisibleScreens, formData, onboardingType]);

  // Replace initializedScreens logic to respect dynamic visibility
  const initializedScreens = useMemo(() => {
    if (!showAllScreens) {
      // Paginated mode: only show currently loaded screens
      return {
        screens: loadedScreens,
        boundary: boundaryReached,
        eof: endOfFlow,
      };
    }

    // Single-page mode:
    // - Show ALL visible screens across the entire workflow when onboardingType is 'onboarding_notstarted_welcome_email'
    // - Otherwise, show only visible screens for the current stage
    const allScreens =
      onboardingType === "onboarding_notstarted_welcome_email"
        ? getAllAccessibleScreens()
        : getAllVisibleScreensForCurrentStage();

    return {
      screens: allScreens,
      boundary: true,
      eof: true,
    };
  }, [
    showAllScreens,
    loadedScreens,
    boundaryReached,
    endOfFlow,
    getAllVisibleScreensForCurrentStage,
    getAllAccessibleScreens,
    onboardingType,
  ]);

  // Update state only when the memoized value changes
  useEffect(() => {
    if (initializedScreens.screens.length > 0) {
      setLoadedScreens(initializedScreens.screens);
    }
    setBoundaryReached(initializedScreens.boundary);
    setEndOfFlow(initializedScreens.eof);
  }, [
    // Compare individual properties instead of the entire object
    initializedScreens.screens.length,
    initializedScreens.boundary,
    initializedScreens.eof,
    // Also compare the actual screen IDs to detect changes in content
    JSON.stringify(
      initializedScreens.screens.map((s) => `${s.stepId}:${s.screenId}`)
    ),
  ]);

  // New: whenever loadedScreens changes, set the "last in view" screen in context
  useEffect(() => {
    if (!showAllScreens) {
      // Paginated mode retains old behavior (current route)
      if (loadedScreens.length > 0) {
        const last = loadedScreens[loadedScreens.length - 1];
        updateLastScreenInView(last.stepId, last.screenId);
      } else {
        updateLastScreenInView("", "");
      }
    }
  }, [loadedScreens, updateLastScreenInView, showAllScreens]);

  // NEW: viewport based active screen detection for ALL SCREENS view
  useEffect(() => {
    if (!showAllScreens) return;

    const scrollContainer = document.querySelector('[data-scroll-container="true"]') as HTMLElement | null;
    if (!scrollContainer) return;

    const getSections = () =>
      Array.from(scrollContainer.querySelectorAll<HTMLElement>('[data-screen-section="true"]'));

    let sections = getSections();
    if (sections.length === 0) return;

    // Helper: choose active by highest ratio OR fallback to center-line proximity
    const pickActiveSection = (entries?: IntersectionObserverEntry[]) => {
      // 1. Use intersection data if provided
      let candidate: HTMLElement | null = null;

      if (entries && entries.length) {
        const visible = entries
          .filter(e => e.isIntersecting || e.intersectionRatio > 0)
          .map(e => ({ ratio: e.intersectionRatio, el: e.target as HTMLElement }));

        if (visible.length) {
          visible.sort((a, b) => b.ratio - a.ratio);
          candidate = visible[0].el;
        }
      }

      // 2. Fallback: center line heuristic (handles first screen of next step entering viewport)
      if (!candidate) {
        const containerRect = scrollContainer.getBoundingClientRect();
        const centerY = containerRect.top + containerRect.height * 0.35; // bias toward upper third
        let best: { dist: number; el: HTMLElement } | null = null;

        for (const el of sections) {
          const r = el.getBoundingClientRect();
          // Only consider if some part is within container vertically
          const overlapping =
            r.bottom > containerRect.top + 20 && r.top < containerRect.bottom - 20;
          if (!overlapping) continue;

          // Distance of element's top to center line
          const dist = Math.abs(r.top - centerY);
          if (!best || dist < best.dist) {
            best = { dist, el };
          }
        }
        if (best) candidate = best.el;
      }

      if (candidate) {
        const stepId = candidate.getAttribute('data-step-id') || "";
        const screenId = candidate.getAttribute('data-screen-id') || "";
        if (stepId && screenId) {
          updateLastScreenInView(stepId, screenId);
        }
      }
    };

    // Debounced scroll handler (manual fallback)
    let scrollRaf = 0;
    const onScroll = () => {
      if (scrollRaf) return;
      scrollRaf = requestAnimationFrame(() => {
        pickActiveSection(); // fallback evaluation
        scrollRaf = 0;
      });
    };

    // IntersectionObserver with broader thresholds & rootMargin so early partial visibility triggers
    const observer = new IntersectionObserver(
      (entries) => {
        pickActiveSection(entries);
      },
      {
        root: scrollContainer,
        // Negative bottom rootMargin so a section becomes "active" sooner while entering viewport
        rootMargin: '0px 0px -35% 0px',
        threshold: [0, 0.01, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1],
      }
    );

    sections.forEach(sec => observer.observe(sec));
    scrollContainer.addEventListener('scroll', onScroll, { passive: true });

    // Initial pick (handles case where 2nd step first screen is already partly visible on load)
    pickActiveSection();

    return () => {
      observer.disconnect();
      scrollContainer.removeEventListener('scroll', onScroll);
      if (scrollRaf) cancelAnimationFrame(scrollRaf);
    };
  }, [showAllScreens, loadedScreens, updateLastScreenInView]);

  // Refresh sections list when loadedScreens change (ensure new step first screen is observed)
  useEffect(() => {
    if (!showAllScreens) return;
    const scrollContainer = document.querySelector('[data-scroll-container="true"]') as HTMLElement | null;
    if (!scrollContainer) return;
    const firstVisible = scrollContainer.querySelector<HTMLElement>('[data-screen-section="true"]');
    if (firstVisible && !lastScreenInView) {
      updateLastScreenInView(
        firstVisible.getAttribute('data-step-id') || "",
        firstVisible.getAttribute('data-screen-id') || ""
      );
    }
  }, [loadedScreens, showAllScreens, lastScreenInView, updateLastScreenInView]);

  // Memoize appendNextIfAvailable to prevent unnecessary re-renders
  const appendNextIfAvailable = useCallback(() => {
    // If already at boundary/end, do nothing
    if (!workflowDefinition || boundaryReached || endOfFlow) return;
    if (loadedScreens.length === 0) return;

    const last = loadedScreens[loadedScreens.length - 1];
    const res = memoizedComputeNextForScroll(last.stepId, last.screenId);

    if (res.next) {
      // Avoid duplicates
      const alreadyThere = loadedScreens.some(
        (s) =>
          s.stepId === res.next!.stepId && s.screenId === res.next!.screenId
      );
      if (!alreadyThere) {
        setLoadedScreens((prev: any) => [...prev, res.next!]);
      }
      setBoundaryReached(false);
      setEndOfFlow(false);
    } else {
      setBoundaryReached(res.boundaryReached);
      setEndOfFlow(res.endOfFlow);
    }
  }, [
    workflowDefinition,
    boundaryReached,
    endOfFlow,
    loadedScreens,
    memoizedComputeNextForScroll,
  ]);

  // Adjust loadedScreens when route changes in paginated mode
  useEffect(() => {
    if (!showAllScreens && currentStep && currentScreen) {
      setLoadedScreens([{ stepId: currentStep, screenId: currentScreen }]);
      setBoundaryReached(true);
      setEndOfFlow(false);
    }
  }, [showAllScreens, currentStep, currentScreen]);

  // Disable auto-append observer when not in stacked mode OR when we've loaded everything
  useEffect(() => {
    if (!showAllScreens || endOfFlow) return; // Don't observe if we've loaded everything
    const sentinel = bottomSentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries;
        if (entry.isIntersecting && !boundaryReached && !endOfFlow) {
          appendNextIfAvailable();
        }
      },
      { root: null, rootMargin: "0px", threshold: 1.0 }
    );

    observer.observe(sentinel);

    return () => {
      observer.disconnect();
    };
  }, [appendNextIfAvailable, showAllScreens, boundaryReached, endOfFlow]);

  // Updated next handler (separate flows)
  const handleNext = useCallback(async () => {
    if (!showAllScreens) {
      return navigateToNextScreen();
    }
    if (boundaryReached || endOfFlow) {
      return navigateToNextScreen();
    }
    appendNextIfAvailable();
  }, [
    showAllScreens,
    boundaryReached,
    endOfFlow,
    navigateToNextScreen,
    appendNextIfAvailable,
  ]);

  // Helper to render current screen only (paginated)
  const renderCurrentScreen = () => {
    if (!currentStep || !currentScreen) return null;
    return renderScreenSection(currentScreen, currentStep);
  };

  const cmsDataModal = async (fieldId: any, val: any) => {
    const [baseFieldId, indexStr] = (fieldId as string).split("__");
    const nameIndex = indexStr !== undefined ? parseInt(indexStr, 10) : -1;

    const bmSt = val?.bm_status ?? (val?.success === false ? "not_available" : "error");
    const cmsSt = val?.cms_status ?? "error";
    const results: any[] = val?.results ?? [];

    const statusUpdate = {
      companyNameCheckStatus: "checked",
      companyNameBmStatus: bmSt,
      companyNameCmsStatus: cmsSt,
    };

    // NOT available: BM blocked OR CMS has existing records
    const isUnavailable =
      bmSt === "not_available" ||
      cmsSt === "exact_match" ||
      cmsSt === "partial_match";
    if (isUnavailable) {
      toast.error("Company name is not available — please try a different name");
      console.log("CMS results for unavailable name:", results, statusUpdate);
      if (nameIndex >= 0) {
        setFormData((prev: any) => ({ ...prev, ...statusUpdate }));
        await saveFormData({ ...formData, ...statusUpdate });
      }
      // Show link modal for deal owner when CMS has records
      // if ((cmsSt === "exact_match" || cmsSt === "partial_match") && hasDealOwnerLoggedIn && results.length > 0) {
      //   setUenCtaLoading(true);
      //   setShowUenResultsModal(true);
      //   setUenCtaResults({
      //     field: fieldId,
      //     baseField: baseFieldId,
      //     nameIndex,
      //     data: results,
      //   });
      //   setUenCtaLoading(false);
      // }
      return;
    }

    // AVAILABLE: BM ok + CMS no records
    if (bmSt === "available" && cmsSt === "no_match") {
      toast.success("Company name is available!");
      console.log("CMS results for available name:", results);
      if (nameIndex >= 0) {
        setFormData((prev: any) => ({ ...prev, ...statusUpdate }));
        await saveFormData({ ...formData, ...statusUpdate });
      }
      return;
    }

    // BM/CMS error — non-blocking, still write status
    // if (nameIndex >= 0) {
    //   setFormData((prev: any) => ({ ...prev, ...statusUpdate }));
    // }
  };

  // Create context handlers object to pass to RenderFields
  const contextHandlers = useMemo(
    () => ({
      useFormField,
      useForm,
      useWorkflow,
      LoggerFunctions,
      handleRegexCallBack,
      inputLoaderIds,
      disableIds,
      cmsDataModal
    }),
    [handleRegexCallBack, inputLoaderIds, disableIds]
  );

  // Memoized helper: build error map for a given step/screen
  const buildValidationErrorMap = useCallback(
    (stepId: string, screenId: string): Map<string, ValidationError> => {
      const errorMap = new Map<string, ValidationError>();
      validationErrors.forEach((error) => {
        if (error.stepId === stepId && error.screenId === screenId) {
          errorMap.set(error.fieldId, error);
        }
      });
      return errorMap;
    },
    [validationErrors]
  );

  const hasFieldErrorFactory = useCallback(
    (errorMap: Map<string, ValidationError>) =>
      (fieldId: string): boolean =>
        errorMap.has(fieldId),
    []
  );

  const getFieldErrorFactory = useCallback(
    (errorMap: Map<string, ValidationError>) =>
      (fieldId: string): string | undefined =>
        errorMap.get(fieldId)?.message,
    []
  );

  // Check if a conditional field should be shown (existing logic)
  const shouldShowConditionalField = useCallback(
    (field: ExtendedFormField, formData: any): boolean => {
      if (field.type !== "conditional" || !field.dependsOn) {
        return true;
      }

      const dependentValue =
        formData[field.dependsOn] == "false"
          ? false
          : formData[field.dependsOn] == "true"
            ? true
            : formData[field.dependsOn];

      // NEW: Check hideWhen first
      if (field.hideWhen) {
        const shouldHide = Array.isArray(field.hideWhen)
          ? field.hideWhen.includes(dependentValue)
          : field.hideWhen === dependentValue;

        if (shouldHide) return false;
      }

      // Original showWhen logic
      return field.showWhen == "any"
        ? formData[field.dependsOn]
        : Array.isArray(formData[field.dependsOn])
          ? formData[field.dependsOn].includes(field.showWhen)
          : field.showWhen === dependentValue;
    },
    []
  );

  // RESTORED: visibility helper (was missing -> ReferenceError)
  const shouldShowField = useCallback(
    (
      field: ExtendedFormField,
      dataBag: { formData: any; onboardingType: string }
    ): boolean => {
      const { formData, onboardingType } = dataBag;

      // Check conditionalHidden first
      const hiddenByConditionalHidden = shouldHideFieldByConditionalHidden(
        field,
        { ...formData, onboardingType }
      );
      if (hiddenByConditionalHidden) return false;

      // NEW: Handle hideWhen for conditional type fields
      if (field.type === "conditional" && field.dependsOn && field.hideWhen) {
        const dependentValue =
          formData[field.dependsOn] == "false"
            ? false
            : formData[field.dependsOn] == "true"
              ? true
              : formData[field.dependsOn];

        const shouldHide = Array.isArray(field.hideWhen)
          ? field.hideWhen.includes(dependentValue)
          : field.hideWhen === dependentValue;

        if (shouldHide) return false;
      }

      // Handle showWhen for conditional type fields
      if (field.type === "conditional") {
        return shouldShowConditionalField(field, formData);
      }

      return true;
    },
    [shouldShowConditionalField]
  );

  // Flatten and group helpers reusable per-screen
  const flattenFieldsForLayout = useCallback(
    (
      fields: ExtendedFormField[],
      errorMap: Map<string, ValidationError>,
      dataBag: { formData: any; onboardingType: string }
    ): ExtendedFormField[] => {
      const flattened: ExtendedFormField[] = [];
      const hasFieldError = hasFieldErrorFactory(errorMap);

      for (const field of fields) {
        // Skip fields with hideView: true
        if (field.hideView) {
          continue;
        }

        // Skip fields that should be hidden by conditionalHidden logic
        if (!shouldShowField(field, dataBag)) {
          continue;
        }

        if (field.type === "conditional") {
          // Check if conditional field should be shown (existing logic)
          if (shouldShowConditionalField(field, dataBag.formData)) {
            // Add the nested fields instead of the conditional wrapper
            if (field.fields) {
              const visibleNestedFields = field.fields.filter(
                (f) => !f.hideView && shouldShowField(f, dataBag)
              );
              flattened.push(
                ...visibleNestedFields.map((f) => ({
                  ...f,
                  hasError: hasFieldError(f.id),
                }))
              );
            }
          }
        } else if (field.type === "toggleFields") {
          // Handle toggle fields - don't flatten them, keep as single field
          flattened.push({ ...field, hasError: hasFieldError(field.id) });
        } else {
          flattened.push({ ...field, hasError: hasFieldError(field.id) });
        }
      }

      return flattened;
    },
    [hasFieldErrorFactory, shouldShowField, shouldShowConditionalField]
  );

  const getFieldLayout = useCallback(
    (field: ExtendedFormField): "row" | "col" => {
      if (field.layout) return field.layout;
      if (field.type === "conditional" && field.fields) {
        const hasRowLayout = field.fields.some(
          (nestedField) => nestedField.layout === "row"
        );
        return hasRowLayout ? "row" : "col";
      }
      if (field.type === "toggleFields") return "col";
      return "col";
    },
    []
  );

  const organizeFieldsByLayout = useCallback(
    (fields: ExtendedFormField[]): FieldGroup[] => {
      const result: FieldGroup[] = [];
      if (fields.length === 0) return result;

      let currentGroup: FieldGroup = {
        fields: [],
        layout: "col",
        id: `group-0`,
      };

      for (let i = 0; i < fields.length; i++) {
        const field = fields[i];
        const fieldLayout = getFieldLayout(field);

        if (field.type === "toggleFields") {
          if (currentGroup.fields.length > 0) result.push({ ...currentGroup });
          result.push({
            fields: [field],
            layout: "col",
            id: `group-${result.length}`,
          });
          currentGroup = {
            fields: [],
            layout: "col",
            id: `group-${result.length}`,
          };
          continue;
        }

        if (
          (fieldLayout === "col" && currentGroup.layout === "row") ||
          (fieldLayout === "row" && currentGroup.layout === "col")
        ) {
          if (currentGroup.fields.length > 0) result.push({ ...currentGroup });
          currentGroup = {
            fields: [field],
            layout: fieldLayout,
            id: `group-${result.length}`,
          };
        } else {
          currentGroup.fields.push(field);
          currentGroup.layout = fieldLayout;
        }
      }

      if (currentGroup.fields.length > 0) {
        result.push({ ...currentGroup });
      }

      return result;
    },
    [getFieldLayout]
  );

  const resolveStr = (v: any): string | null => {
    if (v === null || v === undefined || v === "null" || v === "") return null;
    return String(v);
  };

  const getUenFieldStatus = (
    fieldId: string
  ): { errorKey: string | undefined; successBorder: boolean } | null => {
    if (fieldId !== "uen" || formData?.incorporationType !== "existing") {
      return null;
    }

    const checked = resolveStr(formData?.companyNameCheckStatus) === "checked";
    const bmStatus = resolveStr(formData?.companyNameBmStatus);
    const cmsStatus = resolveStr(formData?.companyNameCmsStatus);

    if (!checked) return { errorKey: undefined, successBorder: false };

    if (bmStatus === "not_available") {
      return {
        errorKey:
          "This UEN is already registered in our system. Please verify and try a different UEN.",
        successBorder: false,
      };
    }

    if (cmsStatus === "exact_match" || cmsStatus === "partial_match") {
      return {
        errorKey:
          "This UEN exists in our database. Your deal owner will review before submission.",
        successBorder: false,
      };
    }

    if (bmStatus === "available" && cmsStatus === "no_match") {
      return { errorKey: undefined, successBorder: true };
    }

    return { errorKey: undefined, successBorder: false };
  };

  // Render a single screen section using the existing logic, parameterized for screen/step
  const renderFieldWithError = useCallback(
    (
      field: ExtendedFormField,
      dataBag: { formData: any; onboardingType: string },
      errorMap: Map<string, ValidationError>
    ) => {
      const hasFieldError = hasFieldErrorFactory(errorMap);
      const getFieldError = getFieldErrorFactory(errorMap);
      const hasError = hasFieldError(field.id);
      const errorMessage = getFieldError(field.id);

      let hasNestedError = false;
      if (field.type === "conditional" && field.fields) {
        hasNestedError = field.fields.some((subField) => hasFieldError(subField.id));
      }
      if (field.type === "toggleFields" && field.fields) {
        hasNestedError = field.fields.some((toggleTab: any) => {
          if (toggleTab.itemFields) {
            return toggleTab.itemFields.some((itemField: any) =>
              hasFieldError(itemField.id)
            );
          }
          return false;
        });
      }
      if (field.type === "array" && field.itemFields) {
        const arrayValue = dataBag.formData[field.id];
        if (Array.isArray(arrayValue)) {
          for (let i = 0; i < arrayValue.length; i++) {
            for (const itemField of field.itemFields) {
              if (hasFieldError(`${field.id}[${i}].${itemField.id}`)) {
                hasNestedError = true;
                break;
              }
            }
            if (hasNestedError) break;
          }
        }
      }
      if (field.type === "customRadio" && field.options) {
        for (const option of field.options) {
          if (option.field && hasFieldError(option.field.id)) {
            hasNestedError = true;
            break;
          }
        }
      }

      const processConditionalOptions = (f: any) => {
        if (f.type === "customRadio" && f.conditionalOptions) {
          const { dependsOn, rules } = f.conditionalOptions;
          const dependentValue = dataBag.formData[dependsOn];
          let matchingRule = null;
          for (const rule of rules) {
            if (rule.when.includes("*") || rule.when.includes(dependentValue)) {
              matchingRule = rule;
              break;
            }
          }
          if (matchingRule) {
            const updatedOptions = f.options?.map((option: any) => {
              const shouldEnable = matchingRule.enable.includes(option.value);
              const shouldDisable = matchingRule.disable.includes(option.value);
              return {
                ...option,
                disabled: shouldDisable || !shouldEnable,
                fields: option.fields?.map((subField: any) => ({
                  ...subField,
                  disabled: shouldDisable || !shouldEnable,
                })),
              };
            });
            return {
              ...f,
              options: updatedOptions,
              defaultValue: dataBag.formData["capacity"]
                ? matchingRule.defaultValue || f.defaultValue
                : f.defaultValue,
            };
          }
        }
        if (f.requiredOnVerification && verificationStatus.includes(instanceStatus)) {
          f.required = true;
        }
        if (f.disabledOnVerification && verificationStatus.includes(instanceStatus)) {
          f.disabled = true;
        }
        return f;
      };

      const processedField = processConditionalOptions(field);
      const handleBlurOption = (_id: string) => { };

      // ── Inline UEN CMS check status (uses fresh formData from closure) ────────
      let uenErrorKey: string | undefined = undefined;
      let uenSuccessBorder: boolean = false;

      if (field.id === "uen" && formData?.incorporationType === "existing") {
        const resolveStrLocal = (v: any): string | null => {
          if (v === null || v === undefined || v === "null" || v === "") return null;
          return String(v);
        };

        const checked = resolveStrLocal(formData?.companyNameCheckStatus) === "checked";
        const bmStatus = resolveStrLocal(formData?.companyNameBmStatus);
        const cmsStatus = resolveStrLocal(formData?.companyNameCmsStatus);

        if (checked && formData?.uen) {
          if (bmStatus === "not_available") {
            // Deal owner: "Blocked by Bluemeg Registry"
            // Client:     generic message
            uenErrorKey = hasDealOwnerLoggedIn
              ? "The company UEN already exist in our Client records. Please choose a different UEN"
              : "Cannot proceed with this UEN. Please try a different one.";

          } else if (cmsStatus === "exact_match" || cmsStatus === "partial_match") {
            // Deal owner: "Found in Internal CMS Database"
            // Client:     generic message
            uenErrorKey = hasDealOwnerLoggedIn
              ? "The company UEN already exist in our Client records. You can either proceed or choose a different UEN"
              : "Cannot proceed with this UEN. Please try a different one.";

          } else if (bmStatus === "available" && cmsStatus === "no_match") {
            uenSuccessBorder = true;
          }
        }
      }
      // ─────────────────────────────────────────────────────────────────────────

      return (
        <div
          key={field.id}
          data-bridge-field={field.id}
          className={`${hasError || hasNestedError ? "relative" : ""} ${field.type === "toggleFields" ? "col-span-full" : ""
            }`}
        >
          <AiFieldBadge fieldId={field.id} />
          <RenderFields
            field={{
              ...processedField,
              ...(processedField.ctaAction && !hasDealOwnerLoggedIn && {
                ctaAction: { ...processedField.ctaAction, show: false },
              }),
              disabled:
                processedField?.id === "capacity"
                  ? false
                  : !formData["capacity"]
                    ? true
                    : processedField.disabled
                      ? processedField.disabled
                      : processedField?.enableWhen
                        ? formData[processedField?.enableWhen]
                          ? false
                          : true
                        : processedField?.disableFieldByAcraLimit &&
                          workflowDefinition?.acraAttemptLimit
                          ? completedAcraAttempts >= workflowDefinition?.acraAttemptLimit
                          : false,
              ...(processedField?.checkAcraLimit &&
                workflowDefinition?.acraAttemptLimit &&
                completedAcraAttempts >= workflowDefinition?.acraAttemptLimit && {
                handleBlurOption,
              }),
              ...(processedField.checkAcraLimit &&
                processedField?.description && {
                description: processedField?.description?.replace(
                  "dynamicNumber",
                  (
                    workflowDefinition?.acraAttemptLimit &&
                      completedAcraAttempts >= workflowDefinition?.acraAttemptLimit
                      ? 0
                      : workflowDefinition?.acraAttemptLimit
                        ? workflowDefinition?.acraAttemptLimit - completedAcraAttempts
                        : 5
                  ).toString()
                ),
              }),
              ...(processedField.type === "radio" &&
                isMobile && { verticalOptions: true }),
              ...(processedField.type === "connectedParties" && {
                userDetails: {
                  fullName: formData.agentFullName,
                  email: formData.agentEmail,
                  nationality: formData.agentNationality,
                  capacity: formData.capacity,
                  residencyIdentification: formData.residencyIdentification,
                },
              }),
              placeholder: processedField.placeholder?.includes("customField")
                ? processedField.placeholder?.replace(
                  "customField",
                  formData[processedField?.enableWhen ?? ""]
                    ? formData[processedField?.enableWhen ?? ""] === "self"
                      ? "your"
                      : formData[processedField?.enableWhen ?? ""]
                    : "your"
                )
                : processedField.placeholder,
              error: hasError || hasNestedError,
              errorMessage: errorMessage,
              serverFunctions: { encryptValue, decryptValue },
              contextHandlers,
              envKeys,
              // ── UEN CMS status passed as TextInput props ─────────────────────
              ...(field.id === "uen" &&
                formData?.incorporationType === "existing" && {
                errorKey: uenErrorKey,
                successBorder: uenSuccessBorder,
              }),
            }}
          />
        </div>
      );
    },
    [
      hasFieldErrorFactory,
      getFieldErrorFactory,
      contextHandlers,
      formData,          // ← CRITICAL: formData must be here so status is fresh
      workflowDefinition,
      completedAcraAttempts,
      isMobile,
      instanceStatus,
      envKeys,
      hasDealOwnerLoggedIn,
    ]
  );

  // Build a single screen section (title + groups + fields)
  const renderScreenSection = useCallback(
    (screenId: string, stepId: string) => {
      if (!workflowDefinition) return null;
      const screen = getScreenById ? getScreenById(workflowDefinition, screenId) : null;
      const screenDetails = screen; // includes id/path/name/fields
      if (!screenDetails) return null;

      const errorMap = buildValidationErrorMap(stepId, screenId);
      const dataBag = { formData, onboardingType };

      const fields = (screenDetails?.formFields || []) as ExtendedFormField[];
      const visibleTopLevel = fields.filter((field) => {
        const extendedField = field as ExtendedFormField;
        return !extendedField.hideView && shouldShowField(extendedField, dataBag);
      });

      const flattened = flattenFieldsForLayout(visibleTopLevel, errorMap, dataBag);
      const fieldGroups = organizeFieldsByLayout(flattened);

      const showTitle =
        (screenDetails?.name && !(screenDetails as any)?.hideName) ||
        (screenDetails as any)?.screenDescription;
      console.log(fieldGroups, 'fieldGroupsfieldGroupsfieldGroups')
      return (
        <div
          key={`${stepId}:${screenId}`}
          ref={(el) => registerScreenRef(stepId, screenId, el)}
          data-screen-section="true"
          data-step-id={stepId}
          // test id for automation / QA
          data-testid={`screen-section-${stepId}-${screenId}`}
          data-screen-id={screenId}
          id={`screen-${stepId}-${screenId}`}
          className={`${showAllScreens ? "p-4 md:p-6 border border-1 border-input rounded-sm" : ""} space-y-6`}
        >
          {showTitle && (
            <div>
              {screenDetails?.name && !(screenDetails as any)?.hideName && (
                <div className="mb-4 md:mb-6">
                  <h2 className="text-lg md:text-xl font-medium text-[var(--secondary)] mb-1">
                    {screenDetails?.name}
                  </h2>
                </div>
              )}
              {(screenDetails as any)?.screenDescription && (
                <ScreenDescription data={(screenDetails as any)?.screenDescription} />
              )}
            </div>
          )}

          {(screenDetails as any)?.importantNote && verificationStatus?.includes(instanceStatus) &&
            <p className="text-xs text-accent bg-amber-50 px-4 py-1 rounded-sm text-center italic">
              {(screenDetails as any)?.importantNote}
            </p>
          }

          <div
            className={` space-y-6 md:space-y-10`}
          >
            {fieldGroups.map((group) => (
              <div
                key={group.id}
                className={`${group.layout === "row" ? "grid md:grid-cols-2 " : "grid grid-cols-1"} gap-6 md:gap-10`}
              >
                {group.fields.map((field) => (
                  <Fragment key={field.id}>
                    {renderFieldWithError(field, dataBag, errorMap)}

                  </Fragment>
                ))}
              </div>
            ))}
          </div>
        </div>
      );
    },
    [
      workflowDefinition,
      getScreenById,
      buildValidationErrorMap,
      formData,
      onboardingType,
      shouldShowField,
      flattenFieldsForLayout,
      organizeFieldsByLayout,
      renderFieldWithError,
      registerScreenRef,
      showAllScreens,
    ]
  );

  // Original "showTitle" etc are now handled per section render

  // UI toggle (fixed on right)


  return (
    <WorkflowLayout
      onNext={handleNext}
      disableNext={
        (currentScreenDetails?.path === "agent-info" &&
          !formData["capacity"]) ||
        false
      }
    >
      {showAllScreens ? (
        <div className="space-y-10">
          {loadedScreens.map(({ stepId, screenId }) =>
            renderScreenSection(screenId, stepId)
          )}
          {/* Bottom sentinel to auto-append when scrolled to end */}
          <div ref={bottomSentinelRef} />
        </div>
      ) : (
        <div className="space-y-10">{renderCurrentScreen()}</div>
      )}
      {/* UEN confirmation modal */}
      {showUenResultsModal && uenCtaResults.data.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/30 backdrop-blur-sm"
            onClick={() => {
              setShowUenResultsModal(false)
              if (uenCtaResults.field == 'acraFetchedKeys') {
                updateFormValue('acraFetchedKeys', false)
              }
              else if (uenCtaResults.field == 'proposedNames') {
                updateFormValue('proposedNames', []);
              }
            }}
          />

          {/* Modal */}
          <div className="relative z-10 w-full max-w-md mx-4 bg-white border border-gray-200 rounded-md shadow-xl p-4 flex flex-col gap-3 max-h-[70vh] overflow-y-auto">
            <div className="flex flex-col gap-1 mb-1">
              <p className="text-md font-semibold text-primary">
                {hasDealOwnerLoggedIn ? "Results found in the Global Database" : "Companies already exists in the Global Database"}
              </p>
              {!hasDealOwnerLoggedIn && (
                <p className="text-xs text-gray-500">
                  The company already exists in the Global CMS database. Please try entering a different company name or UEN.
                </p>
              )}
              {hasDealOwnerLoggedIn && (
                <p className="text-xs text-gray-500">
                  Click the Link button to associate the respective company with the Global CMS database.
                </p>
              )}
            </div>
            {uenCtaResults.data.map((company: any) => (
              <div
                key={company.companyId}
                className="flex items-center justify-between border border-gray-300 rounded-md px-3 py-2 bg-gray-50 hover:bg-gray-100 transition"
              >
                <div>
                  <p className="text-sm font-medium text-gray-800">{company.companyName}</p>
                  <p className="text-xs text-gray-400">{company.companyId}</p>
                </div>
                <Button
                  className={`text-xs text-blue-600 font-semibold hover:bg-blue-50 transition ${hasDealOwnerLoggedIn ? '' : 'hidden'}`}
                  onClick={() => {
                    toast.success("Company linked successfully")
                    setShowUenResultsModal(false)
                    console.log(`Selected: ${company.companyName}, ID: ${company.companyId}`)
                  }}
                  variant="outline"
                  size="sm"
                >
                  <Link className="size-3" />
                  Link
                </Button>
              </div>
            ))}

            {/* Cancel Button */}
            <div className="flex justify-start mt-2">
              <Button
                variant="outline"
                onClick={() => {
                  setShowUenResultsModal(false)
                  if (uenCtaResults.field == 'acraFetchedKeys') {
                    updateFormValue('acraFetchedKeys', false)
                  }
                  else if (uenCtaResults.field == 'proposedNames') {
                    updateFormValue('proposedNames', []);
                  }
                }}
              >
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}
    </WorkflowLayout>
  );
}