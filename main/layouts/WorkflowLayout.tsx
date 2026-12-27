// WorkflowLayout.tsx - Enhanced with Fixed Screen Navigation for AllScreenView
"use client";

import {
  Instruction,
  useIsMobile,
  WorkflowDefinition,
  WorkflowLayoutProps
} from "@incorp-inc/commons-package";
import {
  Button,
  InstructionsComponent,
  TextareaInput
} from "@incorp-inc/storybook-package";
import {
  AlertCircle,
  Briefcase,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2
} from "lucide-react";
import Image from "next/image";
import React, { useEffect, useRef, useState } from "react";
import ascentiumLogo from "../../public/ascentium-logo-black.svg";
import AutoSaveIndicatorInline from "../components/autoSaveIndicator";
import AdminPermissionModal from "../components/dealOwnerSubmission";
import EmailVerification from "../components/emailVerification";
import FlowToggle from "../components/flowToggle";
import ProgressBar from "../components/progressbar";
import ScreenNavigation, { ScreenNavItem } from "../components/screenNavigation";
import ShowAcraConfirmation from "../components/showAcraConfirmationModal";
import PopupConfirmationModal from "../components/stageSuccessCheckboxModal";
import UBOConfirmationModal from "../components/uboConfirmationModal";
import ValidationErrorModal from "../components/validationErrorModal";
import ClientOnboardingPortal from "../components/welcomePage";
import { useForm } from "../contexts/FormContext";
import { useWorkflow } from "../contexts/WorkflowContext";
import { LoggerFunctions } from "../hooks/useWorkflowHooks";
import { failureStatus, hideOtpInputStatus, verificationStatus } from "../utils/constants";
import CompanyNameCheckModal from "../components/companyNameCheckModal";
import RebrandNoticeBanner, { REBRAND_BANNER_PLACEMENT } from "../components/rebrandNoticeBanner";

interface ConfirmationData {
  isChecked: boolean;
  name: string;
  date: Date;
}

interface FormField {
  id: string;
  type: string;
  required?: boolean;
  validations?: string[];
  enableWhen?: string;
  steps?: HierarchicalStep[];
  fields?: FormField[];
  dependsOn?: string;
  showWhen?: string;
}

interface HierarchicalStep {
  id: string;
  yesOption?: {
    dataKey: string;
    fields: FormField[];
  };
  noOption?: {
    dataKey: string;
    fields?: FormField[];
  };
}

interface ScreenDetails {
  formFields?: FormField[];
}

interface RequiredField {
  path: string;
  value: any;
  required: boolean;
}

type CompletionStatus = "completed" | "partial";

// Screen Navigation Item Interface


/**
 * Auto-save status indicator component
 */


/**
 * Screen Navigation Component for AllScreenView
 */


/**
 * WorkflowLayout component for consistent workflow screen layout
 */
const WorkflowLayout: React.FC<WorkflowLayoutProps> = ({
  children,
  onNext,
  onBack,
  disableNext = false,
  nextButtonText = "Continue",
  backButtonText = "Back",
  hideBackButton = false,
  hideNextButton = false,
  isLoading = false,
  isNextLoading: externalNextLoading,
  isBackLoading: externalBackLoading,
}) => {
  const {
    getStepStage,
    getStepsInStage,
    isFirstScreenOfStage,
    getStageTitleDescription,
    isLastScreenOfStage,
    navigateToNextScreen,
    navigateToPreviousScreen,
    getCurrentStepData,
    stageCompleted,
    handleEnableStage,
    currentScreenDetails,
    validationErrors,
    workflowDefinition,
    currentStep,
    currentScreen,
    formData,
    setShowConfirmationModal,
    confirmationData,
    isConfirmationValid,
    setConfirmationValidation,
    emailVerified,
    showWelcomePopup,
    setEmailVerified,
    emailId,
    showPopupConfirmationModal,
    setShowPopupConfirmationModal,
    handlePopupConfirmSubmission,
    showCompanyNameModal,
    setShowCompanyNameModal,
    hideInstructions,
    isPopupConfirming,
    currentStage,
    showUboConfirmationModal,
    dealOwnerSubmisssionPopup,
    showAcraConfirmationDetails,
    firstStage,
    instanceStatus,
    // New dynamic validation methods
    shouldSkipValidation,
    shouldValidateCurrentStage,
    getSignatureKeyForStage,
    getPreviousStage,
    onboardingType,
    eventTrackingType,
    apiVersion,
    hasDealOwnerLoggedIn,
    dealOwnerEmail,
    showAllScreens,
    // Navigation helpers
    scrollToStepScreen,
    loadedScreens,
    getScreenById,
    lastStepInView,
    lastScreenInView,
  } = useWorkflow();

  const { mixpanelEventTrack, logEvent } = LoggerFunctions();
  const { isSubmitting } = useForm();

  // Navigation state
  const [isNavVisible, setIsNavVisible] = useState(false);
  const [selectedScreen, setSelectedScreen] = useState<{ stepId: string, screenId: string } | null>(null);

  // Sync selected screen with current workflow state
  useEffect(() => {
    if (currentStep && currentScreen) {
      setSelectedScreen({ stepId: currentStep, screenId: currentScreen });
    }
  }, [currentStep, currentScreen]);

  // Also sync with lastStepInView/lastScreenInView if they're more reliable
  useEffect(() => {
    if (showAllScreens && lastStepInView && lastScreenInView) {
      setSelectedScreen({ stepId: lastStepInView, screenId: lastScreenInView });
    } else if (!showAllScreens && currentStep && currentScreen) {
      setSelectedScreen({ stepId: currentStep, screenId: currentScreen });
    }
  }, [showAllScreens, lastStepInView, lastScreenInView, currentStep, currentScreen]);

  // Generate navigation items for AllScreenView
  const generateNavItems = (): ScreenNavItem[] => {
    if (!showAllScreens || !workflowDefinition || loadedScreens.length === 0) {
      return [];
    }

    return loadedScreens.map(({ stepId, screenId }) => {
      const screen = getScreenById ? getScreenById(workflowDefinition, screenId) : null;
      const step = workflowDefinition.steps.find(s => s.id === stepId);

      // Active = currently in viewport (intersection observer updates lastStepInView/lastScreenInView)
      const isActive = (stepId === lastStepInView && screenId === lastScreenInView);

      return {
        stepId,
        screenId,
        screenName: screen?.name || screenId,
        stepName: step?.name || stepId,
        isActive,
        isCompleted: false,
      };
    });
  };

  const navItems = generateNavItems();

  // Handle screen navigation click
  const handleScreenNavClick = (stepId: string, screenId: string) => {
    // Update selected screen immediately for visual feedback
    setSelectedScreen({ stepId, screenId });

    const success = scrollToStepScreen(stepId, screenId);

    if (success) {
      // Auto-hide navigation on mobile after successful scroll
      if (useIsMobile()) {
        setTimeout(() => {
          setIsNavVisible(false);
        }, 300); // Small delay to show the selection
      }
    } else {
      // Reset selection if navigation failed
      console.warn('Navigation failed, resetting selection');
      // Don't reset immediately, let the useEffect handle it
    }
  };

  // Toggle navigation visibility
  const toggleNavVisibility = () => {
    setIsNavVisible(!isNavVisible);
  };

  // Close navigation when switching away from AllScreenView
  useEffect(() => {
    if (!showAllScreens) {
      setIsNavVisible(false);
    }
  }, [showAllScreens]);

  const isFieldFilled = (value: any): boolean => {
    if (value === null || value === undefined) return false;
    // if (typeof value === "string") return value.trim().length > 0;
    if (typeof value === "boolean") return true; // Boolean fields are always considered filled
    if (Array.isArray(value)) return value.length > 0;
    if (typeof value === "object") {
      // For hierarchical toggles and complex objects
      return (
        Object.keys(value).length > 0 &&
        Object.values(value).some((v) => isFieldFilled(v))
      );
    }
    return Boolean(value);
  };

  /**
   * Extract nested field values from hierarchical toggle fields
   */
  const extractHierarchicalFields = (
    fieldConfig: FormField,
    formData: Record<string, any>,
    fieldId: string
  ): RequiredField[] => {
    const requiredFields: RequiredField[] = [];
    const fieldValue = formData[fieldId];

    if (!fieldValue || !fieldConfig.steps) return requiredFields;

    // Check each step in the hierarchical toggle
    fieldConfig.steps.forEach((step) => {
      if (step.yesOption?.fields) {
        step.yesOption.fields.forEach((field) => {
          if (field.required || field.validations?.includes("required")) {
            const nestedPath = `${fieldId}.${step.yesOption!.dataKey}.${field.id}`;
            const nestedValue = fieldValue[step.yesOption!.dataKey]?.[field.id];
            requiredFields.push({
              path: nestedPath,
              value: nestedValue,
              required: true,
            });
          }
        });
      }

      if (step.noOption?.fields) {
        step.noOption.fields.forEach((field) => {
          if (field.required || field.validations?.includes("required")) {
            const nestedPath = `${fieldId}.${step.noOption!.dataKey}.${field.id}`;
            const nestedValue = fieldValue[step.noOption!.dataKey]?.[field.id];
            requiredFields.push({
              path: nestedPath,
              value: nestedValue,
              required: true,
            });
          }
        });
      }
    });

    return requiredFields;
  };

  /**
   * Extract fields from conditional field configurations
   */
  const extractConditionalFields = (
    conditionalConfig: FormField,
    formData: Record<string, any>
  ): RequiredField[] => {
    const requiredFields: RequiredField[] = [];

    if (!conditionalConfig.fields) return requiredFields;

    // Check if the conditional should be shown
    const dependentValue = formData[conditionalConfig.dependsOn!];
    const shouldShow = conditionalConfig.showWhen === dependentValue;

    if (shouldShow) {
      conditionalConfig.fields.forEach((field) => {
        const isRequired =
          field.required || field.validations?.includes("required");
        if (isRequired) {
          requiredFields.push({
            path: field.id,
            value: formData[field.id],
            required: true,
          });
        }
      });
    }

    return requiredFields;
  };

  /**
   * Get completion status for Mixpanel tracking
   */
  const getCompletionStatus = (
    currentScreenDetails: ScreenDetails | null | undefined,
    formData: Record<string, any> | null | undefined
  ): CompletionStatus => {
    if (!currentScreenDetails?.formFields || !formData) {
      return "partial";
    }

    const allRequiredFields: RequiredField[] = [];

    // Process each form field
    currentScreenDetails.formFields.forEach((field) => {
      // Skip fields that have enableWhen condition and aren't enabled
      if (field.enableWhen && !formData[field.enableWhen]) {
        return;
      }

      const isRequired =
        field.required || field.validations?.includes("required");

      if (field.type === "hierarchicalToggle" && isRequired) {
        // Handle hierarchical toggle fields
        const hierarchicalFields = extractHierarchicalFields(
          field,
          formData,
          field.id
        );
        allRequiredFields.push(...hierarchicalFields);
      } else if (field.type === "conditional") {
        // Handle conditional fields
        const conditionalFields = extractConditionalFields(field, formData);
        allRequiredFields.push(...conditionalFields);
      } else if (isRequired) {
        // Handle regular fields
        allRequiredFields.push({
          path: field.id,
          value: formData[field.id],
          required: true,
        });
      }
    });

    // Check if all required fields are filled
    const allFieldsFilled = allRequiredFields.every((field) =>
      isFieldFilled(field.value)
    );

    return allFieldsFilled ? "completed" : "partial";
  };

  // Rest of your existing WorkflowLayout logic...
  const [internalNextLoading, setInternalNextLoading] = useState(false);
  const [internalBackLoading, setInternalBackLoading] = useState(false);
  const [rejections, setRejections] = useState<string>("");
  const [showValidationModal, setShowValidationModal] = useState(false);
  const isMobile = useIsMobile();
  const [highlightedIcon, setHighlightedIcon] = useState(false);
  const stickyNotesIconRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const seenSmokeScreen = localStorage.getItem("seenSmokeScreen");
    if (!seenSmokeScreen && hasStickyNotes) {
      localStorage.setItem("seenSmokeScreen", "true");
      setHighlightedIcon(true);
    }
  }, []);

  const handleHideSmokeScreen = () => {
    setHighlightedIcon(false);
  };

  useEffect(() => {
    getStatus();
  }, [formData]);

  // Show validation modal when validation errors appear
  useEffect(() => {
    if (validationErrors.length > 0) {
      setShowValidationModal(true);
    }
  }, [validationErrors]);

  // Use external loading states if provided, otherwise use internal states
  const isNextLoading =
    externalNextLoading !== undefined
      ? externalNextLoading
      : internalNextLoading;
  const isBackLoading =
    externalBackLoading !== undefined
      ? externalBackLoading
      : internalBackLoading;

  const currentStepData = getCurrentStepData();
  const welcomePage = currentScreenDetails?.id == "welcome";

  const getAllStickyNotes = (): { instructions: Instruction[], title: string } => {
    if (!showAllScreens || !workflowDefinition || loadedScreens.length === 0) {
      // Return current screen's sticky notes
      return {
        instructions: currentScreenDetails?.stickyNotes?.instruction || [],
        title: currentScreenDetails?.stickyNotes?.title || ""
      };
    }

    // Collect all sticky notes from all loaded screens
    const allInstructions: Instruction[] = [];
    const titles: string[] = [];

    loadedScreens.forEach(({ stepId, screenId }) => {
      const screen = getScreenById ? getScreenById(workflowDefinition, screenId) : null;

      if (screen?.stickyNotes?.instruction) {
        // Add screen context to each instruction
        const screenInstructions = screen.stickyNotes.instruction.map(instruction => ({
          ...instruction,
          // Optionally add screen name as prefix to title for context
          title: instruction.title
        }));

        allInstructions.push(...screenInstructions);
      }

      // Collect unique titles
      if (screen?.stickyNotes?.title && !titles.includes(screen.stickyNotes.title)) {
        titles.push(screen.stickyNotes.title);
      }
    });

    return {
      instructions: allInstructions,
      title: titles.length > 0 ? titles.join(" | ") : "All Screen Instructions"
    };
  };

  // Get sticky notes from current screen details
  const { instructions: stickyNotes, title: stickyNotesTitle } = getAllStickyNotes();
  const hasStickyNotes = stickyNotes?.length > 0;

  const showProgressBar = () => {
    const currentStageValue = getStepStage(currentStep);
    if (welcomePage) return false;
    if (!currentStageValue) return false;
    if (hideOtpInputStatus.includes(instanceStatus)) return false;
    const currentStageStep = workflowDefinition?.steps.find(
      (step) => step.stage === currentStageValue
    );
    const currentStageInitialStatus = currentStageStep?.initialStatus;
    if (
      firstStage &&
      onboardingType === `${currentStageInitialStatus}_welcome_email`
    ) {
      return false;
    }
    return true;
  };

  /**
   * Enhanced logic to determine if back button should be hidden
   */
  const shouldHideBackButton = (): boolean => {
    if (hideBackButton) return true;
    if (showAllScreens) return true;
    // Get current stage information
    const currentStageValue = getStepStage(currentStep);
    if (!currentStageValue) return isFirstScreenOfStage();

    // Always hide back button on first screen of first stage
    if (isFirstScreenOfStage() && firstStage) return true;

    // Enhanced logic for dynamic validation scenarios
    if (onboardingType) {
      const currentStageStep = workflowDefinition?.steps.find(
        (step) => step.stage === currentStageValue
      );
      const currentStageSignatureKey = currentStageStep?.signatureKey;
      const currentStageInitialStatus = currentStageStep?.initialStatus;

      if (currentStageSignatureKey && currentStageInitialStatus) {
        if (onboardingType === `${currentStageInitialStatus}_welcome_email`) {
          return false;
        }

        // For other stages where validation is skipped, hide back button on first screen
        if (shouldSkipValidation && shouldSkipValidation(currentStageValue)) {
          return isFirstScreenOfStage();
        }
      }
    }

    return isFirstScreenOfStage();
  };

  /**
   * Enhanced logic to determine the next button text
   */
  const getNextButtonText = (): string => {
    if (showAllScreens) return "Submit";
    if (nextButtonText !== "Continue") {
      return nextButtonText;
    }
    if (welcomePage) {
      return "Get Started";
    }
    const isLastScreen = isLastScreenOfStage();
    const shouldValidate = shouldValidateCurrentStage();

    // Show "Submit" for last screen of stage where validation happens
    if (isLastScreen && shouldValidate) {
      return "Submit";
    }

    return "Continue";
  };

  const handleNext = async () => {
    const completionStatus = getCompletionStatus(
      currentScreenDetails,
      formData
    );
    const eventName = `${eventTrackingType}-${currentScreenDetails?.component}`
    mixpanelEventTrack(
      eventName,
      {
        stage: currentStage,
        screen: currentScreenDetails?.component,
        onboardingType: onboardingType,
        step: currentStep,
        completionStatus: completionStatus,
      }
    );
    logEvent(eventName, {});
    if (onNext) {
      try {
        setInternalNextLoading(true);
        await Promise.resolve(onNext());
      } catch (error) {
        console.error("Error in next handler:", error);
      } finally {
        setInternalNextLoading(false);
      }
    } else {
      navigateToNextScreen();
    }
  };

  const handleBack = async () => {
    const isLastScreen = isLastScreenOfStage();

    if (onBack) {
      try {
        setInternalBackLoading(true);
        await Promise.resolve(onBack());
      } catch (error) {
        console.error("Error in back handler:", error);
      } finally {
        setInternalBackLoading(false);
      }
    } else {
      navigateToPreviousScreen();
    }
  };

  const getStatus = () => {
    const statusKeys = formData.status
      ? Object.keys(formData.status).filter(
        (key) => formData.status[key]?.current_status == "rejected"
      )
      : [];
    const rejects: string[] = [];
    if (statusKeys.length > 0) {
      statusKeys.forEach((key) => {
        const rejection = formData.status[key]?.reason;
        rejects.push(rejection);
      });
    }

    setRejections(rejects.join("\n\n"));
  };

  const handleCloseValidationModal = () => {
    setShowValidationModal(false);
  };

  const handleCancelConfirmation = () => {
    setShowConfirmationModal(false);
  };

  const handlePopupSubmit = () => {
    handlePopupConfirmSubmission();
  };

  const handlePopupClose = () => {
    setShowPopupConfirmationModal(false);
  };

  function getStageCompletedSuccessMessage(
    stepId: string,
    workflowDef: WorkflowDefinition | null
  ): string {
    if (!workflowDef) return "";

    const step = workflowDef.steps.find((s) => s.id === stepId);
    if (!step) return "";

    // If step has stageSuccessMessage, return it
    if (step.stageSuccessMessage) return step.stageSuccessMessage;

    // Find the emailTemplateId from previous steps
    const stepIndex = workflowDef.steps.findIndex((s) => s.id === stepId);

    for (let i = stepIndex - 1; i >= 0; i--) {
      const prevStep = workflowDef.steps[i];
      if (prevStep.stageSuccessMessage) {
        return prevStep.stageSuccessMessage;
      }
    }

    // Fallback to first step's stageSuccessMessage or default
    return (
      workflowDef.steps[0]?.stageSuccessMessage ||
      "You have successfully submitted your details."
    );
  }

  function getStageSuccessMessage(
    currentStageValue: string,
    workflowDefinition: WorkflowDefinition | null
  ): any {
    // Check if workflowDefinition and steps exist
    if (
      !workflowDefinition ||
      !workflowDefinition.steps ||
      !Array.isArray(workflowDefinition.steps)
    ) {
      console.warn("Invalid workflow definition provided");
      return null;
    }

    // Check if currentStageValue is provided
    if (!currentStageValue) {
      console.warn("No current stage value provided");
      return null;
    }

    // Find the step that contains the currentStageValue in its successStages array
    const matchingStep = workflowDefinition.steps.find((step) => {
      return (
        step.successStages &&
        Array.isArray(step.successStages) &&
        step.successStages.includes(currentStageValue)
      );
    });

    // If matching step found, return its stageSuccessMessage
    if (matchingStep && matchingStep.stageSuccessMessage) {
      return matchingStep.stageSuccessMessage;
    }

    // If no matching step found, log warning and return null
    console.warn(
      `No step found with currentStageValue "${currentStageValue}" in successStages`
    );
    return null;
  }

  const autoSaveComponent = () => {
    return (
      !stageCompleted &&
      !welcomePage &&
      workflowDefinition?.settings?.saveProgressAutomatically && (
        <AutoSaveIndicatorInline isSubmitting={isSubmitting} />
      )
    );
  };

  const showDescription = hideOtpInputStatus.includes(instanceStatus)
    ? false
    : getStageTitleDescription(currentStep)?.hideDetailsWhen?.includes(
      onboardingType
    )
      ? false
      : true;

  // Stage title — normally sits in the header row, but placement 5 hands that
  // space to the rebrand banner and drops the title into the Deal Owner row.
  const stageTitleBlock = (
    <div className="flex flex-col text-right md:pr-[20px] gap-1">
      <h1 className="text-xl md:text-2xl font-raleway font-semibold text-secondary tracking-tight">
        {getStageTitleDescription(currentStep)?.title}
      </h1>

      {(showDescription && !stageCompleted) && (
        <p className="text-base max-md:hidden text-gray-700">
          {getStageTitleDescription(currentStep)?.description}
        </p>
      )}
    </div>
  );

  // The Deal Owner row only renders while the stage is in progress, so keep the
  // title in the header once it's done — otherwise it would vanish entirely.
  const titleMovedToStatusRow = REBRAND_BANNER_PLACEMENT === 5 && !stageCompleted;

  return (
    <div className="relative max-md:h-[100dvh] overflow-hidden">
      <div className={`flex flex-col max-md:h-[100dvh] md:h-screen max-w-4xl gap-2 mx-auto transition-all duration-300`}>
        {/* Fixed progress bar at the top */}
        <div className="px-3 pt-4 pb-0 flex flex-col gap-1">
          <div className="max-md:flex flex-col">
            <div className="flex flex-row-reverse items-center justify-between">
              {/* Left side - Title (renders right; this row is row-reverse).
                  Under placement 5 it only moves out on md+, where the banner
                  actually takes over this space — mobile keeps it here. */}
              {titleMovedToStatusRow
                ? <div className="md:hidden">{stageTitleBlock}</div>
                : stageTitleBlock}

              {/* InCorp → Ascentium rebrand heads-up (self-expires 01/10/2026).
                  Placements 1, 2 & 5 live in the header, so they cost the form no
                  height. Row-reverse puts the banner between logo and title. */}
              {REBRAND_BANNER_PLACEMENT === 1 && (
                <RebrandNoticeBanner className="hidden md:block flex-1 min-w-0 mx-4" />
              )}
              {REBRAND_BANNER_PLACEMENT === 2 && (
                <RebrandNoticeBanner className="flex-1 min-w-0 mr-4" />
              )}
              {REBRAND_BANNER_PLACEMENT === 5 && (
                /* No flex-1: the banner sizes to its content rather than
                   stretching across the header's leftover width. */
                <RebrandNoticeBanner className="hidden md:block shrink min-w-0 ml-4" />
              )}

              {/* Right side - Logo — placement 2 hands its space to the banner */}
              {REBRAND_BANNER_PLACEMENT !== 2 && (
                <div className="flex flex-row-reverse items-center gap-2">
                  <div className="flex-shrink-0">
                    <Image
                      src={ascentiumLogo}
                      alt="Ascentium Logo"
                      width={80}
                      height={40}
                      className="object-contain md:w-[170px] md:h-[70px]"
                      priority
                    />
                  </div>
                </div>
              )}
            </div>
            {(showDescription && !stageCompleted) && (
              <p className="text-sm md:hidden text-gray-700 text-right">
                {getStageTitleDescription(currentStep)?.description}
              </p>
            )}
          </div>
          {showProgressBar() && !stageCompleted && (
            <ProgressBar />
          )}
        </div>
        {!stageCompleted && (
          <div className="flex justify-between items-center px-3 py-2 border-1">
            <div className="flex items-center gap-3">
              {hasDealOwnerLoggedIn && (
                <span
                  className={`inline-block w-fit md:px-3 md:py-1.5 rounded-sm text-xs font-semibold ${hasDealOwnerLoggedIn &&
                    "bg-orange-100 text-orange-700 border border-orange-200"
                    }`}
                >
                  {hasDealOwnerLoggedIn && (
                    <div className="flex items-center gap-1">
                      <Briefcase className="w-4 h-4" />
                      Deal Owner
                    </div>
                  )}
                </span>
              )}
              {autoSaveComponent()}
            </div>

            {/* Placement 3 — this row's spare width, also free of height cost */}
            {REBRAND_BANNER_PLACEMENT === 3 && (
              <RebrandNoticeBanner className="flex-1 min-w-0 mx-3" />
            )}

            {/* Right group — toggle first, then the stage title on the far right
                (placement 5 parks the title here; the banner took its header slot) */}
            <div className="flex items-center gap-4">
              {!verificationStatus.includes(instanceStatus) &&
                <FlowToggle />
              }
              {titleMovedToStatusRow && (
                <div className="hidden md:block min-w-0">{stageTitleBlock}</div>
              )}
            </div>
          </div>
        )}

        {/* Placement 4 — its own row; the only one that takes height from the form */}
        {REBRAND_BANNER_PLACEMENT === 4 && (
          <RebrandNoticeBanner className="px-3" />
        )}

        <div className="flex-1 overflow-hidden flex flex-col max-md:px-4">
          <div className="bg-white rounded-sm border border-1 border-input flex flex-col flex-1 overflow-hidden">
            {stageCompleted ? (
              <div className="w-full flex flex-col flex-1 overflow-hidden">
                <div className="bg-green-50 p-6 flex flex-col items-center relative">
                  <CheckCircle2 className="text-green-500 w-16 h-16 mb-2" />
                  <h2 className="text-2xl font-bold text-gray-800 text-center">
                    {"Success"}
                  </h2>
                </div>

                <div className="p-4 flex-1 overflow-auto">
                  <div className="flex flex-col gap-10 py-6 h-full items-center md:max-w-2xl md:mx-auto">
                    <h2 className="text-xl font-medium text-gray-800 text-center">
                      {getStageSuccessMessage(
                        instanceStatus,
                        workflowDefinition
                      )?.title || "Success"}
                    </h2>
                    <p className="text-gray-700 text-center">
                      {
                        getStageSuccessMessage(
                          instanceStatus,
                          workflowDefinition
                        )?.description
                      }
                    </p>
                  </div>
                </div>

                <div className="sticky bottom-0 bg-white">
                  <div className="bg-gray-50 px-6 py-3 text-center text-xs text-gray-500">
                    {getStageSuccessMessage(instanceStatus, workflowDefinition)
                      ?.noteText ||
                      "For any queries, please contact our support team"}
                  </div>
                </div>
              </div>
            ) : failureStatus.includes(instanceStatus) ? (
              <div className="bg-white h-full flex items-center justify-center md:px-14 px-4">
                <div className="text-center">
                  <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100 mb-4">
                    <AlertCircle className="h-6 w-6 text-red-600" />
                  </div>
                  <h3 className="text-xl font-semibold text-gray-900 mb-3">
                    Session Expired
                  </h3>
                </div>
              </div>
            ) : (
              <div className="flex flex-col flex-1 overflow-hidden">
                {/* Scrollable content area */}
                <div
                  data-scroll-container="true"
                  className={`h-full overflow-auto ${!welcomePage && "p-4 sm:p-8"}`}
                >
                  {/* Loading State */}
                  {isLoading ? (
                    <div className="flex justify-center items-center py-12">
                      <Loader2 className="animate-spin text-primary h-8 w-8" />
                    </div>
                  ) : (
                    <div className="space-y-6 h-full">
                      {(workflowDefinition?.workflowNote ||
                        workflowDefinition?.workflowInformation) && (
                          <div className="flex flex-col gap-4">
                            {workflowDefinition?.workflowNote && (
                              <p className="text-xs text-gray-500 bg-gray-50 px-4 py-2 rounded-sm text-center italic">
                                {workflowDefinition?.workflowNote}
                              </p>
                            )}
                            {workflowDefinition?.workflowInformation && (
                              <p className="text-xs text-accent bg-blue-50 px-4 py-1 rounded-sm text-center italic">
                                {workflowDefinition?.workflowInformation}
                              </p>
                            )}
                          </div>
                        )}

                      {/* Current Screen Content */}
                      <div className="h-fit pb-4">
                        {children}
                      </div>
                    </div>
                  )}
                </div>

                {/* Sticky navigation buttons */}
                <div className="sticky bottom-0 z-40 bg-white border-t py-4 shadow-sm border-gray-200">
                  <div className="flex justify-between px-4">
                    {/* Screen Navigation Toggle - Only show when showAllScreens is true */}
                    {showAllScreens && (
                      <ScreenNavigation
                        navItems={navItems}
                        onScreenClick={handleScreenNavClick}
                        isVisible={isNavVisible}
                        onToggleVisibility={toggleNavVisibility}
                        selectedScreen={selectedScreen}
                      />
                    )}

                    {/* Back Button */}
                    {!shouldHideBackButton() && (
                      <Button
                        variant="outline"
                        onClick={handleBack}
                        loading={isBackLoading}
                        disabled={isBackLoading || isLoading}
                        className="flex items-center"
                      >
                        <ChevronLeft size={16} className="mr-2" />
                        {backButtonText}
                      </Button>
                    )}

                    {/* Spacer when back button is hidden */}
                    {shouldHideBackButton() && <div></div>}

                    <div className="flex gap-5 justify-end z-[999] items-center w-full">
                      {isMobile && !hideInstructions && (
                        <InstructionsComponent
                          ref={stickyNotesIconRef}
                          instructions={stickyNotes}
                          hasInstructions={hasStickyNotes}
                          highlightedIcon={highlightedIcon}
                          handleHideSmokeScreen={handleHideSmokeScreen}
                          // topText={stickyNotesTitle}
                          hideBounce={true}
                        />
                      )}
                      {!hideNextButton && (
                        <Button
                          onClick={handleNext}
                          loading={isNextLoading}
                          disabled={disableNext || isNextLoading || isLoading}
                          className="flex items-center"
                        >
                          {getNextButtonText()}
                          <ChevronRight size={16} className="ml-2" />
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Your existing floating elements... */}
        {/* Combined Sticky Notes Icon with Chat Popup */}
        {hasStickyNotes &&
          !stageCompleted &&
          !isMobile &&
          !hideInstructions && (
            <div className="fixed right-4 z-[99] bottom-10 max-md:bottom-20">
              <InstructionsComponent
                ref={stickyNotesIconRef}
                instructions={stickyNotes}
                hasInstructions={hasStickyNotes}
                highlightedIcon={highlightedIcon}
                handleHideSmokeScreen={handleHideSmokeScreen}
              // topText={stickyNotesTitle}
              />
            </div>
          )}

        {showWelcomePopup && (
          <div className="fixed right-4 z-[99] bottom-10 max-md:bottom-20">
            <ClientOnboardingPortal />
          </div>
        )}

        {/* Email Verification - Only show when conditions are met */}
        {!emailVerified &&
          emailId &&
          !stageCompleted &&
          !showWelcomePopup &&
          !hideOtpInputStatus?.includes(instanceStatus) && (
            <EmailVerification
              emailId={emailId}
              emailVerified={emailVerified}
              setEmailVerified={setEmailVerified}
              className="mb-6"
              apiVersion={apiVersion}
            />
          )}

        {showAcraConfirmationDetails && <ShowAcraConfirmation />}
        {/* UBO Confirmation Modal */}
        {showUboConfirmationModal && <UBOConfirmationModal />}
        {dealOwnerSubmisssionPopup && <AdminPermissionModal />}

        {/* Popup Confirmation Modal */}
        <PopupConfirmationModal
          isOpen={showPopupConfirmationModal}
          onClose={handlePopupClose}
          onSubmit={handlePopupSubmit}
          isLoading={isPopupConfirming}
        />

        {/* Validation Error Modal */}
        <ValidationErrorModal
          errors={validationErrors}
          isOpen={showValidationModal}
          onClose={handleCloseValidationModal}
        />
        <CompanyNameCheckModal
          isOpen={showCompanyNameModal.open}
          type={showCompanyNameModal.type}
          onClose={() =>
            setShowCompanyNameModal({ open: false, type: showCompanyNameModal.type, proceedCallback: null })
          }
          onProceed={showCompanyNameModal.proceedCallback ?? undefined}
        />
      </div>
    </div>
  );
};

export default WorkflowLayout;