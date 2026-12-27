"use client";

import { useCallback } from "react";
import { useWorkflow } from "../contexts/WorkflowContext";
import { useForm } from "../contexts/FormContext";
import { auditEvent } from "../utils/serverFunctionUtils";
import { Analytics } from "../services/mixpanelAnalytics";

/**
 * Custom hook for workflow navigation functions with form data handling
 * @returns {Object} Navigation functions
 */
export const useWorkflowNavigation = () => {
  const {
    navigateToNextScreen,
    navigateToPreviousScreen,
    navigateToScreen,
    currentStep,
    currentScreen,
    formData,
    instanceId,
    currentJurisdiction,
    apiVersion,
  } = useWorkflow();

  const { validateScreen, saveFormData } = useForm();

  /**
   * Navigate to the next screen after validation and saving
   * @returns {Promise<boolean>} Success status
   */
  const handleNextScreen = useCallback(async () => {
    // Validate current screen
    const isValid = await validateScreen();
    if (!isValid) {
      return false;
    }

    // Save form data with current step and screen information
    try {
      const response = await fetch(`/api/${apiVersion}/form-data`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          instanceId,
          jurisdiction: currentJurisdiction,
          data: formData,
          currentStep,
          currentScreen,
        }),
      });

      if (!response.ok) {
        console.error("Failed to save form data");
        return false;
      }
    } catch (error) {
      console.error("Error saving form data:", error);
      return false;
    }

    // Navigate to next screen
    navigateToNextScreen();
    return true;
  }, [
    validateScreen,
    formData,
    instanceId,
    currentJurisdiction,
    currentStep,
    currentScreen,
    navigateToNextScreen,
  ]);

  /**
   * Navigate to the previous screen after saving current data
   */
  const handlePreviousScreen = useCallback(async () => {
    // Save form data before going back
    await saveFormData();

    // Navigate to previous screen
    navigateToPreviousScreen();
    return true;
  }, [saveFormData, navigateToPreviousScreen]);

  /**
   * Navigate to a specific screen after saving current data
   * @param {string} stepId - Step ID
   * @param {string} screenId - Screen ID
   */
  const handleNavigateToScreen = useCallback(
    async (stepId: string, screenId: string) => {
      // Save form data before navigating
      await saveFormData();

      // Navigate to specified screen
      navigateToScreen(stepId, screenId);
      return true;
    },
    [saveFormData, navigateToScreen]
  );

  return {
    handleNextScreen,
    handlePreviousScreen,
    handleNavigateToScreen,
  };
};

/**
 * Custom hook for workflow form validation and submission
 * @returns {Object} Form validation and submission functions
 */

/**
 * Custom hook for workflow step and progress information
 * @returns {Object} Step and progress information
 */
export const useWorkflowProgress = () => {
  const {
    workflowDefinition,
    currentStep,
    currentScreen,
    completedSteps,
    getStepProgress,
    getTotalProgress,
    getCurrentStepData,
    getCurrentScreenData,
  } = useWorkflow();

  /**
   * Get the total number of steps in the workflow
   * @returns {number} Total steps
   */
  const getTotalSteps = useCallback(() => {
    return workflowDefinition?.steps?.length || 0;
  }, [workflowDefinition]);

  /**
   * Get the current step number (1-based)
   * @returns {number} Current step number
   */
  const getCurrentStepNumber = useCallback(() => {
    if (!workflowDefinition || !currentStep) return 1;

    const stepIndex = workflowDefinition.steps.findIndex(
      (step) => step.id === currentStep
    );
    return stepIndex === -1 ? 1 : stepIndex + 1;
  }, [workflowDefinition, currentStep]);

  /**
   * Check if a step is completed
   * @param {string} stepId - Step ID
   * @returns {boolean} Whether step is completed
   */
  const isStepCompleted = useCallback(
    (stepId: string) => {
      return !!completedSteps[stepId];
    },
    [completedSteps]
  );

  /**
   * Check if current step is the last step
   * @returns {boolean} Whether current step is the last step
   */
  const isLastStep = useCallback(() => {
    if (!workflowDefinition || !currentStep) return false;

    const stepIndex = workflowDefinition.steps.findIndex(
      (step) => step.id === currentStep
    );
    return stepIndex === workflowDefinition.steps.length - 1;
  }, [workflowDefinition, currentStep]);

  /**
   * Check if current screen is the last screen in the current step
   * @returns {boolean} Whether current screen is the last screen in the step
   */
  const isLastScreenInStep = useCallback(() => {
    if (!workflowDefinition || !currentStep || !currentScreen) return false;

    const step = workflowDefinition.steps.find(
      (step) => step.id === currentStep
    );
    if (!step) return false;

    const screenIndex = step.screens.findIndex(
      (screen) => screen.id === currentScreen
    );
    return screenIndex === step.screens.length - 1;
  }, [workflowDefinition, currentStep, currentScreen]);

  return {
    getTotalSteps,
    getCurrentStepNumber,
    getStepProgress,
    getTotalProgress,
    isStepCompleted,
    isLastStep,
    isLastScreenInStep,
    getCurrentStepData,
    getCurrentScreenData,
  };
};

export const LoggerFunctions = () => {
  const {
    instanceId,
    currentJurisdiction,
    hasDealOwnerLoggedIn,
    dealOwnerEmail,
    emailId,
    firstStage,
    apiVersion,
    currentLoggedEmail,
  } = useWorkflow();
  const lastStage = !firstStage;
  const logEvent = async (action: string, details: any = {}) => {
    try {
      await auditEvent(
        action,
        instanceId,
        currentJurisdiction,
        {
          userEmail: currentLoggedEmail,
          role: hasDealOwnerLoggedIn ? "Deal Owner" : "Client",
          ...details,
        },
        lastStage,
        apiVersion
      );
    } catch (error) {
      console.error("Error logging event:", error);
    }
  };

  const mixpanelEventTrack = async (
    eventName: string,
    props: Record<string, any> = {}
  ) => {
    const constructEventName = `ClientOnboardingPortal-${currentJurisdiction?.toLocaleUpperCase()}-${eventName}`;
    // ?.replace(
    //   /-/g,
    //   "_"
    // )
    try {
      await Analytics.identify(instanceId);
      await Analytics.track(constructEventName, {
        instanceId,
        jurisdiction: currentJurisdiction,
        userEmail: currentLoggedEmail,
        role: hasDealOwnerLoggedIn ? "Deal Owner" : "Client",
        ...props,
      });
    } catch (error) {
      console.error("Error tracking email verification:", error);
    }
  };

  return {
    logEvent,
    mixpanelEventTrack,
  };
};
