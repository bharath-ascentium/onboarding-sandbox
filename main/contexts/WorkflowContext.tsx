/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useRouter, useSearchParams } from "next/navigation";
import React, {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { toast } from "sonner";
import appConfig from "@/configs/app.config";
import {
  FormField,
  normalizeValue,
  redirectionURLByPersistingQuery,
  Screen,
  stageDetails,
  ValidationError,
  WorkflowContextType,
  WorkflowDefinition,
  WorkflowStep,
} from "@incorp-inc/commons-package";
import { Loader2 } from "lucide-react";
import { successStages, verificationStatus } from "../utils/constants";
import { useWorkflowValidation } from "../hooks/useWorkFlowValidation";
import {
  auditEvent,
  decryptToken,
  redisEmailFlowHandler,
  serverEnvKeys,
} from "../utils/serverFunctionUtils";
import { extractFormFieldIds } from "../utils/workflowUtils";
import { getLocalSessionWithExpiry } from "../utils/sessionHandler";
import type { CompanyNameCheckResult } from "../utils/companyNameCheck";
export type LoadedScreen = { stepId: string; screenId: string };
// Extended WorkflowContextType with validation and confirmation
interface ExtendedWorkflowContextType extends WorkflowContextType {
  validationErrors: ValidationError[];
  updatedProgress: number;
  isValidating: boolean;
  validateCurrentStep: () => Promise<boolean>;
  validateCurrentStageOnly: () => Promise<boolean>;
  validateCurrentStepOnly: () => Promise<boolean>;
  validateCurrentAndPreviousStages: (
    workflowDefinition: any,
    currentStepId: string,
    currentStage: string
  ) => Promise<boolean>,
  authToken: string;
  shouldShowScreen: (
    screen: any,
    formData: any,
    onboardingType?: string
  ) => boolean;
  filterVisibleScreens: (
    screens: any[],
    formData: any,
    onboardingType?: string
  ) => any[];
  clearValidationErrors: () => void;
  formFieldIds: any;
  showConfirmationModal: boolean;
  setShowConfirmationModal: (show: boolean) => void;
  handleConfirmSubmission: () => void;
  isConfirming: boolean;
  confirmationData: ConfirmationData | null;
  getStageForStep: (stepId: string, workflowDef: WorkflowDefinition) => string | null;
  isConfirmationValid: boolean;
  setConfirmationValidation: (isValid: boolean, data: ConfirmationData) => void;
  emailVerified?: boolean;
  emailId?: string;
  setEmailVerified: (verified: boolean) => void;
  showPopupConfirmationModal: boolean;
  setShowPopupConfirmationModal: (show: boolean) => void;
  dealOwnerSubmisssionPopup: boolean;
  setDealOwnerSubmisssionPopup: (show: boolean) => void;
  handlePopupConfirmSubmission: () => void;
  isPopupConfirming: boolean;
  emailTemplateId?: string;
  setStageCompleted: (value: boolean) => void;
  // New methods for conditional flow
  getNextStep: (currentStepId: string) => WorkflowStep | null;
  isStepAccessible: (stepId: string) => boolean;
  shouldSkipDocumentation: () => boolean;
  setShowUboConfirmationModal: (show: boolean) => void;
  showUboConfirmationModal: boolean;
  firstStage: boolean;
  setErrors: (errors: Record<string, any>) => void;
  errors: Record<string, any>;
  getEmailLockedTimer: string;
  setGetEmailLockedTimer: any;
  setInstanceStatus: (status: string) => void;
  instanceStatus: string;
  setCurrentStage: (stage: string) => void;
  setEmailTemplateId: (templateId: string) => void;
  setInstanceId: (instanceId: string) => void;
  userName: string;
  cssicEmail: string;
  lastStage: boolean;
  companyNameProceedRef:any;
  companyNameCheckRef: any;
  // New dynamic validation methods
  shouldSkipValidation: (stage: string) => boolean;
  shouldValidateCurrentStage: () => boolean;
  getSignatureKeyForStage: (stage: string) => string | null;
  getPreviousStage: (stage: string) => string | null;
  onboardingType: string;
  setOnboardingType: (type: string) => void;
  collabrator: Collabrator;
  showWelcomePopup: boolean;
  setShowWelcomePopup: (show: boolean) => void;
  setUpdatedProgress: (progress: number) => void;
  getStepStage: (stepId: string) => string | null;
  getStepsInStage: (stage: string) => string[];
  isFirstScreenOfStage: () => boolean;
  isLastScreenOfStage: () => boolean;
  getStageTitleDescription: (stepId: string) => stageDetails;
  uniqueId: string;
  checkTerms: boolean;
  setCheckTerms: (checkTerms: boolean) => void;
  setCompletedAcraAttempts: (attempts: number) => void;
  completedAcraAttempts: number;
  showAcraConfirmationDetails: boolean;
  setShowAcraConfirmationDetails: (show: boolean) => void;
  setApiVersion: (version: string) => void;
  apiVersion: string;
  dealOwnerEmail: string;
  setDealOwnerEmail: (email: string) => void;
  eventTrackingType: string;
  hasDealOwnerLoggedIn: boolean;
  setCurrentLoggedEmail: (email: string) => void;
  currentLoggedEmail: string;
  // New scroll/stack navigation helper (side-effect free)
  computeNextForScroll: (
    fromStepId: string,
    fromScreenId: string
  ) => {
    next: { stepId: string; screenId: string } | null;
    boundaryReached: boolean;
    endOfFlow: boolean;
  };
  // New: track last rendered screen in UI
  lastStepInView: string;
  lastScreenInView: string;
  updateLastScreenInView: (stepId: string, screenId: string) => void;
  // New in-page scroll helpers
  registerScreenRef: (
    stepId: string,
    screenId: string,
    el: HTMLElement | null
  ) => void;
  scrollToStepScreen: (
    stepId: string,
    screenId: string,
    opts?: { fieldId?: string }
  ) => boolean;
  setShowAllScreens: (showAll: boolean) => void;
  showAllScreens: boolean;
  setCurrentStep: (stepId: string) => void;
  setCurrentScreen: (screenId: string) => void;
  setHideInstructions: (hide: boolean) => void;
  hideInstructions: boolean;
  setDealName: (name: string) => void;
  dealName: string;
  loadedScreens: LoadedScreen[];
  setLoadedScreens: any;
  envKeys: Record<string, string>;
  setEnvKeys: any;
  // UEN confirmation state
  uenCtaLoading: boolean;
  setUenCtaLoading: (show: boolean) => void;
  uenCtaResults: any;
  setUenCtaResults: (results: any) => void;
  showUenResultsModal: boolean;
  setShowUenResultsModal: (show: boolean) => void;
  showCompanyNameModal: { open: boolean; type: "not_checked" | "not_available"; proceedCallback: (() => void) | null };
  setShowCompanyNameModal: (val: { open: boolean; type: "not_checked" | "not_available"; proceedCallback: (() => void) | null }) => void;
}

interface ConfirmationData {
  isChecked: boolean;
  name: string;
  date: Date;
}

// Create the context with default values
export const WorkflowContext = createContext<ExtendedWorkflowContextType>({
  currentJurisdiction: "",
  workflowVersion: 0,
  currentStep: "",
  currentScreen: "",
  lastAccessedStep: "",
  lastAccessedScreen: "",
  completedSteps: {},
  workflowDefinition: null,
  isLoading: true,
  instanceId: "",
  setCurrentJurisdiction: () => { },
  setWorkflowVersion: () => { },
  navigateToNextScreen: () => { },
  navigateToPreviousScreen: () => { },
  navigateToScreen: () => { },
  markStepComplete: () => { },
  getStepProgress: () => 0,
  getTotalProgress: () => 0,
  getCurrentScreenData: () => null,
  getCurrentStepData: () => null,
  getScreenById: () => null,
  getStepById: () => null,
  currentScreenDetails: null,
  currentStepDetails: null,
  stageCompleted: false,
  handleEnableStage: () => { },
  currentStage: "",
  validationErrors: [],
  validateCurrentAndPreviousStages: async () => false,
  isValidating: false,
  validateCurrentStep: async () => false,
  validateCurrentStageOnly: async () => false,
  validateCurrentStepOnly: async () => false,
  clearValidationErrors: () => { },
  formFieldIds: {},
  showConfirmationModal: false,
  setShowConfirmationModal: () => { },
  handleConfirmSubmission: () => { },
  formData: {},
  setFormData: () => { },
  isConfirming: false,
  confirmationData: { isChecked: false, name: "", date: new Date() },
  isConfirmationValid: false,
  setConfirmationValidation: () => { },
  emailVerified: true,
  emailId: "",
  authToken: "",
  setEmailVerified: () => { },
  showPopupConfirmationModal: false,
  setShowPopupConfirmationModal: () => { },
  handlePopupConfirmSubmission: () => { },
  isPopupConfirming: false,
  emailTemplateId: "",
  setStageCompleted: () => { },
  // New methods
  getNextStep: () => null,
  isStepAccessible: () => true,
  shouldSkipDocumentation: () => false,
  setShowUboConfirmationModal: () => { },
  showUboConfirmationModal: false,
  firstStage: true,
  setErrors: () => { },
  errors: {},
  getEmailLockedTimer: "",
  setGetEmailLockedTimer: () => { },
  instanceStatus: "",
  setInstanceStatus: () => { },
  setCurrentStage: () => { },
  setEmailTemplateId: () => { },
  setInstanceId: () => { },
  userName: "",
  cssicEmail: "",
  lastStage: false,
  // New dynamic validation methods
  shouldSkipValidation: () => false,
  shouldValidateCurrentStage: () => true,
  getSignatureKeyForStage: () => null,
  getPreviousStage: () => null,
  onboardingType: "",
  setOnboardingType: () => { },
  collabrator: {},
  showWelcomePopup: false,
  setShowWelcomePopup: () => { },
  updatedProgress: 0,
  setUpdatedProgress: () => { },
  getStepStage: () => null,
  getStepsInStage: () => [],
  isLastScreenOfStage: () => false,
  getStageTitleDescription: () => ({ title: "", description: "" }),
  isFirstScreenOfStage: () => false,
  uniqueId: "",
  checkTerms: false,
  setCheckTerms: () => { },
  setCompletedAcraAttempts: () => { },
  completedAcraAttempts: 0,
  setShowAcraConfirmationDetails: () => { },
  showAcraConfirmationDetails: false,
  setApiVersion: () => { },
  apiVersion: "",
  dealOwnerEmail: "",
  setDealOwnerEmail: () => { },
  dealOwnerSubmisssionPopup: false,
  setDealOwnerSubmisssionPopup: () => { },
  eventTrackingType: "",
  hasDealOwnerLoggedIn: false,
  setCurrentLoggedEmail: () => { },
  currentLoggedEmail: "",
  // New scroll/stack navigation helper (side-effect free)
  computeNextForScroll: () => ({
    next: null,
    boundaryReached: false,
    endOfFlow: true,
  }),
  // New defaults
  lastStepInView: "",
  lastScreenInView: "",
  updateLastScreenInView: () => { },
  registerScreenRef: () => { },
  scrollToStepScreen: () => false,
  setShowAllScreens: () => { },
  showAllScreens: true,
  setCurrentStep: (stepId: string) => { },
  setCurrentScreen: (screenId: string) => { },
  setHideInstructions: (hide: boolean) => { },
  hideInstructions: false,
  setDealName: () => { },
  dealName: "",
  getStageForStep: () => null,
  shouldShowScreen: () => false,
  filterVisibleScreens: () => [],
  loadedScreens: [],
  setLoadedScreens: (screens: LoadedScreen[]) => {
  },
  envKeys: {},
  setEnvKeys: () => { },
  //UEN confirmation state
  uenCtaLoading: false,
  setUenCtaLoading: () => { },
  uenCtaResults: {},
  setUenCtaResults: () => { },
  showUenResultsModal: false,
  setShowUenResultsModal: () => { },
  showCompanyNameModal: { open: false, type: "not_checked", proceedCallback: null },
  setShowCompanyNameModal: () => { },
  companyNameProceedRef: null,
  companyNameCheckRef: null,
});

interface WorkflowProviderProps {
  children: ReactNode;
  initialStep?: string;
  initialScreen?: string;
}
export interface Collabrator {
  name?: string;
  email?: string;
  accessType?: string;
}

/**
 * WorkflowProvider component for managing workflow state
 * @param {Object} props - Component props
 * @param {ReactNode} props.children - Child components
 * @returns {JSX.Element} WorkflowProvider component
 */
export const WorkflowProvider: React.FC<WorkflowProviderProps> = ({
  children,
  initialStep,
  initialScreen,
}) => {
  const [currentJurisdiction, setCurrentJurisdiction] = useState<string>("sg");
  const [confirmationData, setConfirmationData] =
    useState<ConfirmationData | null>(null);
  const [isConfirmationValid, setIsConfirmationValid] =
    useState<boolean>(false);
  const [updatedProgress, setUpdatedProgress] = useState(10);
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [workflowVersion, setWorkflowVersion] = useState<number>(
    appConfig.workflows.sg.version
  );
  const [apiVersion, setApiVersion] = useState<string>(
    appConfig.workflows.sg.apiVersion
  );
  const [stageCompleted, setStageCompleted] = useState<boolean>(false);
  const [showConfirmationModal, setShowConfirmationModal] =
    useState<boolean>(false);
  const [isConfirming, setIsConfirming] = useState<boolean>(false);
  const [showPopupConfirmationModal, setShowPopupConfirmationModal] =
    useState<boolean>(false);
  const [dealOwnerSubmisssionPopup, setDealOwnerSubmisssionPopup] =
    useState<boolean>(false);
  const [isPopupConfirming, setIsPopupConfirming] = useState<boolean>(false);
  const [currentStep, setCurrentStep] = useState<string>(initialStep || "");
  const [currentScreen, setCurrentScreen] = useState<string>(
    initialScreen || ""
  );
  const [showCompanyNameModal, setShowCompanyNameModal] = useState<{
    open: boolean;
    type: "not_checked" | "not_available";
    proceedCallback: (() => void) | null;
  }>({ open: false, type: "not_checked", proceedCallback: null });
  const [showAcraConfirmationDetails, setShowAcraConfirmationDetails] =
    useState<boolean>(false);
  const [errors, setErrors] = useState<Record<string, any>>({});
  const [lastAccessedStep, setLastAccessedStep] = useState<string>(
    initialStep || ""
  );
  const [collabrator, setCollabrator] = useState<Collabrator>({});
  const [emailTemplateId, setEmailTemplateId] = useState<string>("");
  const [lastAccessedScreen, setLastAccessedScreen] = useState<string>(
    initialScreen || ""
  );
  const [currentStepDetails, setCurrentStepDetails] =
    useState<WorkflowStep | null>(null);
  const [currentScreenDetails, setCurrentScreenDetails] =
    useState<Screen | null>(null);
  const [completedSteps, setCompletedSteps] = useState<Record<string, boolean>>(
    {}
  );
  const [hideInstructions, setHideInstructions] = useState<boolean>(false);
  const [uniqueId, setUniqueId] = useState<string>("");
  const [showUboConfirmationModal, setShowUboConfirmationModal] =
    useState<boolean>(false);
  const [showWelcomePopup, setShowWelcomePopup] = useState<boolean>(false);
  const [instanceStatus, setInstanceStatus] = useState<string>("");
  const [emailId, setEmailId] = useState<string>("");
  const [getEmailLockedTimer, setGetEmailLockedTimer] = useState("");
  const [emailVerified, setEmailVerified] = useState<boolean>(true);
  const [userName, setUserName] = useState<string>("");
  const [currentStage, setCurrentStage] = useState<string>("");
  const [workflowDefinition, setWorkflowDefinition] =
    useState<WorkflowDefinition | null>(null);
  const [completedAcraAttempts, setCompletedAcraAttempts] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [instanceId, setInstanceId] = useState<string>(``);
  const [cssicEmail, setCssicEmail] = useState<string>("");
  const [formFieldIds, setFormFieldIds] = useState<any>({});
  const [onboardingType, setOnboardingType] = useState<string>("");
  const [checkTerms, setCheckTerms] = useState<boolean>(false);
  const [dealOwnerEmail, setDealOwnerEmail] = useState<string>("");
  const [loadedScreens, setLoadedScreens] = useState<LoadedScreen[]>([]);
  const [currentLoggedEmail, setCurrentLoggedEmail] = useState<string>("");
  const [dealName, setDealName] = useState<string>("");
  const router = useRouter();
  const searchParams = useSearchParams();
  const [lastStepInView, setLastStepInView] = useState<string>("");
  const [lastScreenInView, setLastScreenInView] = useState<string>("");
  // NEW: single-page vs paginated flow toggle
  const [showAllScreens, setShowAllScreens] = useState<boolean>(false);
  const [authToken, setAuthToken] = useState<string>("");
  const [envKeys, setEnvKeys] = useState<any>({})
  // UEN confirmation state
  const [uenCtaLoading, setUenCtaLoading] = useState(false);
  const [uenCtaResults, setUenCtaResults] = useState<any>({});
  const [showUenResultsModal, setShowUenResultsModal] = useState(false);

  // New: updater for last rendered screen in UI
  const updateLastScreenInView = useCallback(
    (stepId: string, screenId: string) => {
      setLastStepInView((prev) => (prev !== stepId ? stepId : prev));
      setLastScreenInView((prev) => (prev !== screenId ? screenId : prev));
    },
    []
  );

  // New: registry of rendered screen sections for smooth in-page scrolling
  const screenRefs = React.useRef<Map<string, HTMLElement | null>>(
    new Map()
  );

  const keyFor = (stepId: string, screenId: string) => `${stepId}:${screenId}`;

  const registerScreenRef = useCallback(
    (stepId: string, screenId: string, el: HTMLElement | null) => {
      const k = keyFor(stepId, screenId);
      if (el) screenRefs.current.set(k, el);
      else screenRefs.current.delete(k);
    },
    []
  );

  const cssEscape = (s: string) => {
    try {
      // @ts-ignore
      return (window.CSS && (CSS as any).escape) ? (CSS as any).escape(s) : s.replace(/[^a-zA-Z0-9_-]/g, "\\$&");
    } catch {
      return s;
    }
  };

  const scrollToStepScreen = useCallback(
    (stepId: string, screenId: string, opts?: { fieldId?: string }): boolean => {
      const el = screenRefs.current.get(keyFor(stepId, screenId));
      if (!el) return false;

      // Find the scrollable container (the div with overflow-auto in WorkflowLayout)
      const scrollContainer = document.querySelector('[data-scroll-container="true"]') as HTMLElement;

      if (!scrollContainer) {
        console.warn('Scroll container not found, falling back to element scrollIntoView');
        // Fallback to original behavior if container not found
        el.scrollIntoView({ behavior: "smooth", block: "start", inline: "nearest" });
      } else {
        // Calculate the position of the target element relative to the scroll container
        const containerRect = scrollContainer.getBoundingClientRect();
        const elementRect = el.getBoundingClientRect();

        // Calculate the scroll position needed
        const scrollTop = scrollContainer.scrollTop + (elementRect.top - containerRect.top) - 20; // 20px offset from top

        // Smooth scroll within the container
        scrollContainer.scrollTo({
          top: scrollTop,
          behavior: 'smooth'
        });
      }

      // Temporary highlight
      try {
        el.classList.add("ring-2", "ring-red-300");
        setTimeout(() => el.classList.remove("ring-2", "ring-red-300"), 1200);
      } catch { }

      // Try to focus the specific field (if provided) or first focusable element
      const selector = opts?.fieldId
        ? [
          `[data-field-id="${cssEscape(opts.fieldId)}"]`,
          `[name="${cssEscape(opts.fieldId)}"]`,
          `#${cssEscape(opts.fieldId)}`,
        ].join(",")
        : "input, select, textarea, [tabindex]:not([tabindex='-1'])";

      setTimeout(() => {
        const target: HTMLElement | null = el.querySelector(selector);
        if (target && typeof target.focus === "function") {
          try {
            target.focus({ preventScroll: true } as any);
          } catch {
            target.focus();
          }
        }
      }, 350);

      return true;
    },
    []
  );

  console.log(formData, 'FormData FormData')

  /**
   * Get the signature key for a given stage from workflow definition
   */
  const getSignatureKeyForStage = useCallback(
    (stage: string): string | null => {
      if (
        !workflowDefinition ||
        !workflowDefinition.steps ||
        !Array.isArray(workflowDefinition.steps)
      ) {
        return null;
      }

      // Find the step that has this stage
      const stepWithStage = workflowDefinition.steps.find(
        (step) => step && step.stage === stage
      );
      return stepWithStage?.signatureKey || null;
    },
    [workflowDefinition]
  );

  // 2. Fix getPreviousStage function
  const getPreviousStage = useCallback(
    (currentStage: string): string | null => {
      if (
        !workflowDefinition ||
        !workflowDefinition.steps ||
        !Array.isArray(workflowDefinition.steps)
      ) {
        return null;
      }

      const stages: string[] = [];
      let stageInProgress = "";

      // Collect all stages in order
      for (const step of workflowDefinition.steps) {
        if (step && step.stage && step.stage !== stageInProgress) {
          stageInProgress = step.stage;
          if (!stages.includes(stageInProgress)) {
            stages.push(stageInProgress);
          }
        }
      }

      const currentStageIndex = stages.findIndex(
        (stage) => stage === currentStage
      );
      return currentStageIndex > 0 ? stages[currentStageIndex - 1] : null;
    },
    [workflowDefinition]
  );

  // 3. Fix shouldSkipValidation function
  const shouldSkipValidation = useCallback(
    (targetStage: string): boolean => {
      if (
        !workflowDefinition ||
        !workflowDefinition.steps ||
        !Array.isArray(workflowDefinition.steps) ||
        !onboardingType
      ) {
        return false;
      }

      // Get target stage step and its initial status
      const targetStageStep = workflowDefinition.steps.find(
        (step) => step && step.stage === targetStage
      );
      const targetStageInitialStatus = targetStageStep?.initialStatus;

      // Generic logic: If onboarding type matches target stage's initial status
      if (
        onboardingType &&
        `${targetStageInitialStatus}_welcome_email` === onboardingType
      ) {
        return true;
        // Check if previous stage signature exists in formData
        // const hasPreviousStageSignature = formData?.signatureKeys?.some(
        //   (sig: { type: string }) =>
        //     sig && sig.type === previousStageSignatureKey
        // );

        // // If no previous stage signature, skip validation
        // if (!hasPreviousStageSignature) {
        //   return true;
        // }

        // If previous stage signature exists, don't skip validation
        return false;
      }

      return false;
    },
    [
      workflowDefinition,
      onboardingType,
      formData,
      getSignatureKeyForStage,
      getPreviousStage,
    ]
  );

  // 4. Fix shouldValidateCurrentStage function
  const shouldValidateCurrentStage = useCallback((): boolean => {
    if (
      !workflowDefinition ||
      !workflowDefinition.steps ||
      !Array.isArray(workflowDefinition.steps) ||
      !currentStep ||
      !onboardingType
    ) {
      return true;
    }
    // if (lastStage) {
    //   return true;
    // }

    const currentStageValue = getStageForStep(currentStep, workflowDefinition);
    if (!currentStageValue) return true;

    // Get current stage step and its details
    const currentStageStep = workflowDefinition.steps.find(
      (step) => step && step.stage === currentStageValue
    );

    const currentStageSignatureKey = currentStageStep?.signatureKey;
    const currentStageInitialStatus = currentStageStep?.initialStatus;

    if (currentScreenDetails?.isLastScreen && isLastScreenOfStage()) {
      return true
    }

    if (!currentStageSignatureKey || !currentStageInitialStatus) return true;

    // Generic logic: If onboarding type matches current stage initial status, always validate
    if (onboardingType === `${currentStageInitialStatus}_welcome_email`) {
      return true;
    }

    // For other cases, check if we should skip validation
    return shouldSkipValidation(currentStageValue);
  }, [
    workflowDefinition,
    currentStep,
    onboardingType,
    shouldSkipValidation,
    formData,
    getSignatureKeyForStage,
    getPreviousStage,
  ]);

  // 5. Fix shouldSkipStep function
  const shouldSkipStep = useCallback(
    (stepId: string): boolean => {
      // Check if workflowDefinition and skipSteps exist
      if (
        !workflowDefinition ||
        !workflowDefinition.skipSteps ||
        !Array.isArray(workflowDefinition.skipSteps)
      ) {
        return false;
      }

      // Check each hide rule in the array
      for (const hideRule of workflowDefinition.skipSteps) {
        if (
          hideRule &&
          stepId === hideRule.stepId &&
          formData[hideRule.dependsOn] === hideRule.hideWhen
        ) {
          return true;
        }
      }
      return false;
    },
    [formData, workflowDefinition]
  );

  // New method to check if documentation should be skipped
  const shouldSkipDocumentation = (): boolean => {
    // Check if any of the hide rules apply to current step
    for (const hideRule of workflowDefinition?.skipSteps) {
      if (
        shouldSkipStep(hideRule.stepId) &&
        currentStep === hideRule.currentStep
      ) {
        return true;
      }
    }
    return false;
  };

  const shouldSkipStepFromCurrentStep = (currentStepId: string): boolean => {
    for (const hideRule of workflowDefinition?.skipSteps) {
      if (
        currentStepId === hideRule.currentStep &&
        formData[hideRule.dependsOn] === hideRule.hideWhen
      ) {
        return true;
      }
    }
    return false;
  };

  // New method to check if a step is accessible based on business logic
  const isStepAccessible = (stepId: string): boolean => {
    if (!workflowDefinition) return false;

    // Use the shouldSkipStep function instead of inline logic
    if (shouldSkipStep(stepId)) {
      return false;
    }

    return true;
  };

  // New method to get the next accessible step
  const getNextStep = (currentStepId: string): WorkflowStep | null => {
    if (
      !workflowDefinition ||
      !workflowDefinition.steps ||
      !Array.isArray(workflowDefinition.steps)
    ) {
      return null;
    }

    const currentStepIndex = workflowDefinition.steps.findIndex(
      (step) => step && step.id === currentStepId
    );

    if (currentStepIndex === -1) return null;

    // Look for the next accessible step
    for (
      let i = currentStepIndex + 1;
      i < workflowDefinition.steps.length;
      i++
    ) {
      const nextStep = workflowDefinition.steps[i];
      if (nextStep && isStepAccessible(nextStep.id)) {
        return nextStep;
      }
    }

    return null; // No more accessible steps
  };

  const hasDealOwnerLoggedIn =
    dealOwnerEmail?.toLocaleLowerCase() ==
    currentLoggedEmail?.toLocaleLowerCase();

  useEffect(() => {
    if (dealOwnerEmail && hasDealOwnerLoggedIn) {
      setShowAllScreens(true);
    }
  }, [hasDealOwnerLoggedIn]);
  console.log(currentStage, 'ooooooooooooooooooooooooo')
  const redirectToPage = (path: string) => {
    const redirectionUrl = redirectionURLByPersistingQuery(
      "",
      `${process.env.NEXT_PUBLIC_DOMAIN_BASE_URL}${path}`
    );
    router.push(redirectionUrl as string);
  };
  const decryptUserToken = async (token: string) => {
    const userToken = token || searchParams?.get("k");
    if (userToken) {
      const decryptedData = await decryptToken(userToken);
      setInstanceId(decryptedData?.hsDealId);
      setEmailId(decryptedData?.email || "");
      setUserName(decryptedData?.name || "");
      setCssicEmail(decryptedData?.cssic || "");
      setOnboardingType(decryptedData?.onboardingType || "");
      setCollabrator(decryptedData?.collabrator || []);
      setDealOwnerEmail(decryptedData?.dealOwnerEmail || "");
      // setDealName(decryptedData?.dealName || "");
      setAuthToken(userToken);
      const sessionEmail = (await getLocalSessionWithExpiry(
        `auth_key_${decryptedData?.hsDealId}`
      )) as string | null;

      if (!sessionEmail) {
        setEmailVerified(false);
      } else if (
        sessionEmail &&
        ![decryptedData?.email, decryptedData?.dealOwnerEmail]
          .map((email) => email?.toLowerCase())
          .includes(sessionEmail.toLowerCase())
      ) {
        setEmailVerified(false);
      } else {
        setCurrentLoggedEmail(sessionEmail);
      }
      // if (sessionEmail && sessionEmail.toLowerCase() != dealOwnerEmail.toLowerCase() && verificationStatus.includes(instanceStatus)) {
      //   console.log(instanceStatus, "statusstatusstatus")
      //   setStageCompleted(true)
      // }
      // if (formData?.proposedNames) return;
      // setFormData({
      //   ...formData,
      //   agentEmail: decryptedData?.email,
      //   proposedNames: formData?.proposedNames
      //     ? formData?.proposedNames
      //     : [decryptedData?.dealName],
      // });
    }
  };

  const getWorkflowStages = useCallback(
    (workflowDef: WorkflowDefinition | null): string[] => {
      if (!workflowDef) return [];

      const stages: string[] = [];
      let currentStage = "";

      // Iterate through steps to collect stages in order
      for (const step of workflowDef.steps) {
        if (step.stage && step.stage !== currentStage) {
          currentStage = step.stage;
          if (!stages.includes(currentStage)) {
            stages.push(currentStage);
          }
        }
      }

      return stages;
    },
    []
  );

  const isFirstStage = useCallback(
    (currentStage: string, workflowDef: WorkflowDefinition | null): boolean => {
      const stages = getWorkflowStages(workflowDef);
      return stages.length > 0 && stages[0] === currentStage;
    },
    [getWorkflowStages]
  );

  const isLastStage = useCallback(
    (currentStage: string, workflowDef: WorkflowDefinition | null): boolean => {
      const stages = getWorkflowStages(workflowDef);
      return stages.length > 0 && stages[stages.length - 1] === currentStage;
    },
    [getWorkflowStages]
  );

  // Replace your manual firstStage calculation with:
  const firstStage = useMemo(() => {
    return isFirstStage(currentStage, workflowDefinition);
  }, [currentStage, workflowDefinition, isFirstStage]);

  const lastStage = useMemo(() => {
    return isLastStage(currentStage, workflowDefinition);
  }, [currentStage, workflowDefinition, isLastStage]);

  // Use the validation hook
  const {
    validationErrors,
    isValidating,
    validateStep,
    validateCurrentStage,
    validateCurrentAndPreviousStages,
    clearValidationErrors,
    shouldShowScreen, // Add this
    filterVisibleScreens, // Add this
  } = useWorkflowValidation({
    instanceId,
    currentStep,
    currentScreen,
    formData,
    setErrors,
    shouldSkipStep,
    workflowDefinition,
    onboardingType,
    instanceStatus
  });

  // Validation function for current step (legacy support)
  const validateCurrentStepOnly = async (): Promise<boolean> => {
    if (!workflowDefinition || !currentStep) {
      return false;
    }

    const stepData = workflowDefinition.steps.find(
      (step) => step.id === currentStep
    );

    if (!stepData) {
      return false;
    }

    return await validateStep(stepData);
  };

  // Enhanced validation function that validates current stage AND all previous stages
  const validateComprehensive = async (): Promise<boolean> => {
    if (!workflowDefinition || !currentStep) {
      return false;
    }

    // Use the comprehensive validation function
    return await validateCurrentAndPreviousStages(
      workflowDefinition,
      showAllScreens ? lastStepInView : currentStep,
      currentStage
    );
  };

  // Validation function for current stage only
  const validateCurrentStageOnly = async (): Promise<boolean> => {
    if (!workflowDefinition || !currentStep) {
      return false;
    }

    return await validateCurrentStage(workflowDefinition, currentStep);
  };

  const eventTrackingType =
    onboardingType == "onboarding_notstarted_welcome_email"
      ? "Onboarding"
      : currentStage;

  const setConfirmationValidation = (
    isValid: boolean,
    data: ConfirmationData
  ) => {
    setIsConfirmationValid(isValid);
    setConfirmationData(data);
  };

  // Helper function to check if current screen is last screen of stage
  const isLastScreenOfCurrentStage = (): boolean => {
    if (!workflowDefinition || !currentStep || !currentScreen) return false;

    const currentStage = getStageForStep(currentStep, workflowDefinition);
    if (!currentStage) return false;

    // Get all accessible steps in current stage
    const stepsInStage: string[] = [];
    let stageInProgress = "";

    for (const step of workflowDefinition.steps) {
      if (step.stage) {
        stageInProgress = step.stage;
      }
      if (stageInProgress === currentStage && isStepAccessible(step.id)) {
        stepsInStage.push(step.id);
      }
    }

    if (stepsInStage.length === 0) return false;

    // Get last accessible step of stage
    const lastStepId = stepsInStage[stepsInStage.length - 1];
    const lastStep = workflowDefinition.steps.find((s) => s.id === lastStepId);

    if (!lastStep) return false;

    // Check if current step is last step and current screen is last screen
    return (
      currentStep === lastStep.id &&
      currentScreen === lastStep.screens[lastStep.screens.length - 1].id
    );
  };

  // Handle confirmation submission
  const handleConfirmSubmission = async () => {
    setIsConfirming(true);

    try {
      // Set stage as completed
      setShowConfirmationModal(false);
      setTimeout(() => setStageCompleted(true), 1000);
    } catch (error) {
      console.error("Error during confirmation:", error);
    } finally {
      setIsConfirming(false);
    }
  };

  async function sendSubmissionEmail() {
    if (emailTemplateId) {
      let payload: any = {
        templateId: emailTemplateId,
        templateData: {
          recipientName: userName || "",
        },
      };
      if (!verificationStatus.includes(instanceStatus)) {
        await fetch(`/api/${apiVersion}/send-email`, {
          method: "POST",
          body: JSON.stringify({
            ...payload,
            instanceId: instanceId,
            lastStage: lastStage,
            jurisdiction: currentJurisdiction,
            apiVersion,
          }),
        });
      }
    }
    try {
      await redisEmailFlowHandler(`${instanceId}`, "delete");
      await localStorage.removeItem(`auth_key_${instanceId}`);
    } catch {
      console.error("Error in deleting");
    }
    // if (lastStage) {
    //   try {
    //     await fetch(`/api/${apiVersion}/case-creation?instanceId=${instanceId}&jurisdiction=${currentJurisdiction}&apiVersion=${apiVersion}`, {
    //       method: "GET",
    //     });
    //   } catch {
    //     console.error("Error in case creation");
    //   }
    // }

    const auditRecords: any = {};
    const processFields = (fields: FormField) => {
      if (!fields || !Array.isArray(fields)) return;
      fields.forEach((field) => {
        if (
          field.auditRecords === true &&
          field.id &&
          formData[field.id] !== undefined &&
          formData[field.id] !== null &&
          formData[field.id] !== ""
        ) {
          auditRecords[field.id] = formData[field.id];
        }

        // Process conditional fields
        if (field.type === "conditional" && field.fields) {
          processFields(field.fields);
        }

        // Process array fields
        if (field.type === "array" && field.itemFields) {
          processFields(field.itemFields);
        }

        // Process nested fields
        if (field.fields && Array.isArray(field.fields)) {
          processFields(field.fields);
        }
      });
    };
    // Process all steps and screens in the workflow
    if (workflowDefinition && workflowDefinition.steps) {
      workflowDefinition.steps.forEach((step: WorkflowStep) => {
        if (step.screens) {
          step.screens.forEach((screen: any) => {
            if (screen.formFields) {
              processFields(screen.formFields);
            }
          });
        }
      });
    }

    if (Object.keys(auditRecords).length > 0) {
      await auditEvent(
        `${eventTrackingType}-initial_formData_${instanceId}`,
        instanceId,
        currentJurisdiction,
        {
          ...auditRecords,
        },
        lastStage,
        apiVersion
      );
    }
  }


  const fetchEnvKeys = async () => {
    const response = await serverEnvKeys()
    setEnvKeys(response);
  }

  // [Previous useEffect and other methods remain the same...]
  useEffect(() => {
    const getUserWFInstance = async () => {
      decryptUserToken("");
    };

    const loadWorkflowDefinition = async () => {
      if (!currentJurisdiction || !workflowVersion || !apiVersion) return;

      setIsLoading(true);
      try {
        const response = await fetch(
          `/api/${apiVersion}/workflows/${currentJurisdiction}_incorporation-v${workflowVersion}`
        );
        const data = await response.json();
        setFormFieldIds(extractFormFieldIds(data));
        setWorkflowDefinition(data);

        if (instanceId) {
          const fetchDropOffStep = await fetch(
            `/api/${apiVersion}/workflows/current-step?id=${instanceId}&jurisdiction=${currentJurisdiction}`
          );
          const dropOffStep = await fetchDropOffStep.json();

          if (dropOffStep?.status) {
            setInstanceStatus(dropOffStep.status);
            if (successStages?.includes(dropOffStep.status) || (currentLoggedEmail && currentLoggedEmail.toLowerCase() !== dealOwnerEmail.toLowerCase() && verificationStatus.includes(dropOffStep.status))) {
              setStageCompleted(true);
            }
            if(workflowDefinition?.stageMapping.prelim_kyc.values.includes(onboardingType) && workflowDefinition?.stageMapping.onboarding.values.includes(dropOffStep.status)){
              setStageCompleted(true)
              setInstanceStatus("prelim_kyc_submitted")
            }
            //  if (successStages?.includes(dropOffStep.status) || (currentLoggedEmail!='' && currentLoggedEmail!=dealOwnerEmail && verificationStatus.includes(dropOffStep.status))) {
            //   setStageCompleted(true);
            // }
          }
          if (dropOffStep?.id) {
            setUniqueId(dropOffStep.id);
          }

          if (normalizeValue(dropOffStep?.checkedTermsAndConditions)) {
            setCheckTerms(
              normalizeValue(dropOffStep?.checkedTermsAndConditions)
            );
          } else {
            setShowWelcomePopup(true);
            setCheckTerms(false);
          }

          if (!lastAccessedScreen || !lastAccessedStep) {
            if (
              !dropOffStep.lastAccessedScreen &&
              !dropOffStep.lastAccessedStep
            ) {
              const initialStep = data.steps[0];
              const initialScreen = initialStep.screens[0];
              setCurrentStep(initialStep.id);
              setCurrentScreen(initialScreen.id);
              setLastAccessedStep(initialStep.id);
              setLastAccessedScreen(initialScreen.id);
              setShowWelcomePopup(true);
              setCompletedSteps({});
              redirectToPage(
                `/${currentJurisdiction}/${initialStep.id}/${initialScreen.path}`
              );
              return null;
            }

            const stepData = data.steps.find(
              (step: any) => step.id === dropOffStep.lastAccessedStep
            );
            const screenData = stepData?.screens.find(
              (screen: any) => screen.id === dropOffStep.lastAccessedScreen
            );

            if (stepData && screenData) {
              setCurrentStep(stepData.id);
              setCurrentScreen(screenData.id);
              setLastAccessedStep(stepData.id);
              setLastAccessedScreen(screenData.id);

              const updatedCompletedSteps: Record<string, boolean> = {};
              const lastAccessedStepIndex = data.steps.findIndex(
                (step: any) => step.id === stepData.id
              );

              if (lastAccessedStepIndex > 0) {
                for (let i = 0; i < lastAccessedStepIndex; i++) {
                  updatedCompletedSteps[data.steps[i].id] = true;
                }
              }

              const isLastScreenOfStep =
                screenData.id ===
                stepData.screens[stepData.screens.length - 1].id;

              if (isLastScreenOfStep) {
                updatedCompletedSteps[stepData.id] = true;
              }

              setCompletedSteps(updatedCompletedSteps);
              redirectToPage(
                `/${currentJurisdiction}/${stepData.id}/${screenData.path}`
              );
            }
          }
        }
      } catch (error) {
        console.error("Error loading workflow definition:", error);
      } finally {
        setIsLoading(false);
      }
    };


    getUserWFInstance();
    loadWorkflowDefinition();
    fetchEnvKeys();
    if (currentStep && workflowDefinition) {
      setCurrentStepDetails(getStepById(workflowDefinition, currentStep));
    }

    if (currentScreen && workflowDefinition) {
      setCurrentScreenDetails(getScreenById(workflowDefinition, currentScreen));
    }
  }, [
    currentJurisdiction,
    workflowVersion,
    router,
    currentStep,
    currentStage,
    currentScreen,
    instanceId,
    apiVersion,
  ]);

  const getStageForStep = (
    stepId: string,
    workflowDef: WorkflowDefinition | null
  ): string => {
    if (
      !workflowDef ||
      !workflowDef.steps ||
      !Array.isArray(workflowDef.steps)
    ) {
      return "";
    }

    const step = workflowDef.steps.find((s) => s && s.id === stepId);
    if (!step) return "";

    if (step.stage) return step.stage;

    const stepIndex = workflowDef.steps.findIndex((s) => s && s.id === stepId);

    for (let i = stepIndex - 1; i >= 0; i--) {
      const prevStep = workflowDef.steps[i];
      if (prevStep && prevStep.stage) {
        return prevStep.stage;
      }
    }

    return workflowDef.steps[0]?.stage || "default-stage";
  };

  const isStageChanging = (
    currentStepId: string,
    nextStepId: string
  ): boolean => {
    if (!workflowDefinition) return false;

    const currentStage = getStageForStep(currentStepId, workflowDefinition);
    const nextStage = getStageForStep(nextStepId, workflowDefinition);

    return currentStage !== nextStage;
  };

  const handlePopupConfirmSubmission = async () => {
    setIsPopupConfirming(true);

    try {
      setShowPopupConfirmationModal(false);
      setStageCompleted(true);
      sendSubmissionEmail();
      try {
        await auditEvent(
          `${eventTrackingType}-Submit`,
          instanceId,
          currentJurisdiction,
          {},
          false,
          apiVersion
        );
      } catch (error) {
        console.error("Error logging event:", error);
      }
    } catch (error) {
      console.error("Error during popup confirmation:", error);
    } finally {
      setIsPopupConfirming(false);
    }
  };

  const getStepStage = (stepId: string): string | null => {
    if (!workflowDefinition) return null;

    const step = workflowDefinition.steps.find((s) => s.id === stepId);
    if (!step) return null;

    // If step has explicit stage, use it
    if (step.stage) return step.stage;

    // If no explicit stage, find the last step before this one that has a stage
    const stepIndex = workflowDefinition.steps.findIndex(
      (s) => s.id === stepId
    );

    for (let i = stepIndex - 1; i >= 0; i--) {
      const prevStep = workflowDefinition.steps[i];
      if (prevStep.stage) {
        return prevStep.stage;
      }
    }

    // If no previous step has a stage, use the first step's stage or default
    return workflowDefinition.steps[0]?.stage || "default-stage";
  };

  const getStepsInStage = (stage: string): string[] => {
    if (!workflowDefinition) return [];

    const stepsInStage: string[] = [];
    let currentStage = "";

    for (const step of workflowDefinition.steps) {
      // Update current stage if this step has an explicit stage
      if (step.stage) {
        currentStage = step.stage;
      }

      // Add step to stage if it matches
      if (currentStage === stage) {
        stepsInStage.push(step.id);
      }
    }
    return stepsInStage;
  };
  const isLastScreenOfStage = (): boolean => {
    const currentStepData = getCurrentStepData();
    if (!workflowDefinition || !currentStepData || !currentScreen) return false;

    const currentStage = getStepStage(currentStep);
    if (!currentStage) return false;

    // Check if incorporationType is "new" - if so, treat shareholder step as the last step

    // For existing incorporation or when incorporationType is not "new", use normal flow
    // Get all steps in the current stage
    const stepsInCurrentStage = getStepsInStage(currentStage);

    if (stepsInCurrentStage.length === 0) return false;

    // Get the last step of the stage
    const lastStepIdInStage =
      stepsInCurrentStage[stepsInCurrentStage.length - 1];
    const lastStepInStage = workflowDefinition.steps.find(
      (s) => s.id === lastStepIdInStage
    );

    if (!lastStepInStage) return false;

    // Get the last accessible screen in the last step
    const lastAccessibleScreen = getLastAccessibleScreenInStep(lastStepInStage);

    // Check if we're on the last step and last accessible screen of that step
    return (
      currentStep === lastStepInStage.id &&
      lastAccessibleScreen &&
      currentScreen === lastAccessibleScreen.id
    );
  };

  function getStageTitleDescription(stepId: string): stageDetails {
    if (!workflowDefinition)
      return {
        title: "Onboarding Form",
      };

    const step = workflowDefinition.steps.find((s) => s.id === stepId);
    if (!step)
      return {
        title: "Onboarding Form",
      };

    // If step has stageDetails, return it
    if (step.stageDetails) return step.stageDetails;

    // Find the emailTemplateId from previous steps
    const stepIndex = workflowDefinition.steps.findIndex(
      (s) => s.id === stepId
    );

    for (let i = stepIndex - 1; i >= 0; i--) {
      const prevStep = workflowDefinition.steps[i];
      if (prevStep.stageDetails) {
        return prevStep.stageDetails;
      }
    }

    // Fallback to first step's stageDetails or default
    return (
      workflowDefinition.steps[0]?.stageDetails || {
        title: "Onboarding Form",
      }
    );
  }
  const isFirstScreenOfStage = (): boolean => {
    const currentStepData = getCurrentStepData();
    if (!workflowDefinition || !currentStepData || !currentScreen) return false;

    const currentStage = getStepStage(currentStep);
    if (!currentStage) return false;

    // Get all steps in the current stage
    const stepsInCurrentStage = getStepsInStage(currentStage);

    if (stepsInCurrentStage.length === 0) return false;

    // Get the first step of the stage
    const firstStepIdInStage = stepsInCurrentStage[0];
    const firstStepInStage = workflowDefinition.steps.find(
      (s) => s.id === firstStepIdInStage
    );

    if (!firstStepInStage) return false;

    // Check if we're on the first step and first screen of that step
    return (
      currentStep === firstStepInStage.id &&
      currentScreen === firstStepInStage.screens[0].id
    );
  };
  const getNextAccessibleScreenInStep = useCallback(
    (stepData: WorkflowStep, currentScreenIndex: number): any | null => {
      if (
        !stepData.screens ||
        currentScreenIndex >= stepData.screens.length - 1
      ) {
        return null;
      }

      // Look for the next visible screen
      for (let i = currentScreenIndex + 1; i < stepData.screens.length; i++) {
        const screen = stepData.screens[i];
        if (shouldShowScreen(screen, formData, onboardingType)) {
          return screen;
        }
      }

      return null;
    },
    [shouldShowScreen, formData, onboardingType]
  );

  /**
   * Get the first accessible screen in a step
   */
  const getFirstAccessibleScreenInStep = useCallback(
    (stepData: WorkflowStep): any | null => {
      if (!stepData.screens) return null;

      for (const screen of stepData.screens) {
        if (shouldShowScreen(screen, formData, onboardingType)) {
          return screen;
        }
      }

      return null;
    },
    [shouldShowScreen, formData, onboardingType]
  );

  /**
   * Get the last accessible screen in a step
   */
  const getLastAccessibleScreenInStep = useCallback(
    (stepData: WorkflowStep): any | null => {
      if (!stepData.screens) return null;

      // Go through screens in reverse to find the last visible one
      for (let i = stepData.screens.length - 1; i >= 0; i--) {
        const screen = stepData.screens[i];
        if (shouldShowScreen(screen, formData, onboardingType)) {
          return screen;
        }
      }

      return null;
    },
    [shouldShowScreen, formData, onboardingType]
  );

  /**
 * Gate-check company name availability before showing the submission modal.
 * @param triggerSubmission - the fn that would normally show the popup
 */
  // ─── Helper: gate-check company name before showing submission modal ──────────
  // Place this ABOVE navigateToNextScreen in WorkflowContext.tsx
  const companyNameProceedRef = React.useRef<(() => void) | null>(null);
  // Registered by FormProvider (child) — runs the availability check and persists it
  const companyNameCheckRef = React.useRef<(() => Promise<CompanyNameCheckResult>) | null>(null);
  const checkCompanyNameBeforeSubmit = async (
    triggerSubmission: () => void,
    validateFirst: boolean = true
  ) => {
    // Always store the callback in the ref so the modal can reach it later
    companyNameProceedRef.current = triggerSubmission;

    // Clients don't go through company name check — proceed directly
    if (!hasDealOwnerLoggedIn) {
      triggerSubmission();
      return;
    }

    // Form errors first: they're local and instant, and the validation modal
    // must not sit behind the name-check popup or a slow Bluemeg round-trip.
    if (validateFirst && !(await validateComprehensive())) return;

    const checkStatus = formData?.companyNameCheckStatus;
    let bmStatus = formData?.companyNameBmStatus;
    let cmsStatus = formData?.companyNameCmsStatus;

    const isNull = (v: any) =>
      v === null || v === undefined || v === "null" || v === "";

    // Case 1: never checked — run the check here instead of making the user
    // open a modal and click "Check Availability" as a second step.
    if (isNull(checkStatus) || checkStatus !== "checked") {
      if (!companyNameCheckRef.current) {
        // FormProvider not mounted yet — fall back to the manual modal
        setShowCompanyNameModal({
          open: true,
          type: "not_checked",
          proceedCallback: triggerSubmission,
        });
        return;
      }
      try {
        const result = await companyNameCheckRef.current();
        bmStatus = result.bmStatus;
        cmsStatus = result.cmsStatus;
      } catch (err) {
        // A failed check must never swallow the submission — navigateToNextScreen's
        // caller only logs rejections, which would drop the submit silently.
        console.error("Company name check failed, proceeding to submit:", err);
        triggerSubmission();
        return;
      }
    }

    // Case 2: BM blocked
    if (bmStatus === "not_available") {
      setShowCompanyNameModal({
        open: true,
        type: "not_available",
        proceedCallback: triggerSubmission,
      });
      return;
    }

    // Case 3: CMS has an existing record
    if (cmsStatus === "exact_match" || cmsStatus === "partial_match") {
      setShowCompanyNameModal({
        open: true,
        type: "not_available",
        proceedCallback: triggerSubmission,
      });
      return;
    }

    // Case 4+: available or BM error → proceed directly
    triggerSubmission();
  };

  // ─── navigateToNextScreen ─────────────────────────────────────────────────────

  const navigateToNextScreen = async () => {
    if (!workflowDefinition) return;

    clearValidationErrors();

    if (stageCompleted) {
      setStageCompleted(false);
      return;
    }

    // ── Single-page (showAllScreens) flow ────────────────────────────────────
    if (showAllScreens) {
      const currentStepData = workflowDefinition.steps.find(
        (step) => step.id === currentStep
      );

      const uboCheckPassed = () => {
        if (
          lastStepInView === currentStep &&
          currentStepData?.checkAtleastOneBo &&
          onboardingType !== "onboarding_notstarted_welcome_email"
        ) {
          const hasUBO = formData?.["directorDetails"]?.some(
            (director: { relationship: string; isDirectorAndBo: boolean }) =>
              director.relationship === "Beneficial Owner" ||
              (director.relationship === "Director" &&
                normalizeValue(director?.isDirectorAndBo))
          );
          if (!hasUBO) {
            setShowUboConfirmationModal(true);
            return false;
          }
        }
        return true;
      };

      if (hasDealOwnerLoggedIn) {
        // Deal owner: validate, then company name check, then UBO, then submit
        await checkCompanyNameBeforeSubmit(async () => {
          if (!uboCheckPassed()) return;
          if (verificationStatus.includes(instanceStatus)) {
            setShowPopupConfirmationModal(true);
          } else {
            setDealOwnerSubmisssionPopup(true);
          }
        });
        return;
      }

      // Client: validate first, then submit
      const isValid = await validateComprehensive();
      if (!isValid) return;
      if (!uboCheckPassed()) return;
      setShowPopupConfirmationModal(true);
      return;
    }

    // ── Multi-page (step-by-step) flow ────────────────────────────────────────
    const totalProgress = getTotalProgress();
    setUpdatedProgress(totalProgress);

    const currentStepData = workflowDefinition.steps.find(
      (step) => step.id === currentStep
    );
    if (!currentStepData) return;

    const currentScreenIndex = currentStepData.screens.findIndex(
      (screen) => screen.id === currentScreen
    );

    const isSamePosition =
      currentStep === lastAccessedStep && currentScreen === lastAccessedScreen;

    // ── Try next screen within the same step ─────────────────────────────────
    const nextScreenInStep = getNextAccessibleScreenInStep(
      currentStepData,
      currentScreenIndex
    );

    if (nextScreenInStep) {
      setCurrentStep(currentStepData.id);
      setCurrentScreen(nextScreenInStep.id);

      if (isSamePosition) {
        setLastAccessedStep(currentStepData.id);
        setLastAccessedScreen(nextScreenInStep.id);
      }

      redirectToPage(
        `/${currentJurisdiction}/${currentStepData.id}/${nextScreenInStep.path}`
      );
      return;
    }

    // ── No more screens in current step → try next accessible step ───────────
    const nextStep = getNextStep(currentStep);

    if (nextStep) {
      const firstAccessibleScreen = getFirstAccessibleScreenInStep(nextStep);

      // Next step has no accessible screens – walk further
      if (!firstAccessibleScreen) {
        let searchStep = nextStep;
        let foundAccessibleStep = false;

        while (!foundAccessibleStep) {
          const subsequentStep = getNextStep(searchStep.id);
          if (!subsequentStep) break;

          const subsequentFirstScreen =
            getFirstAccessibleScreenInStep(subsequentStep);

          if (subsequentFirstScreen) {
            foundAccessibleStep = true;

            // Stage boundary while walking
            if (
              isStageChanging(currentStep, subsequentStep.id) &&
              !stageCompleted
            ) {
              const shouldValidate = shouldValidateCurrentStage();

              if (shouldValidate) {
                const isLastScreen = isLastScreenOfCurrentStage();

                if (isLastScreen && hasDealOwnerLoggedIn) {
                  // Deal owner at submission: validate, then company name check
                  await checkCompanyNameBeforeSubmit(async () => {
                    if (firstStage) {
                      const hasUBO = formData?.["directorDetails"]?.some(
                        (director: { relationship: string; isDirectorAndBo: boolean }) =>
                          director.relationship === "Beneficial Owner" ||
                          (director.relationship === "Director" &&
                            normalizeValue(director?.isDirectorAndBo))
                      );
                      if (!hasUBO) { setShowUboConfirmationModal(true); return; }
                    }
                    if (verificationStatus.includes(instanceStatus)) {
                      setShowPopupConfirmationModal(true);
                    } else {
                      setDealOwnerSubmisssionPopup(true);
                    }
                  });
                  return;
                }

                const isValid = await validateComprehensive();
                if (!isValid) return;

                if (isLastScreen && firstStage) {
                  const hasUBO = formData?.["directorDetails"]?.some(
                    (director: { relationship: string; isDirectorAndBo: boolean }) =>
                      director.relationship === "Beneficial Owner" ||
                      (director.relationship === "Director" &&
                        normalizeValue(director?.isDirectorAndBo))
                  );
                  if (!hasUBO) {
                    setShowUboConfirmationModal(true);
                    return;
                  }
                }

                if (isLastScreen) {
                  setShowPopupConfirmationModal(true);
                  return;
                }

                setStageCompleted(true);
                return;
              }
            }

            setStageCompleted(false);
            setCurrentStep(subsequentStep.id);
            setCurrentScreen(subsequentFirstScreen.id);

            if (isSamePosition) {
              setLastAccessedStep(subsequentStep.id);
              setLastAccessedScreen(subsequentFirstScreen.id);
            }

            redirectToPage(
              `/${currentJurisdiction}/${subsequentStep.id}/${subsequentFirstScreen.path}`
            );
            markStepComplete(currentStep);
            return;
          }

          searchStep = subsequentStep;
        }

        // No more accessible content at all
        if (!foundAccessibleStep) {
          if (hasDealOwnerLoggedIn) {
            await checkCompanyNameBeforeSubmit(async () => {
              if (verificationStatus.includes(instanceStatus)) {
                setShowPopupConfirmationModal(true);
              } else {
                setDealOwnerSubmisssionPopup(true);
              }
            });
          } else {
            setShowPopupConfirmationModal(true);
          }
          return;
        }
      }

      // Stage boundary check for the direct next step
      if (isStageChanging(currentStep, nextStep.id) && !stageCompleted) {
        const shouldValidate = shouldValidateCurrentStage();

        if (shouldValidate) {
          const isLastScreen = isLastScreenOfCurrentStage();

          if (isLastScreen && hasDealOwnerLoggedIn) {
            // Deal owner at submission: validate, then company name check
            await checkCompanyNameBeforeSubmit(async () => {
              if (firstStage) {
                const hasUBO = formData?.["directorDetails"]?.some(
                  (director: { relationship: string; isDirectorAndBo: boolean }) =>
                    director.relationship === "Beneficial Owner" ||
                    (director.relationship === "Director" &&
                      normalizeValue(director?.isDirectorAndBo))
                );
                if (!hasUBO) { setShowUboConfirmationModal(true); return; }
              }
              if (verificationStatus.includes(instanceStatus)) {
                setShowPopupConfirmationModal(true);
              } else {
                setDealOwnerSubmisssionPopup(true);
              }
            });
            return;
          }

          const isValid = await validateComprehensive();
          if (!isValid) return;

          if (isLastScreen && firstStage) {
            const hasUBO = formData?.["directorDetails"]?.some(
              (director: { relationship: string; isDirectorAndBo: boolean }) =>
                director.relationship === "Beneficial Owner" ||
                (director.relationship === "Director" &&
                  normalizeValue(director?.isDirectorAndBo))
            );
            if (!hasUBO) {
              setShowUboConfirmationModal(true);
              return;
            }
          }

          if (isLastScreen) {
            setShowPopupConfirmationModal(true);
            return;
          }

          setStageCompleted(true);
          return;
        } else {
          // Skip validation → navigate directly to next stage
          setStageCompleted(false);
          setCurrentStep(nextStep.id);
          setCurrentScreen(firstAccessibleScreen!.id);

          if (isSamePosition) {
            setLastAccessedStep(nextStep.id);
            setLastAccessedScreen(firstAccessibleScreen!.id);
          }

          redirectToPage(
            `/${currentJurisdiction}/${nextStep.id}/${firstAccessibleScreen!.path}`
          );
          markStepComplete(currentStep);
          return;
        }
      } else {
        // Same stage → just navigate
        setStageCompleted(false);
        setCurrentStep(nextStep.id);
        setCurrentScreen(firstAccessibleScreen!.id);

        if (isSamePosition) {
          setLastAccessedStep(nextStep.id);
          setLastAccessedScreen(firstAccessibleScreen!.id);
        }

        redirectToPage(
          `/${currentJurisdiction}/${nextStep.id}/${firstAccessibleScreen!.path}`
        );
        markStepComplete(currentStep);
      }
      return;
    }

    // ── Last accessible step/screen in multi-page mode ────────────────────────
    const shouldValidate = shouldValidateCurrentStage();

    if (hasDealOwnerLoggedIn) {
      // Deal owner: validate, then company name check, then submit popup
      await checkCompanyNameBeforeSubmit(async () => {
        if (verificationStatus.includes(instanceStatus)) {
          setShowPopupConfirmationModal(true);
        } else {
          setDealOwnerSubmisssionPopup(true);
        }
      }, shouldValidate);   // this stage may legitimately skip validation
      return;
    }

    // Client: validate first, then submit
    if (shouldValidate) {
      const isValid = await validateComprehensive();
      if (!isValid) return;
    }

    if (shouldSkipStepFromCurrentStep(currentStep)) {
      setShowPopupConfirmationModal(true);
      return;
    }

    setShowPopupConfirmationModal(true);
  };

  /**
   * Enhanced navigate to previous screen with screen skip logic
   */
  const navigateToPreviousScreen = () => {
    if (
      !workflowDefinition ||
      !workflowDefinition.steps ||
      !Array.isArray(workflowDefinition.steps)
    ) {
      return;
    }

    setEmailVerified(true);
    clearValidationErrors();
    const totalProgress = getTotalProgress();
    setUpdatedProgress(totalProgress);

    const currentStepData = workflowDefinition.steps.find(
      (step) => step && step.id === currentStep
    );

    if (
      !currentStepData ||
      !currentStepData.screens ||
      !Array.isArray(currentStepData.screens)
    ) {
      return;
    }

    const currentScreenIndex = currentStepData.screens.findIndex(
      (screen) => screen && screen.id === currentScreen
    );

    // Look for previous accessible screen in the current step
    for (let i = currentScreenIndex - 1; i >= 0; i--) {
      const prevScreen = currentStepData.screens[i];

      if (!prevScreen || !prevScreen.id || !prevScreen.path) {
        continue;
      }

      // Check if this screen should be visible
      if (shouldShowScreen(prevScreen, formData, onboardingType)) {
        setCurrentStep(currentStepData.id);
        setCurrentScreen(prevScreen.id);
        redirectToPage(
          `/${currentJurisdiction}/${currentStepData.id}/${prevScreen.path}`
        );
        return;
      }
    }

    // If no previous accessible screen in current step, go to previous step
    const currentStepIndex = workflowDefinition.steps.findIndex(
      (step) => step && step.id === currentStep
    );

    // Look for previous accessible step with accessible screens
    for (let i = currentStepIndex - 1; i >= 0; i--) {
      const prevStep = workflowDefinition.steps[i];

      if (
        !prevStep ||
        !prevStep.id ||
        !prevStep.screens ||
        !Array.isArray(prevStep.screens)
      ) {
        continue;
      }

      if (prevStep.screens.length === 0) {
        continue;
      }

      if (isStepAccessible(prevStep.id)) {
        // Find the last accessible screen in this step
        const lastAccessibleScreen = getLastAccessibleScreenInStep(prevStep);

        if (lastAccessibleScreen) {
          setCurrentStep(prevStep.id);
          setCurrentScreen(lastAccessibleScreen.id);
          redirectToPage(
            `/${currentJurisdiction}/${prevStep.id}/${lastAccessibleScreen.path}`
          );
          return;
        }
      }
    }
  };

  /**
   * Enhanced navigate to specific screen with screen visibility check
   */
  const navigateToScreen = (stepId: string, screenId: string) => {
    if (
      !workflowDefinition ||
      !workflowDefinition.steps ||
      !Array.isArray(workflowDefinition.steps)
    ) {
      return;
    }

    // Check if the target step is accessible
    if (!isStepAccessible(stepId)) {
      console.warn(`Step ${stepId} is not accessible in current flow`);
      return;
    }

    clearValidationErrors();

    const stepData = workflowDefinition.steps.find(
      (step) => step && step.id === stepId
    );
    if (!stepData || !stepData.screens || !Array.isArray(stepData.screens))
      return;

    const screenData = stepData.screens.find(
      (screen) => screen && screen.id === screenId
    );
    if (!screenData) return;

    // Check if the target screen should be visible
    if (!shouldShowScreen(screenData, formData, onboardingType)) {
      console.warn(`Screen ${screenId} is not visible in current context`);
      // Try to find the first accessible screen in this step instead
      const firstAccessibleScreen = getFirstAccessibleScreenInStep(stepData);
      if (firstAccessibleScreen) {
        screenData.id = firstAccessibleScreen.id;
        screenData.path = firstAccessibleScreen.path;
      } else {
        console.warn(`No accessible screens found in step ${stepId}`);
        return;
      }
    }

    const currentStepIndex = workflowDefinition.steps.findIndex(
      (step) => step && step.id === currentStep
    );
    const targetStepIndex = workflowDefinition.steps.findIndex(
      (step) => step && step.id === stepId
    );

    const isSameStep = currentStepIndex === targetStepIndex;
    const isMovingForward = !isSameStep && targetStepIndex > currentStepIndex;

    let isMovingForwardWithinStep = false;
    if (isSameStep) {
      const currentScreenIndex = stepData.screens.findIndex(
        (screen) => screen && screen.id === currentScreen
      );
      const targetScreenIndex = stepData.screens.findIndex(
        (screen) => screen && screen.id === screenData.id
      );
      isMovingForwardWithinStep = targetScreenIndex > currentScreenIndex;
    }

    redirectToPage(`/${currentJurisdiction}/${stepId}/${screenData.path}`);

    const shouldUpdateLastAccessed =
      isMovingForward ||
      isMovingForwardWithinStep ||
      (currentStep === lastAccessedStep &&
        currentScreen === lastAccessedScreen);

    setCurrentStep(stepId);
    setCurrentScreen(screenData.id);

    if (shouldUpdateLastAccessed) {
      setLastAccessedStep(stepId);
      setLastAccessedScreen(screenData.id);
    }
  };

  /**
   * Mark a step as complete
   */
  const markStepComplete = (stepId: string) => {
    setCompletedSteps((prev) => ({
      ...prev,
      [stepId]: true,
    }));
  };

  /**
   * Get progress percentage for a step
   */
  const getStepProgress = (stepId: string): number => {
    if (!workflowDefinition) return 0;

    const stepData = workflowDefinition.steps.find(
      (step) => step.id === stepId
    );
    if (!stepData) return 0;

    if (completedSteps[stepId]) return 100;

    if (lastAccessedStep !== stepId) return 0;

    const currentScreenIndex = stepData.screens.findIndex(
      (screen) => screen.id === lastAccessedScreen
    );
    if (currentScreenIndex === -1) return 0;

    return Math.round((currentScreenIndex / stepData.screens.length) * 100);
  };

  const getTotalProgress = (): number => {
    if (!workflowDefinition || !formData) return 0;

    try {
      // Ensure workflowDefinition.steps exists and is an array
      if (
        !workflowDefinition.steps ||
        !Array.isArray(workflowDefinition.steps)
      ) {
        console.warn(
          "WorkflowDefinition steps is not an array:",
          workflowDefinition.steps
        );
        return 0;
      }

      // Get current stage information for signature-based logic
      const currentStageValue = getStageForStep(
        currentStep,
        workflowDefinition
      );
      if (currentStageValue && onboardingType) {
        const currentStageStep = workflowDefinition.steps.find(
          (step) => step && step.stage === currentStageValue
        );
        const currentStageSignatureKey = currentStageStep?.signatureKey;
        const currentStageInitialStatus = currentStageStep?.initialStatus;

        if (currentStageSignatureKey && currentStageInitialStatus) {
          if (onboardingType === `${currentStageInitialStatus}_welcome_email`) {
            const currentStageProgress =
              calculateOptimizedStageProgress(currentStageValue);
            return isNaN(currentStageProgress)
              ? 0
              : Math.min(100, Math.max(0, currentStageProgress));
          }
        }
      }

      // Default behavior: Get all unique stages from workflow definition
      const stages: string[] = [];
      let currentStageInProgress = "";

      for (const step of workflowDefinition.steps) {
        // Ensure step is a valid object
        if (!step || typeof step !== "object") {
          console.warn("Invalid step in workflow:", step);
          continue;
        }

        if (step.stage && step.stage !== currentStageInProgress) {
          currentStageInProgress = step.stage;
          if (!stages.includes(currentStageInProgress)) {
            stages.push(currentStageInProgress);
          }
        }
      }

      if (stages.length === 0) return 0;

      let totalStageProgress = 0;
      let validStagesCount = 0;

      // Calculate progress for each stage
      for (const stage of stages) {
        try {
          const stageProgress = calculateOptimizedStageProgress(stage);
          if (typeof stageProgress === "number" && !isNaN(stageProgress)) {
            totalStageProgress += stageProgress;
            validStagesCount++;
          }
        } catch (error) {
          console.error(
            `Error calculating progress for stage ${stage}:`,
            error
          );
        }
      }

      // Return average progress across all valid stages
      if (validStagesCount === 0) return 0;
      const avgProgress = Math.round(totalStageProgress / validStagesCount);
      return isNaN(avgProgress) ? 0 : Math.min(100, Math.max(0, avgProgress));
    } catch (error) {
      console.error("Error in getTotalProgress:", error);
      return 0;
    }
  };

  /**
   * Optimized stage progress calculation that only checks required fields
   */
  const calculateOptimizedStageProgress = (targetStage: string): number => {
    if (!workflowDefinition) {
      return 0;
    }

    try {
      // Get all steps that belong to this stage
      const stepsInStage = workflowDefinition.steps.filter((step) => {
        if (!step || typeof step !== "object") return false;

        if (step.stage) return step.stage === targetStage;

        // For steps without explicit stage, find the stage from previous steps
        const stepIndex = workflowDefinition.steps.findIndex(
          (s) => s && s.id === step.id
        );

        if (stepIndex === -1) return false;

        for (let i = stepIndex - 1; i >= 0; i--) {
          const prevStep = workflowDefinition.steps[i];
          if (prevStep && prevStep.stage) {
            return prevStep.stage === targetStage;
          }
        }

        return workflowDefinition.steps[0]?.stage === targetStage;
      });

      if (stepsInStage.length === 0) {
        return 0;
      }

      let totalRequiredFields = 0;
      let filledRequiredFields = 0;

      // Process each step in the stage
      for (const step of stepsInStage) {
        if (!step || typeof step !== "object") continue;

        // Skip steps that should be hidden based on current form data
        if (shouldSkipStep && shouldSkipStep(step.id)) {
          continue;
        }

        // Ensure step.screens exists and is an array
        if (!step.screens || !Array.isArray(step.screens)) {
          continue;
        }

        // Process each screen in the step
        for (const screen of step.screens) {
          if (!screen || typeof screen !== "object") continue;
          if (screen.formFields && Array.isArray(screen.formFields)) {
            try {
              const screenFieldsData = processRequiredFieldsOnly(
                screen.formFields,
                formData
              );
              if (screenFieldsData && typeof screenFieldsData === "object") {
                totalRequiredFields += screenFieldsData.totalRequired || 0;
                filledRequiredFields += screenFieldsData.filledRequired || 0;
              }
            } catch (error) {
              console.error(
                `❌ Error processing form fields in screen ${screen.id}:`,
                error
              );
            }
          }
        }
      }

      // If no required fields, consider stage complete only if it's been marked as completed
      if (totalRequiredFields === 0) {
        const currentStageCompleted = checkStageCompletion(targetStage);
        return currentStageCompleted ? 100 : 0;
      }

      const progress = Math.round(
        (filledRequiredFields / totalRequiredFields) * 100
      );

      return isNaN(progress) ? 0 : Math.min(100, Math.max(0, progress));
    } catch (error) {
      console.error(
        `❌ Error in calculateOptimizedStageProgress for stage ${targetStage}:`,
        error
      );
      return 0;
    }
  };

  /**
   * Check if a stage has been completed based on completion status or signatures
   */
  const checkStageCompletion = (targetStage: string): boolean => {
    try {
      // Check if stage has been marked as completed in formData
      if (formData?.stageCompletions?.[targetStage]) {
        return true;
      }

      // Check if stage signature exists (indicates completion)
      const stageStep = workflowDefinition?.steps.find(
        (step) => step && step.stage === targetStage
      );

      if (stageStep?.signatureKey) {
        const hasSignature = formData?.signatureKeys?.some(
          (sig: { type: string }) => sig && sig.type === stageStep.signatureKey
        );
        if (hasSignature) return true;
      }

      // Check if this is the current stage and stageCompleted flag is set
      const currentStageValue = getStageForStep(
        currentStep,
        workflowDefinition
      );
      if (currentStageValue === targetStage && stageCompleted) {
        return true;
      }

      return false;
    } catch (error) {
      console.error(
        `Error checking stage completion for ${targetStage}:`,
        error
      );
      return false;
    }
  };

  /**
   * Enhanced function to process only required fields with better validation
   */
  const processRequiredFieldsOnly = (
    fields: any[],
    parentData: any = formData
  ): { totalRequired: number; filledRequired: number } => {
    let totalRequired = 0;
    let filledRequired = 0;

    const processField = (field: any, currentData: any = parentData): void => {
      if (!field || !field.id) return;

      try {
        // Handle conditional fields
        if (field.type === "conditional") {
          const dependentValue = getNestedValue(currentData, field.dependsOn);
          const normalizedDependentValue =
            dependentValue === "false"
              ? false
              : dependentValue === "true"
                ? true
                : dependentValue;

          if (normalizedDependentValue === field.showWhen && field.fields) {
            field.fields.forEach((subField: any) =>
              processField(subField, currentData)
            );
          }
          return;
        }

        // Handle array fields (like directorDetails)
        if (field.type === "array") {
          const arrayData = getNestedValue(currentData, field.id) || [];

          if (field.required) {
            totalRequired++;

            // Check if minimum required items are present
            const minItems = field.minItems || 1;
            if (Array.isArray(arrayData) && arrayData.length >= minItems) {
              // For directorDetails, check if at least one director exists
              if (
                field.id === "directorDetails" &&
                field.customValidations?.requireDirector
              ) {
                const hasDirector = arrayData.some(
                  (item: any) =>
                    item?.relationship &&
                    (item.relationship.toLowerCase() === "director" ||
                      item.relationship.toLowerCase().includes("director"))
                );
                if (hasDirector) {
                  filledRequired++;
                }
              } else {
                // For other arrays, check if they meet minimum requirements
                const validItems = arrayData.filter((item: any) => {
                  if (!item || typeof item !== "object") return false;

                  // Check if the item has essential fields filled
                  if (field.itemFields) {
                    return field.itemFields.some((itemField: any) => {
                      if (itemField.required) {
                        const itemValue = getNestedValue(item, itemField.id);
                        return isOptimizedFieldFilled(
                          itemValue,
                          itemField.type
                        );
                      }
                      return true;
                    });
                  }
                  return true;
                });

                if (validItems.length >= minItems) {
                  filledRequired++;
                }
              }
            }
          }

          // Validate array items
          if (field.itemFields && Array.isArray(arrayData)) {
            arrayData.forEach((item: any) => {
              if (item && typeof item === "object") {
                field.itemFields.forEach((itemField: any) => {
                  processField(itemField, item);
                });
              }
            });
          }
          return;
        }

        // Handle connectedParties type (special handling for shareholders)
        if (field.type === "connectedParties") {
          totalRequired++;
          const shareholderData = getNestedValue(currentData, field.id);

          if (shareholderData && typeof shareholderData === "object") {
            const shareholders = Object.values(shareholderData);

            if (shareholders.length > 0) {
              // Check completion for all individuals (regardless of shareholder role)
              const completeShareholders = shareholders.filter(
                (shareholder: any, index: number) => {
                  if (!shareholder || typeof shareholder !== "object") {
                    return false;
                  }

                  // Always check personal completion
                  const hasPersonalInfo = shareholder.personalComplete === true;

                  // Check shares completion only if they are a shareholder
                  const hasSharesInfo =
                    shareholder.isShareholderRole === true
                      ? shareholder.sharesComplete === true
                      : true; // Not required if not a shareholder

                  // Check corporate info only if it's a corporate shareholder
                  const hasCorporateInfo =
                    shareholder.shareholderType !== "corporate" ||
                    shareholder.corporateComplete === true;

                  const isComplete =
                    hasPersonalInfo && hasSharesInfo && hasCorporateInfo;

                  return isComplete;
                }
              );

              // All individuals must be complete
              if (completeShareholders.length === shareholders.length) {
                filledRequired++;
              } else {
              }
            }
          }

          return;
        }

        // Handle toggleFields
        if (field.type === "toggleFields") {
          if (field.required) {
            totalRequired++;

            // Check if at least one toggle field is filled
            const toggleData = currentData[field.id];
            if (toggleData && typeof toggleData === "object") {
              const hasAnyToggleData = Object.values(toggleData).some(
                (toggleValue: any) =>
                  toggleValue && typeof toggleValue === "object"
              );

              if (hasAnyToggleData) {
                filledRequired++;
              }
            }
          }

          if (field.fields) {
            field.fields.forEach((toggleField: any) => {
              if (toggleField.itemFields) {
                toggleField.itemFields.forEach((itemField: any) => {
                  const toggleFieldData =
                    currentData[field.id]?.[toggleField.id];
                  if (toggleFieldData) {
                    processField(itemField, toggleFieldData);
                  }
                });
              }
            });
          }
          return;
        }

        // Handle customRadio fields with nested fields
        if (field.type === "customRadio") {
          if (field.required) {
            totalRequired++;
            const fieldValue = getNestedValue(currentData, field.id);
            if (fieldValue) {
              filledRequired++;

              // Check nested fields within the selected option
              const selectedOption = field.options?.find(
                (opt: any) => opt.value === fieldValue
              );
              if (selectedOption?.fields) {
                selectedOption.fields.forEach((nestedField: any) => {
                  processField(nestedField, currentData);
                });
              }
            }
          }
          return;
        }

        // Handle regular required fields
        if (field.required || field.conditionalRequired) {
          let isFieldRequired = field.required;

          // Check conditional requirement
          if (field.conditionalRequired && field.requiredWhen) {
            const dependentValue = getNestedValue(
              currentData,
              field.requiredWhen
            );
            isFieldRequired = !!dependentValue;
          }

          if (isFieldRequired) {
            totalRequired++;
            const fieldValue = getNestedValue(currentData, field.id);

            // Check if field is filled based on field type
            if (isOptimizedFieldFilled(fieldValue, field.type)) {
              filledRequired++;
            }
          }
        }

        // Process nested fields if they exist
        if (field.fields && Array.isArray(field.fields)) {
          field.fields.forEach((nestedField: any) =>
            processField(nestedField, currentData)
          );
        }
      } catch (error) {
        console.error(`Error processing field ${field.id}:`, error);
      }
    };

    if (Array.isArray(fields)) {
      fields.forEach((field) => processField(field));
    }

    return { totalRequired, filledRequired };
  };

  const validateconnectedParties = (shareholderData: any): boolean => {
    if (!shareholderData || typeof shareholderData !== "object") {
      return false;
    }

    const shareholders = Object.values(shareholderData);

    if (shareholders.length === 0) {
      return false;
    }

    // Check each individual
    const validationResults = shareholders.map(
      (shareholder: any, index: number) => {
        if (!shareholder || typeof shareholder !== "object") {
          return false;
        }

        // Always check personal completion
        const hasPersonalInfo = shareholder.personalComplete === true;

        // Check shares completion only if they are a shareholder
        const hasSharesInfo =
          shareholder.isShareholderRole === true
            ? shareholder.sharesComplete === true
            : true; // Not required if not a shareholder

        // Check corporate info only if it's a corporate shareholder
        const hasCorporateInfo =
          shareholder.shareholderType !== "corporate" ||
          shareholder.corporateComplete === true;

        const isComplete = hasPersonalInfo && hasSharesInfo && hasCorporateInfo;

        return isComplete;
      }
    );

    const allComplete = validationResults.every((result) => result === true);

    return allComplete;
  };

  /**
   * Enhanced field filling check with better validation
   */
  const isOptimizedFieldFilled = (value: any, fieldType: string): boolean => {
    if (value === null || value === undefined) return false;

    try {
      switch (fieldType) {
        case "text":
        case "email":
        case "url":
        case "textarea":
          return typeof value === "string" && value.trim().length > 0;

        case "number":
          return (
            (typeof value === "number" && !isNaN(value)) ||
            (typeof value === "string" &&
              value.trim().length > 0 &&
              !isNaN(Number(value)))
          );

        case "date":
          return (
            (value instanceof Date && !isNaN(value.getTime())) ||
            (typeof value === "string" && value.trim().length > 0)
          );

        case "select":
        case "radio":
          return typeof value === "string" && value.length > 0;

        case "multiSelect":
        case "textArray":
          return Array.isArray(value) && value.length > 0;

        case "boolean":
          return typeof value === "boolean";

        case "phoneNumber":
          return value !== null;

        case "address":
          return (
            typeof value === "object" &&
            value !== null &&
            (value.formattedAddress || value.addressLine1 || value.address)
          );

        case "fileUploadMultiple":
          return Array.isArray(value) && value.length > 0;

        case "array":
          return Array.isArray(value) && value.length > 0;

        case "customRadio":
          return typeof value === "string" && value.length > 0;

        case "conditional":
          // Conditional fields themselves don't have values
          return true;

        case "toggleFields":
          return typeof value === "object" && value !== null;

        case "connectedParties":
          return validateconnectedParties(value);

        default:
          // For unknown field types, check if value exists and is not empty
          if (typeof value === "string") {
            return value.trim().length > 0;
          } else if (Array.isArray(value)) {
            return value.length > 0;
          } else if (typeof value === "object" && value !== null) {
            return Object.keys(value).length > 0;
          }
          return !!value;
      }
    } catch (error) {
      console.error(
        `Error checking field fill status for type ${fieldType}:`,
        error
      );
      return false;
    }
  };

  /**
   * Helper function to get nested value from object using dot notation or direct key
   */
  const getNestedValue = (obj: any, path: string): any => {
    if (!obj || !path) return undefined;

    try {
      // Handle direct key access
      if (obj.hasOwnProperty(path)) {
        return obj[path];
      }

      // Handle dot notation
      return path.split(".").reduce((current, key) => {
        return current && current[key] !== undefined ? current[key] : undefined;
      }, obj);
    } catch (error) {
      console.error(`Error getting nested value for path ${path}:`, error);
      return undefined;
    }
  };

  /**
   * Get current screen data
   */
  const getCurrentScreenData = (): Screen | null => {
    if (!workflowDefinition || !currentStep || !currentScreen) return null;

    const stepData = workflowDefinition.steps.find(
      (step) => step.id === currentStep
    );
    if (!stepData) return null;

    return (
      stepData.screens.find((screen) => screen.id === currentScreen) || null
    );
  };

  /**
   * Get current step data
   */
  const getCurrentStepData = (): WorkflowStep | null => {
    if (!workflowDefinition || !currentStep) return null;

    return (
      workflowDefinition.steps.find((step) => step.id === currentStep) || null
    );
  };

  /**
   * Fetches a screen by its ID from the workflow JSON
   */
  function getScreenById(workflowJson: WorkflowDefinition, screenId: string) {
    if (
      !workflowJson ||
      !workflowJson.steps ||
      !Array.isArray(workflowJson.steps)
    ) {
      console.error("Invalid workflow JSON format");
      return null;
    }

    if (!screenId) {
      console.error("Screen ID is required");
      return null;
    }

    for (const step of workflowJson.steps) {
      if (!step.screens || !Array.isArray(step.screens)) {
        continue;
      }

      const screen = step.screens.find((screen) => screen.id === screenId);
      if (screen) {
        return {
          ...screen,
          stepId: step.id,
          stepName: step.name,
        };
      }
    }

    console.warn(`Screen with ID "${screenId}" not found in workflow`);
    return null;
  }

  /**
   * Fetches a step by its ID from the workflow JSON
   */
  function getStepById(workflowJson: WorkflowDefinition, stepId: string) {
    if (
      !workflowJson ||
      !workflowJson.steps ||
      !Array.isArray(workflowJson.steps)
    ) {
      console.error("Invalid workflow JSON format");
      return null;
    }

    if (!stepId) {
      console.error("Step ID is required");
      return null;
    }

    const step = workflowJson.steps.find((step) => step.id === stepId);

    if (step) {
      return step;
    }

    console.warn(`Step with ID "${stepId}" not found in workflow`);
    return null;
  }

  function handleEnableStage() {
    setStageCompleted(false);
  }

  // Utility: determine if given step/screen pair is the last accessible screen of its stage
  const isLastScreenOfStageAt = useCallback(
    (stepId: string, screenId: string): boolean => {
      if (!workflowDefinition) return false;

      const stage = getStepStage(stepId);
      if (!stage) return false;

      const stepsInCurrentStage = getStepsInStage(stage);
      if (stepsInCurrentStage.length === 0) return false;

      const lastStepIdInStage =
        stepsInCurrentStage[stepsInCurrentStage.length - 1];
      const lastStepInStage = workflowDefinition.steps.find(
        (s) => s.id === lastStepIdInStage
      );
      if (!lastStepInStage) return false;

      const lastAccessibleScreen =
        getLastAccessibleScreenInStep(lastStepInStage);
      return (
        stepId === lastStepInStage.id &&
        !!lastAccessibleScreen &&
        screenId === lastAccessibleScreen.id
      );
    },
    [
      workflowDefinition,
      getStepStage,
      getStepsInStage,
      getLastAccessibleScreenInStep,
    ]
  );

  // Side-effect free "next" resolver used by scroll-append. Does not trigger validation/submission.
  const computeNextForScroll = useCallback(
    (
      fromStepId: string,
      fromScreenId: string
    ): {
      next: { stepId: string; screenId: string } | null;
      boundaryReached: boolean;
      endOfFlow: boolean;
    } => {
      // Guard rails
      if (
        !workflowDefinition ||
        !workflowDefinition.steps ||
        !Array.isArray(workflowDefinition.steps)
      ) {
        return { next: null, boundaryReached: false, endOfFlow: true };
      }

      // Find current step/screen
      const stepData = workflowDefinition.steps.find(
        (s) => s && s.id === fromStepId
      );
      if (!stepData || !stepData.screens || !Array.isArray(stepData.screens)) {
        return { next: null, boundaryReached: false, endOfFlow: true };
      }
      const currentScreenIndex = stepData.screens.findIndex(
        (screen) => screen && screen.id === fromScreenId
      );

      // 1) Next visible screen within the same step
      const nextScreenInStep = getNextAccessibleScreenInStep(
        stepData,
        Math.max(0, currentScreenIndex)
      );
      if (nextScreenInStep) {
        return {
          next: { stepId: stepData.id, screenId: nextScreenInStep.id },
          boundaryReached: false,
          endOfFlow: false,
        };
      }

      // 2) Move to next accessible step and first accessible screen
      const firstCandidateNextStep = getNextStep(fromStepId);
      const isEndOfSteps = !firstCandidateNextStep;

      if (isEndOfSteps) {
        // Last step reached - end; let CTA handle final actions
        return { next: null, boundaryReached: true, endOfFlow: true };
      }

      // Helper to find next step with accessible screens
      const findNextStepWithScreen = (
        baseStep: WorkflowStep | null
      ): WorkflowStep | null => {
        let search = baseStep;
        while (search) {
          const firstScreen = getFirstAccessibleScreenInStep(search);
          if (firstScreen) return search;
          search = getNextStep(search.id);
        }
        return null;
      };

      const nextStepWithScreen = findNextStepWithScreen(firstCandidateNextStep);

      if (!nextStepWithScreen) {
        // No more visible content - end; let CTA handle final actions
        return { next: null, boundaryReached: true, endOfFlow: true };
      }

      const firstScreenInNextStep =
        getFirstAccessibleScreenInStep(nextStepWithScreen);
      if (!firstScreenInNextStep) {
        return { next: null, boundaryReached: true, endOfFlow: false };
      }

      // 3) Stage boundary logic: stop at boundary if current stage requires validation/submission
      const stageChange = isStageChanging(fromStepId, nextStepWithScreen.id);

      if (stageChange) {
        // Respect "validate on stage" rule from current state (generic and minimal)
        const shouldValidate = shouldValidateCurrentStage();
        const isAtLastScreenOfStage = isLastScreenOfStageAt(
          fromStepId,
          fromScreenId
        );

        if (shouldValidate && isAtLastScreenOfStage) {
          // Stop here - CTA will trigger submission/validation popups
          return { next: null, boundaryReached: true, endOfFlow: false };
        }
      }

      // 4) Allowed to progress across stage (e.g., skipped validation)
      return {
        next: {
          stepId: nextStepWithScreen.id,
          screenId: firstScreenInNextStep.id,
        },
        boundaryReached: false,
        endOfFlow: false,
      };
    },
    [
      workflowDefinition,
      getNextAccessibleScreenInStep,
      getFirstAccessibleScreenInStep,
      getNextStep,
      isStageChanging,
      shouldValidateCurrentStage,
      isLastScreenOfStageAt,
    ]
  );
  // useEffect(() => {

  //   if (instanceId && emailId) {
  //     identify(emailId, {
  //       instanceId,
  //       dealOwner: dealOwnerEmail,
  //       onboardingType,
  //     });

  //   }

  // }, [instanceId, emailId, dealOwnerEmail, onboardingType, identify]);

  const value = {
    currentJurisdiction,
    workflowVersion,
    currentStep,
    currentScreen,
    lastAccessedStep,
    lastAccessedScreen,
    completedSteps,
    workflowDefinition,
    isLoading,
    instanceId,
    setCurrentJurisdiction,
    setWorkflowVersion,
    navigateToNextScreen,
    navigateToPreviousScreen,
    navigateToScreen,
    markStepComplete,
    getStepProgress,
    getTotalProgress,
    getCurrentScreenData,
    getCurrentStepData,
    template: workflowDefinition?.id,
    instance: instanceId,
    getStepById,
    getScreenById,
    currentScreenDetails,
    currentStepDetails,
    stageCompleted,
    handleEnableStage,
    currentStage,
    validationErrors,
    isValidating,
    validateCurrentStep: validateComprehensive,
    validateCurrentStageOnly,
    validateCurrentStepOnly,
    clearValidationErrors,
    formFieldIds,
    showConfirmationModal,
    setShowConfirmationModal,
    handleConfirmSubmission,
    formData,
    setFormData,
    isConfirming,
    confirmationData,
    isConfirmationValid,
    setConfirmationValidation,
    emailVerified,
    emailId,
    setEmailVerified,
    showPopupConfirmationModal,
    setShowPopupConfirmationModal,
    handlePopupConfirmSubmission,
    isPopupConfirming,
    emailTemplateId,
    setStageCompleted,
    // New methods for conditional flow
    getNextStep,
    isStepAccessible,
    shouldSkipDocumentation,
    setShowUboConfirmationModal,
    showUboConfirmationModal,
    firstStage,
    errors,
    setErrors,
    getEmailLockedTimer,
    setGetEmailLockedTimer,
    instanceStatus,
    setInstanceStatus,
    setCurrentStage,
    setEmailTemplateId,
    setInstanceId,
    userName,
    cssicEmail,
    lastStage,
    // New dynamic validation methods
    shouldSkipValidation,
    shouldValidateCurrentStage,
    getSignatureKeyForStage,
    getPreviousStage,
    onboardingType,
    setOnboardingType,
    collabrator,
    showWelcomePopup,
    setShowWelcomePopup,
    updatedProgress,
    setUpdatedProgress,
    getStepStage,
    getStepsInStage,
    isFirstScreenOfStage,
    isLastScreenOfStage,
    getStageTitleDescription,
    uniqueId,
    checkTerms,
    setCheckTerms,
    completedAcraAttempts,
    setCompletedAcraAttempts,
    showAcraConfirmationDetails,
    setShowAcraConfirmationDetails,
    apiVersion,
    setApiVersion,
    dealOwnerEmail,
    setDealOwnerEmail,
    dealOwnerSubmisssionPopup,
    setDealOwnerSubmisssionPopup,
    eventTrackingType,
    hasDealOwnerLoggedIn,
    setCurrentLoggedEmail,
    currentLoggedEmail,
    computeNextForScroll,
    // New: expose last-in-view and updater
    lastStepInView,
    lastScreenInView,
    updateLastScreenInView,
    // New: in-page scroll helpers
    registerScreenRef,
    scrollToStepScreen,
    setShowAllScreens,
    showAllScreens,
    setCurrentScreen,
    setCurrentStep,
    setHideInstructions,
    hideInstructions,
    dealName,
    setDealName,
    getStageForStep,
    validateCurrentAndPreviousStages,
    shouldShowScreen,
    filterVisibleScreens,
    setLoadedScreens,
    loadedScreens,
    authToken,
    envKeys,
    setEnvKeys,
    // UEN confirmation states
    uenCtaLoading,
    setUenCtaLoading,
    uenCtaResults,
    setUenCtaResults,
    showUenResultsModal,
    setShowUenResultsModal,
    showCompanyNameModal,
    setShowCompanyNameModal,
    companyNameProceedRef,
    companyNameCheckRef
  };

  return (
    <WorkflowContext.Provider value={value}>
      {!currentScreenDetails ? (
        <div className="fixed inset-0 flex items-center justify-center z-50">
          <div className="absolute inset-0 bg-black/30 backdrop-blur-sm"></div>
          <Loader2 className="animate-spin text-primary h-8 w-8" />
        </div>
      ) : (
        <>{children}</>
      )}
    </WorkflowContext.Provider>
  );
};

/**
 * Custom hook for using the WorkflowContext
 */
export const useWorkflow = (): ExtendedWorkflowContextType =>
  useContext(WorkflowContext);
