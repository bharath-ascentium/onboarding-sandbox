/* eslint-disable @typescript-eslint/no-explicit-any */

import { useCallback, useState } from "react";
import {
  WorkflowDefinition,
  WorkflowStep,
  ExtendedFormField,
  ValidationError,
  ValidationContext,
  validateField,
  validateToggleFields,
} from "@incorp-inc/commons-package";
import { verificationStatus } from "../utils/constants";

interface UseWorkflowValidationProps {
  instanceId: string;
  currentStep: string;
  currentScreen: string;
  formData: any;
  setErrors: any;
  // Add callback to check if a step should be skipped
  shouldSkipStep?: (stepId: string) => boolean;
  workflowDefinition: WorkflowDefinition | null;
  // Add onboardingType for conditionalHidden logic
  onboardingType?: string;
  instanceStatus?: string
}

interface UseWorkflowValidationReturn {
  validationErrors: ValidationError[];
  isValidating: boolean;
  validateStep: (stepData: WorkflowStep) => Promise<boolean>;
  validateCurrentStage: (
    workflowDefinition: any,
    currentStepId: string
  ) => Promise<boolean>;
  validateCurrentAndPreviousStages: (
    workflowDefinition: any,
    currentStepId: string,
    currentStage: string
  ) => Promise<boolean>;
  validateSpecificFields: (
    fields: ExtendedFormField[],
    formData: any,
    context: ValidationContext,
    instanceStatus: string | undefined
  ) => ValidationError[];
  clearValidationErrors: () => void;
  setValidationErrors: (errors: ValidationError[]) => void;
  shouldShowScreen: (
    screen: any,
    formData: any,
    onboardingType?: string
  ) => boolean;
  shouldHideScreenByConditionalHidden: (
    screen: any,
    formData: any,
    onboardingType?: string
  ) => boolean;
  filterVisibleScreens: (
    screens: any[],
    formData: any,
    onboardingType?: string
  ) => any[];
}

// Extended FormField interface to include conditionalHidden
interface ExtendedFormFieldWithConditionalHidden extends ExtendedFormField {
  conditionalHidden?: Array<{
    dependsOn: string;
    formDataValue: boolean;
    hideWhen?: string;
    showWhen?: string;
  }>;
  requiredOnVerification?: {
    enableWhen: string;
    hasValue: any
  }
  skipValidation?: boolean;
  itemValidations?: [
    {
      type: string,
      key: string,
      respectAcraStatus?: boolean,
      message?: string
    }
  ]
}

/**
 * Check if a field should be hidden based on conditionalHidden logic
 */
const shouldHideFieldByConditionalHidden = (
  field: ExtendedFormFieldWithConditionalHidden,
  formData: any,
  onboardingType?: string
): boolean => {
  if (!field.conditionalHidden || !Array.isArray(field.conditionalHidden)) {
    return false;
  }

  for (const hiddenRule of field.conditionalHidden) {
    const { dependsOn, formDataValue, hideWhen, showWhen } = hiddenRule;

    // Get the value from formData or state
    let dependentValue: any;
    if (formDataValue === false) {
      // Check from state/context (like onboardingType)
      if (dependsOn === "onboardingType") {
        dependentValue = onboardingType;
      } else {
        dependentValue = formData?.[dependsOn];
      }
    } else {
      // Check from formData
      dependentValue = formData?.[dependsOn];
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
 * Check if a field should be visible considering both conditional and conditionalHidden logic
 */
const shouldShowField = (
  field: ExtendedFormFieldWithConditionalHidden,
  formData: any,
  onboardingType?: string
): boolean => {
  // First check conditionalHidden logic
  const hiddenByConditionalHidden = shouldHideFieldByConditionalHidden(
    field,
    formData,
    onboardingType
  );

  if (hiddenByConditionalHidden) {
    return false;
  }

  // Then check existing conditional logic for conditional fields
  if (field.type === "conditional") {
    return shouldShowConditionalField(field, formData);
  }

  // For non-conditional fields, if not hidden by conditionalHidden, show them
  return true;
};

/**
 * Check if a conditional field should be shown (existing logic)
 */
const shouldShowConditionalField = (field: any, formData: any): boolean => {
  if (field.type !== "conditional" || !field.dependsOn) {
    return true;
  }

  const dependentValue =
    formData[field.dependsOn] == "false"
      ? false
      : formData[field.dependsOn] == "true"
        ? true
        : formData[field.dependsOn];

  return field.showWhen == "any"
    ? formData[field.dependsOn]
    : Array.isArray(formData[field.dependsOn])
      ? formData[field.dependsOn].includes(field.showWhen)
      : field.showWhen === dependentValue;
};

/**
 * Custom hook for handling workflow validation logic with skip step support and conditionalHidden logic
 * @param props - Hook configuration
 * @returns Validation functions and state
 */
export const useWorkflowValidation = ({
  instanceId,
  currentStep,
  currentScreen,
  formData,
  setErrors,
  shouldSkipStep,
  workflowDefinition,
  onboardingType,
  instanceStatus
}: UseWorkflowValidationProps): UseWorkflowValidationReturn => {
  const [validationErrors, setValidationErrors] = useState<ValidationError[]>(
    []
  );
  const [isValidating, setIsValidating] = useState<boolean>(false);

  /**
   * Check if a step should be skipped based on business logic
   */
  const isStepSkipped = useCallback(
    (stepId: string): boolean => {
      if (shouldSkipStep) {
        return shouldSkipStep(stepId);
      }

      // Default skip logic - check all hide rules
      const rules = workflowDefinition?.skipSteps || [];
      for (const hideRule of rules) {
        if (
          stepId === hideRule.stepId &&
          formData?.[hideRule.dependsOn] === hideRule.hideWhen
        ) {
          return true;
        }
      }
      return false;
    },
    [shouldSkipStep, formData, workflowDefinition]
  );

  const shouldHideScreenByConditionalHidden = useCallback(
    (screen: any, fData: any, oType?: string): boolean => {
      if (!screen?.conditionalHidden || !Array.isArray(screen.conditionalHidden)) {
        return false;
      }
      for (const hiddenRule of screen.conditionalHidden) {
        const { dependsOn, formDataValue, hideWhen, showWhen } = hiddenRule;
        // Get the value from formData or state
        let dependentValue: any;
        if (formDataValue === false) {
          // Check from state/context (like onboardingType)
          dependentValue = dependsOn === "onboardingType" ? oType : fData?.[dependsOn];
        } else {
          // Check from formData
          dependentValue = fData?.[dependsOn];
        }

        // Handle hideWhen logic
        if (hideWhen !== undefined) {
          if (dependentValue === hideWhen) {
            return true; // Hide the screen
          }
        }

        // Handle showWhen logic
        if (showWhen !== undefined) {
          if (dependentValue !== showWhen) {
            return true; // Hide the screen (only show when condition matches)
          }
        }
      }
      return false; // Don't hide the screen
    },
    []
  );

  /**
   * Check if a screen should be visible
   */
  const shouldShowScreen = useCallback(
    (screen: any, fData: any, oType?: string): boolean => {
      return !shouldHideScreenByConditionalHidden(screen, fData, oType);
    },
    [shouldHideScreenByConditionalHidden]
  );

  /**
   * Filter screens to only include visible ones
   */
  const filterVisibleScreens = useCallback(
    (screens: any[], fData: any, oType?: string): any[] =>
      (screens || []).filter((s) => shouldShowScreen(s, fData, oType)),
    [shouldShowScreen]
  );

  /**
   * Updated getAllValidatableFieldsFromStep that considers screen visibility
   */
  const getAllValidatableFieldsFromStep = useCallback(
    (
      step: WorkflowStep,
      fData: any
    ): ExtendedFormFieldWithConditionalHidden[] => {
      // Skip validation if this step should be skipped
      if (isStepSkipped(step.id)) {
        return [];
      }

      const allFields: ExtendedFormFieldWithConditionalHidden[] = [];

      // Filter screens to only include visible screens
      const visibleScreens = filterVisibleScreens(step.screens || [], fData, onboardingType);
      for (const screen of visibleScreens) {
        const fields = (screen?.formFields || []) as ExtendedFormFieldWithConditionalHidden[];
        for (const field of fields) {
          // Skip hidden by conditionalHidden
          if (!shouldShowField(field, fData, onboardingType)) continue;

          if (field.type === "conditional" && Array.isArray(field.fields)) {
            // Only include nested fields if conditional is shown
            if (shouldShowConditionalField(field, fData)) {
              for (const sub of field.fields) {
                if (shouldShowField(sub as any, fData, onboardingType)) {
                  allFields.push(sub as any);
                }
              }
            }
            continue;
          }
          allFields.push(field);
        }
      }

      return allFields;
    },
    [isStepSkipped, onboardingType, filterVisibleScreens]
  );

  /**
   * Enhanced function to get steps by stage with proper stage inheritance logic
   * Steps belong to a stage until the stage changes in a subsequent step
   * Now filters out skipped steps
   */
  const getStepsByStage = useCallback(
    (wf: any, targetStageName: string): WorkflowStep[] => {
      if (!wf?.steps || !targetStageName) return [];
      const steps = wf.steps;
      const stepsInStage: WorkflowStep[] = [];
      let stageStartIndex = -1;
      let stageEndIndex = steps.length - 1; // Default to end of workflow

      for (let i = 0; i < steps.length; i++) {
        const step = steps[i];

        // If this step defines the target stage, mark as start
        if (step.stage === targetStageName && stageStartIndex === -1) {
          stageStartIndex = i;
        }

        // If we found the start and this step defines a different stage, mark as end
        if (
          stageStartIndex !== -1 &&
          step.stage &&
          step.stage !== targetStageName
        ) {
          stageEndIndex = i - 1;
          break;
        }
      }

      // If we found the stage, collect all steps in that range (excluding skipped ones)
      if (stageStartIndex !== -1) {
        for (let i = stageStartIndex; i <= stageEndIndex; i++) {
          const step = steps[i];
          // Only include steps that are not skipped
          if (!isStepSkipped(step.id)) {
            stepsInStage.push(step);
          }
        }
      }

      return stepsInStage;
    },
    [isStepSkipped]
  );

  /**
   * Get the stage name for a given step, considering stage inheritance
   */
  const getStageForStep = useCallback(
    (wf: any, stepId: string): string | null => {
      if (!wf?.steps) return null;
      const steps = wf.steps;
      const stepIndex = steps.findIndex((step: any) => step.id === stepId);

      if (stepIndex === -1) return null;

      // Look backwards from the current step to find the most recent stage definition
      for (let i = stepIndex; i >= 0; i--) {
        const step = steps[i];
        if (step.stage) {
          return step.stage;
        }
      }

      return null;
    },
    []
  );

  /**
   * Get all previous stages that need to be validated (excluding skipped steps)
   */
  const getPreviousStages = useCallback(
    (wf: any, currentStepId: string): string[] => {
      if (!wf?.steps) return [];
      const steps = wf.steps;
      const currentStepIndex = steps.findIndex((s: any) => s.id === currentStepId);

      if (currentStepIndex === -1) return [];

      // Get all unique stages from steps before the current step (excluding skipped ones)
      const previousStages = new Set<string>();
      let lastStage: string | null = null;

      for (let i = 0; i < currentStepIndex; i++) {
        const step = steps[i];

        // Skip steps that should be skipped
        if (isStepSkipped(step.id)) {
          continue;
        }

        if (step.stage) {
          lastStage = step.stage;
          previousStages.add(step.stage);
        }
        // If no stage is defined for this step, it belongs to the current stage
        else if (lastStage) {
          previousStages.add(lastStage);
        }
      }

      return Array.from(previousStages);
    },
    [isStepSkipped]
  );

  /**
   * Get all validatable fields from multiple stages (excluding skipped steps and hidden fields)
   */
  const getAllValidatableFieldsFromStages = useCallback(
    (
      wf: any,
      stageNames: string[],
      fData: any
    ): ExtendedFormFieldWithConditionalHidden[] => {
      const allFields: ExtendedFormFieldWithConditionalHidden[] = [];

      for (const stageName of stageNames) {
        const stepsInStage = getStepsByStage(wf, stageName);
        for (const step of stepsInStage) {
          // Additional check to ensure we don't validate skipped steps
          if (!isStepSkipped(step.id)) {
            const stepFields = getAllValidatableFieldsFromStep(step, fData);
            allFields.push(...stepFields);
          }
        }
      }
      return allFields;
    },
    [getStepsByStage, getAllValidatableFieldsFromStep, isStepSkipped]
  );

  /**
   * Get all validatable fields from all steps in the current stage (excluding skipped steps and hidden fields)
   */
  const getAllValidatableFieldsFromStage = useCallback(
    (
      wf: any,
      currentStepId: string,
      fData: any
    ): ExtendedFormFieldWithConditionalHidden[] => {
      // Skip if current step should be skipped
      if (isStepSkipped(currentStepId)) {
        return [];
      }

      const currentStage = getStageForStep(wf, currentStepId);
      // If no stage is defined, validate only the current step
      if (!currentStage) {
        const currentStep = wf.steps.find((s: any) => s.id === currentStepId);
        if (!currentStep || isStepSkipped(currentStep.id)) return [];

        return getAllValidatableFieldsFromStep(currentStep, fData);
      }

      const stepsInStage = getStepsByStage(wf, currentStage);
      const allFields: ExtendedFormFieldWithConditionalHidden[] = [];

      for (const step of stepsInStage) {
        // Double check to ensure we don't validate skipped steps
        if (!isStepSkipped(step.id)) {
          const stepFields = getAllValidatableFieldsFromStep(step, fData);
          allFields.push(...stepFields);
        }
      }

      return allFields;
    },
    [
      getStepsByStage,
      getAllValidatableFieldsFromStep,
      getStageForStep,
      isStepSkipped,
    ]
  );

  // helper function for the collection validation
  function runItemUniqueValidation(
    field: any,
    items: any[],
    rule: any,
    errors: any[],
    context: any
  ) {
    const valueSet = new Set<string>();
    let hasDuplicate = false;

    for (const item of items) {
      let value = item[rule.key];
      if (!value) continue;

      // default normalization
      if (typeof value === "string") {
        value = value.trim().toLowerCase();
      }

      // ACRA logic
      if (rule.respectAcraStatus) {
        if (item.acraFetched === true && item.isInActive === true) {
          continue;
        }
      }

      if (valueSet.has(value)) {
        hasDuplicate = true;
        break;
      }

      valueSet.add(value);
    }

    if (hasDuplicate) {
      errors.push({
        fieldId: field.id,
        fieldLabel: field.label,
        message: rule.message || `${field.label} must be unique`,
        stepId: context.stepId,
        screenId: context.screenId
      });
    }
  }


  /**
   * Validate specific fields with given form data, now with conditionalHidden support
   */
  // Fix for validateSpecificFields function around line 520-540

  const validateSpecificFields = useCallback(
    (
      fields: ExtendedFormFieldWithConditionalHidden[],
      fData: any,
      context: ValidationContext,
      instanceStatus: string | undefined
    ): ValidationError[] => {
      const errors: ValidationError[] = [];

      for (const field of fields) {
        // Skip validation for fields that should be hidden
        if (!shouldShowField(field, fData, onboardingType)) {
          continue;
        }

        if (field.itemValidations && Array.isArray(field.itemValidations)) {
          const items = fData[field.id];
          if (!Array.isArray(items) || items.length === 0) {
            // Required collections need at least one record; record contents aren't checked here
            if (field.required) {
              errors.push({
                fieldId: field.id,
                fieldLabel: field.label || field.id,
                message: `${field.label || field.id} must have at least one record`,
                stepId: context.stepId,
                screenId: context.screenId,
              });
            }
            continue;
          }

          field.itemValidations.forEach((rule: any) => {
            switch (rule.type) {
              case "unique":
                runItemUniqueValidation(field, items, rule, errors, context);
                break;
              // other rules will be added here
            }
          });
          continue;
        }



        if (field.skipValidation) {
          continue;
        }

        if (field.requiredOnVerification) {
          if (fData[field.requiredOnVerification.enableWhen] === field.requiredOnVerification.hasValue && !verificationStatus.includes(instanceStatus ? instanceStatus : fData[status])) {
            continue;
          }

          if (verificationStatus.includes(instanceStatus ? instanceStatus : fData[status])) {
            field.required = true;
          }
        }

        const fieldValue = fData?.[field.id];

        // Use validation utilities for field validation
        const error = validateField(field as ExtendedFormField, fieldValue, fData, context);
        if (error) {
          errors.push(error);
        }

        // Handle conditional fields (this will respect visibility and conditionalHidden)
        if (field.type === "conditional") {
          // Only validate conditional fields if they should be shown
          if (shouldShowConditionalField(field, fData) && Array.isArray(field.fields)) {
            for (const sub of field.fields) {
              if (!shouldShowField(sub as any, fData, onboardingType)) continue;
              const subValue = fData?.[sub.id];
              const subError = validateField(sub as ExtendedFormField, subValue, fData, context);
              if (subError) errors.push(subError);
            }
          }
        }

        // Handle toggle fields - FIX HERE
        if (field.type === "toggleFields") {
          try {
            const toggleErrors = validateToggleFields(
              field as any,
              fieldValue,
              fData,
              context
            );

            // Safety check: ensure toggleErrors is an array before spreading
            if (Array.isArray(toggleErrors)) {
              errors.push(...toggleErrors);
            } else if (toggleErrors) {
              // If it's a single error object, push it directly
              errors.push(toggleErrors);
            }
            // If toggleErrors is null/undefined, do nothing
          } catch (error) {
            console.error(`Error validating toggleFields for field ${field.id}:`, error);
            // Continue validation even if this field fails
          }
        }
      }
      return errors;
    },
    [onboardingType]
  );

  /**
   * Main validation function for a workflow step (validates entire stage)
   */
  const validateStep = useCallback(
    async (stepData: WorkflowStep): Promise<boolean> => {
      if (!stepData) {
        console.warn("No step data provided for validation");
        return false;
      }

      // Skip validation if this step should be skipped
      if (isStepSkipped(stepData.id)) {
        return true; // Return true for skipped steps
      }

      setIsValidating(true);

      try {
        // Validate all fields in the current step (respecting conditionalHidden)
        const allFields = getAllValidatableFieldsFromStep(stepData, formData);

        // Create validation context
        const validationContext: ValidationContext = {
          stepId: currentStep,
          screenId: currentScreen,
        };

        // Validate all fields
        const errors = validateSpecificFields(
          allFields,
          formData,
          validationContext,
          instanceStatus
        );
        // Set validation errors
        setValidationErrors(errors);

        return errors.length === 0;
      } catch (error) {
        console.error("Error during step validation:", error);
        return false;
      } finally {
        setIsValidating(false);
      }
    },
    [
      currentStep,
      currentScreen,
      getAllValidatableFieldsFromStep,
      validateSpecificFields,
      isStepSkipped,
      formData,
    ]
  );

  /**
   * Enhanced validation function that validates entire stage (excluding skipped steps and hidden fields)
   */
  const validateCurrentStage = useCallback(
    async (wf: any, currentStepId: string): Promise<boolean> => {
      if (!wf || !currentStepId) {
        console.warn("Missing workflow definition or current step ID");
        return false;
      }

      // Skip validation if current step should be skipped
      if (isStepSkipped(currentStepId)) {
        return true; // Return true for skipped steps
      }

      setIsValidating(true);

      try {
        // Get all fields from all steps in the current stage (excluding skipped steps and hidden fields)
        const allFields = getAllValidatableFieldsFromStage(wf, currentStepId, formData);

        // Create validation context
        const validationContext: ValidationContext = {
          stepId: currentStepId,
          screenId: currentScreen,
        };

        // Validate all fields in the stage
        const errors = validateSpecificFields(
          allFields,
          formData,
          validationContext,
          instanceStatus
        );
        // Set validation errors
        setValidationErrors(errors);

        return errors.length === 0;
      } catch (error) {
        console.error("Error during stage validation:", error);
        return false;
      } finally {
        setIsValidating(false);
      }
    },
    [
      currentScreen,
      getAllValidatableFieldsFromStage,
      validateSpecificFields,
      isStepSkipped,
      formData,
    ]
  );

  /**
   * Comprehensive validation function that validates current stage AND all previous stages
   * Now excludes skipped steps and hidden fields from validation
   */
  const validateCurrentAndPreviousStages = useCallback(
    async (wf: any, currentStepId: string, currentStage: string): Promise<boolean> => {
      if (!wf || !currentStepId) {
        console.warn("Missing workflow definition or current step ID");
        return false;
      }
      setIsValidating(true);
      try {
        // const currentStage = getStageForStep(wf, currentStepId);
        const previousStages = getPreviousStages(wf, currentStepId);
        const stagesToValidate = [...previousStages];
        if (currentStage && !isStepSkipped(currentStepId)) {
          stagesToValidate.push(currentStage);
        }
        const uniqueStages = Array.from(new Set(stagesToValidate));

        if (uniqueStages.length === 0) {
          if (isStepSkipped(currentStepId)) {
            setValidationErrors([]);
            setErrors({});
            return true;
          }
          // fallback: validate only current step
          const currentStepData = wf.steps.find((s: any) => s.id === currentStepId);
          if (!currentStepData) return false;
          return await validateStep(currentStepData);
        }

        const allFields = getAllValidatableFieldsFromStages(wf, uniqueStages, formData);
        const validationContext: ValidationContext = {
          stepId: currentStepId,
          screenId: currentScreen,
        };
        const errors = validateSpecificFields(allFields, formData, validationContext, instanceStatus);
        const convertedError = errors.reduce((acc: any, err: any) => {
          if (err?.fieldId) acc[err.fieldId] = err.message || "Invalid value";
          return acc;
        }, {});
        setErrors(convertedError);
        setValidationErrors(errors);
        return errors.length === 0;
      } catch (error) {
        console.error("Error during comprehensive stage validation:", error);
        return false;
      } finally {
        setIsValidating(false);
      }
    },
    [
      currentScreen,
      formData,
      getStageForStep,
      getPreviousStages,
      getAllValidatableFieldsFromStages,
      validateSpecificFields,
      isStepSkipped,
      validateStep,
    ]
  );

  /**
   * Clear all validation errors
   */
  const clearValidationErrors = useCallback(() => {
    setValidationErrors([]);
  }, []);

  return {
    validationErrors,
    isValidating,
    validateStep,
    validateCurrentStage,
    validateCurrentAndPreviousStages,
    validateSpecificFields,
    clearValidationErrors,
    setValidationErrors,
    // Screen utilities
    shouldShowScreen,
    shouldHideScreenByConditionalHidden,
    filterVisibleScreens,
  };
};
