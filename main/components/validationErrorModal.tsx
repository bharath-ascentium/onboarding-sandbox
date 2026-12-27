import { Button, CustomModal } from "@incorp-inc/storybook-package";
import { AlertCircle, X, ArrowRight } from "lucide-react";
import { useWorkflow } from "../contexts/WorkflowContext";
import { useRouter } from "next/navigation";
import { redirectionURLByPersistingQuery } from "@incorp-inc/commons-package";

interface ValidationError {
  fieldId: string;
  fieldLabel: string;
  message: string;
  stepId: string;
  screenId: string;
  stage?: string; // Add stage information if available
}

interface ValidationErrorModalProps {
  errors: ValidationError[];
  isOpen: boolean;
  onClose: () => void;
  currentStage?: string; // Add current stage context
}

interface FieldWithConditionalHidden {
  id: string;
  type: string;
  label?: string;
  conditionalLabel?: Array<{
    dependedOn: string;
    showWhen: string;
    label: string;
  }>;
  conditionalHidden?: Array<{
    dependsOn: string;
    formDataValue: boolean;
    hideWhen?: string;
    showWhen?: string;
  }>;
  fields?: FieldWithConditionalHidden[];
  [key: string]: any;
}

// Validation Error Popup Modal Component with Fix Error Navigation and ConditionalHidden Support
const ValidationErrorModal: React.FC<ValidationErrorModalProps> = ({
  errors,
  isOpen,
  onClose,
}) => {
  const {
    workflowDefinition,
    currentJurisdiction,
    navigateToScreen,
    currentStage,
    formData,
    onboardingType, // Get onboardingType for conditionalHidden logic
    // New: in-page scroll helper
    scrollToStepScreen,
    showAllScreens,
    // Add these for navigation state management
    setCurrentStep,
    setCurrentScreen,
  } = useWorkflow();
  const router = useRouter();

  if (!isOpen || errors.length === 0) return null;

  /**
   * Get the appropriate label for a field (either conditional or default)
   */
  const getFieldLabel = (
    field: FieldWithConditionalHidden,
    formData: any
  ): string => {
    // Return default label if no conditional labels or no form data
    if (
      !field.conditionalLabel ||
      !formData ||
      !Array.isArray(field.conditionalLabel)
    ) {
      return field.label || field.id;
    }

    // Find matching conditional label
    for (const conditionalLabel of field.conditionalLabel) {
      if (
        conditionalLabel &&
        conditionalLabel.dependedOn &&
        conditionalLabel.showWhen &&
        conditionalLabel.label
      ) {
        const dependentFieldValue = formData[conditionalLabel.dependedOn];

        // Check if the dependent field value matches the condition
        if (dependentFieldValue === conditionalLabel.showWhen) {
          return conditionalLabel.label;
        }
      }
    }

    // Fallback to default label if no conditions match
    return field.label || field.id;
  };

  /**
   * Get the correct field label considering conditional labels
   */
  const getCorrectFieldLabel = (
    fieldId: string,
    stepId: string,
    screenId: string
  ): string => {
    if (!workflowDefinition) return fieldId;

    const step = workflowDefinition.steps.find((s: any) => s.id === stepId);
    if (!step) return fieldId;

    const screen = step.screens.find((s: any) => s.id === screenId);
    if (!screen || !screen.formFields) return fieldId;

    // Find the field in the screen's form fields
    const field = findFieldInFormFieldsStructure(screen.formFields, fieldId);
    if (!field) return fieldId;

    // Get the appropriate label using conditional logic
    return getFieldLabel(field, formData);
  };

  /**
   * Check if a field should be hidden based on conditionalHidden logic
   */
  const shouldHideFieldByConditionalHidden = (
    field: FieldWithConditionalHidden,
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
          dependentValue = formData[dependsOn];
        }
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
   * Check if a field should be visible considering both conditional and conditionalHidden logic
   */
  const shouldShowField = (
    field: FieldWithConditionalHidden,
    formData: any,
    onboardingType?: string
  ): boolean => {
    // First check conditionalHidden logic
    if (shouldHideFieldByConditionalHidden(field, formData, onboardingType)) {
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
   * Check if a field should be visible in a specific step/screen context
   */
  const isFieldVisibleInContext = (
    fieldId: string,
    stepId: string,
    screenId: string
  ): boolean => {
    if (!workflowDefinition) return true;

    const step = workflowDefinition.steps.find((s: any) => s.id === stepId);
    if (!step) return true;

    const screen = step.screens.find((s: any) => s.id === screenId);
    if (!screen || !screen.formFields) return true;

    // Find the field in the screen's form fields
    const field = findFieldInFormFieldsStructure(screen.formFields, fieldId);
    if (!field) return true;

    // Check if the field should be visible given current form data
    return shouldShowField(field, formData, onboardingType);
  };

  /**
   * Recursively find a field in form fields structure and return the field object
   */
  const findFieldInFormFieldsStructure = (
    formFields: any[],
    fieldId: string
  ): FieldWithConditionalHidden | null => {
    const baseFieldId = fieldId.split("[")[0].split(".")[0];

    for (const field of formFields) {
      // Direct field match
      if (field.id === baseFieldId) {
        return field as FieldWithConditionalHidden;
      }

      // Check in array itemFields
      if (field.type === "array" && field.itemFields) {
        if (field.id === baseFieldId) {
          return field as FieldWithConditionalHidden;
        }
        const found = findFieldInFormFieldsStructure(field.itemFields, fieldId);
        if (found) return found;
      }

      // Check in conditional fields
      if (field.type === "conditional" && field.fields) {
        const found = findFieldInFormFieldsStructure(field.fields, fieldId);
        if (found) return found;
      }

      // Check in toggle fields
      if (field.type === "toggleFields" && field.fields) {
        for (const toggleField of field.fields) {
          if (toggleField.itemFields) {
            const found = findFieldInFormFieldsStructure(
              toggleField.itemFields,
              fieldId
            );
            if (found) return found;
          }
        }
      }

      // Check in connectedParties fields
      if (field.type === "connectedParties" && field.tabFields) {
        for (const tabKey of Object.keys(field.tabFields)) {
          const tabFields = field.tabFields[tabKey];
          if (Array.isArray(tabFields)) {
            const found = findFieldInFormFieldsStructure(tabFields, fieldId);
            if (found) return found;
          }
        }
      }

      // Check nested fields
      if (field.fields) {
        const found = findFieldInFormFieldsStructure(field.fields, fieldId);
        if (found) return found;
      }
    }

    return null;
  };

  /**
   * Get the current stage from workflow context or parameter
   */
  const getActiveStage = (): string | null => {
    if (currentStage) return currentStage;
    return null;
  };

  /**
   * Find which step and screen contains a specific field, prioritizing current stage and field visibility
   */
  const findFieldLocation = (
    fieldId: string,
    preferredStage?: string
  ): {
    stepId: string;
    screenId: string;
    screenPath: string;
    stage?: string;
  } | null => {
    if (!workflowDefinition) return null;

    // Handle array field patterns like "directorDetails[0].dateOfBirth"
    const baseFieldId = fieldId.split("[")[0].split(".")[0];

    const allMatches: Array<{
      stepId: string;
      screenId: string;
      screenPath: string;
      stage?: string;
      step: any;
      isVisible: boolean;
      isRequired: boolean;
    }> = [];

    // Collect all possible locations for this field
    for (const step of workflowDefinition.steps) {
      for (const screen of step.screens) {
        if (screen.formFields) {
          const found = findFieldInFormFields(
            screen.formFields,
            baseFieldId,
            fieldId
          );
          if (found) {
            const isVisible = isFieldVisibleInContext(
              fieldId,
              step.id,
              screen.id
            );
            const isRequired = isFieldRequiredInStep(
              step,
              fieldId,
              baseFieldId
            );

            allMatches.push({
              stepId: step.id,
              screenId: screen.id,
              screenPath: screen.path,
              stage: step.stage,
              step: step,
              isVisible,
              isRequired,
            });
          }
        }
      }
    }

    if (allMatches.length === 0) return null;

    // Filter to only visible matches first
    const visibleMatches = allMatches.filter((match) => match.isVisible);
    const matchesToConsider =
      visibleMatches.length > 0 ? visibleMatches : allMatches;

    // If only one visible match, return it
    if (matchesToConsider.length === 1) {
      const match = matchesToConsider[0];
      return {
        stepId: match.stepId,
        screenId: match.screenId,
        screenPath: match.screenPath,
        stage: match.stage,
      };
    }

    // Multiple matches found - apply prioritization logic
    const activeStage = preferredStage || getActiveStage();

    if (activeStage) {
      // First priority: Match current/preferred stage AND visible
      const stageVisibleMatch = matchesToConsider.find(
        (match) => match.stage === activeStage && match.isVisible
      );
      if (stageVisibleMatch) {
        return {
          stepId: stageVisibleMatch.stepId,
          screenId: stageVisibleMatch.screenId,
          screenPath: stageVisibleMatch.screenPath,
          stage: stageVisibleMatch.stage,
        };
      }

      // Second priority: Match current/preferred stage (even if not visible)
      const stageMatch = matchesToConsider.find(
        (match) => match.stage === activeStage
      );
      if (stageMatch) {
        return {
          stepId: stageMatch.stepId,
          screenId: stageMatch.screenId,
          screenPath: stageMatch.screenPath,
          stage: stageMatch.stage,
        };
      }
    }

    // Third priority: Check if field is required and visible in any of the stages
    const requiredVisibleMatches = matchesToConsider.filter(
      (match) => match.isRequired && match.isVisible
    );

    if (requiredVisibleMatches.length > 0) {
      const firstRequiredVisible = requiredVisibleMatches[0];
      return {
        stepId: firstRequiredVisible.stepId,
        screenId: firstRequiredVisible.screenId,
        screenPath: firstRequiredVisible.screenPath,
        stage: firstRequiredVisible.stage,
      };
    }

    // Fourth priority: Check if field is required in any of the stages
    const requiredMatches = matchesToConsider.filter(
      (match) => match.isRequired
    );

    if (requiredMatches.length > 0) {
      const firstRequired = requiredMatches[0];
      return {
        stepId: firstRequired.stepId,
        screenId: firstRequired.screenId,
        screenPath: firstRequired.screenPath,
        stage: firstRequired.stage,
      };
    }

    // Fallback: Return the first visible match, or first match if no visible ones
    const firstMatch = matchesToConsider[0];
    return {
      stepId: firstMatch.stepId,
      screenId: firstMatch.screenId,
      screenPath: firstMatch.screenPath,
      stage: firstMatch.stage,
    };
  };

  /**
   * Check if a field is marked as required in a specific step
   */
  const isFieldRequiredInStep = (
    step: any,
    fieldId: string,
    baseFieldId: string
  ): boolean => {
    for (const screen of step.screens) {
      if (screen.formFields) {
        const isRequired = checkFieldRequiredStatus(
          screen.formFields,
          fieldId,
          baseFieldId
        );
        if (isRequired) return true;
      }
    }
    return false;
  };

  /**
   * Recursively check if a field is required in form fields
   */
  const checkFieldRequiredStatus = (
    formFields: any[],
    fieldId: string,
    baseFieldId: string
  ): boolean => {
    for (const field of formFields) {
      // Direct field match
      if (field.id === baseFieldId && field.required === true) {
        return true;
      }

      // Check in array itemFields
      if (field.type === "array" && field.itemFields) {
        if (field.id === baseFieldId && field.required === true) {
          return true;
        }
        if (checkFieldRequiredStatus(field.itemFields, fieldId, baseFieldId)) {
          return true;
        }
      }

      // Check in conditional fields
      if (field.type === "conditional" && field.fields) {
        if (checkFieldRequiredStatus(field.fields, fieldId, baseFieldId)) {
          return true;
        }
      }

      // Check in toggle fields
      if (field.type === "toggleFields" && field.fields) {
        for (const toggleField of field.fields) {
          if (
            toggleField.itemFields &&
            checkFieldRequiredStatus(
              toggleField.itemFields,
              fieldId,
              baseFieldId
            )
          ) {
            return true;
          }
        }
      }

      // Check in connectedParties fields
      if (field.type === "connectedParties" && field.tabFields) {
        for (const tabKey of Object.keys(field.tabFields)) {
          const tabFields = field.tabFields[tabKey];
          if (
            Array.isArray(tabFields) &&
            checkFieldRequiredStatus(tabFields, fieldId, baseFieldId)
          ) {
            return true;
          }
        }
      }

      // Check nested fields
      if (
        field.fields &&
        checkFieldRequiredStatus(field.fields, fieldId, baseFieldId)
      ) {
        return true;
      }
    }
    return false;
  };

  /**
   * Recursively search for a field in form fields structure
   */
  const findFieldInFormFields = (
    formFields: any[],
    baseFieldId: string,
    fullFieldId: string
  ): boolean => {
    for (const field of formFields) {
      // Direct field match
      if (field.id === baseFieldId) {
        return true;
      }

      // Check in array itemFields (for directorDetails, etc.)
      if (field.type === "array" && field.itemFields) {
        if (field.id === baseFieldId) {
          return true;
        }
        // Check if the field is nested within this array
        if (
          fullFieldId.startsWith(field.id + "[") ||
          fullFieldId.startsWith(field.id + ".")
        ) {
          return true;
        }
        if (findFieldInFormFields(field.itemFields, baseFieldId, fullFieldId)) {
          return true;
        }
      }

      // Check in conditional fields
      if (field.type === "conditional" && field.fields) {
        if (findFieldInFormFields(field.fields, baseFieldId, fullFieldId)) {
          return true;
        }
      }

      // Check in toggle fields
      if (field.type === "toggleFields" && field.fields) {
        for (const toggleField of field.fields) {
          if (
            toggleField.itemFields &&
            findFieldInFormFields(
              toggleField.itemFields,
              baseFieldId,
              fullFieldId
            )
          ) {
            return true;
          }
        }
      }

      // Check in connectedParties fields
      if (field.type === "connectedParties" && field.tabFields) {
        for (const tabKey of Object.keys(field.tabFields)) {
          const tabFields = field.tabFields[tabKey];
          if (
            Array.isArray(tabFields) &&
            findFieldInFormFields(tabFields, baseFieldId, fullFieldId)
          ) {
            return true;
          }
        }
      }

      // Check nested fields
      if (
        field.fields &&
        findFieldInFormFields(field.fields, baseFieldId, fullFieldId)
      ) {
        return true;
      }
    }

    return false;
  };

  /**
   * Enhanced error processing to find correct step/screen locations with stage awareness and field visibility
   */
  const enhanceErrorsWithLocation = (
    errors: ValidationError[]
  ): ValidationError[] => {
    const activeStage = getActiveStage();

    // First, deduplicate errors by fieldId
    const uniqueErrors = errors.reduce((acc, error) => {
      const existingError = acc.find((e) => e.fieldId === error.fieldId);
      if (!existingError) {
        acc.push(error);
      }
      return acc;
    }, [] as ValidationError[]);

    return uniqueErrors.map((error) => {
      // Use the stage from error if available, otherwise use current stage
      const preferredStage = error.stage || activeStage || undefined;
      const location = findFieldLocation(error.fieldId, preferredStage);

      if (location) {
        // Get the correct field label using conditional logic
        const correctLabel = getCorrectFieldLabel(
          error.fieldId,
          location.stepId,
          location.screenId
        );

        return {
          ...error,
          stepId: location.stepId,
          screenId: location.screenId,
          stage: location.stage,
          fieldLabel: correctLabel, // Update the field label with conditional logic
        };
      }

      // If we can't find the field location, keep original error data
      console.warn(`Could not find location for field: ${error.fieldId}`);
      return error;
    });
  };

  /**
   * Handle Fix Error button click - redirect to the specific step/screen
   * FIXED: Properly handle showAllScreens mode
   */
  const handleFixError = (error: ValidationError) => {
    const activeStage = getActiveStage();
    const preferredStage = error.stage || activeStage || undefined;
    const location = findFieldLocation(error.fieldId, preferredStage);

    if (!location) {
      console.error(`Could not find location for field: ${error.fieldId}`);
      return;
    }

    // Close the modal first
    onClose();

    if (showAllScreens) {
      // In single-page mode: try scroll first, then set navigation state as fallback
      const scrolled = scrollToStepScreen(location.stepId, location.screenId, {
        fieldId: error.fieldId,
      });

      if (!scrolled) {
        // If scroll failed (element not rendered), update navigation state
        // This will trigger a re-render with the correct screen visible
        setCurrentStep(location.stepId);
        setCurrentScreen(location.screenId);

        // Try scrolling again after a brief delay to allow re-render
        setTimeout(() => {
          scrollToStepScreen(location.stepId, location.screenId, {
            fieldId: error.fieldId,
          });
        }, 100);
      }
    } else {
      // In paginated mode: use traditional navigation
      if (navigateToScreen) {
        navigateToScreen(location.stepId, location.screenId);
      } else {
        // Fallback to direct router navigation
        const redirectUrl = redirectionURLByPersistingQuery(
          "",
          `${process.env.NEXT_PUBLIC_DOMAIN_BASE_URL}/${currentJurisdiction}/${location.stepId}/${location.screenPath}`
        );
        router.push(redirectUrl as string);
      }
    }
  };

  /**
   * Get step name from workflow definition
   */
  const getStepName = (stepId: string): string => {
    if (!workflowDefinition) return stepId;
    const step = workflowDefinition.steps.find((s: any) => s.id === stepId);
    return step?.name || stepId;
  };

  /**
   * Get screen name from workflow definition
   */
  const getScreenName = (stepId: string, screenId: string): string => {
    if (!workflowDefinition) return screenId;
    const step = workflowDefinition.steps.find((s: any) => s.id === stepId);
    if (!step) return screenId;
    const screen = step.screens.find((s: any) => s.id === screenId);
    return screen?.name || screen?.component || screenId;
  };

  /**
   * Get stage name from step
   */
  const getStageName = (stepId: string): string => {
    if (!workflowDefinition) return "";
    const step = workflowDefinition.steps.find((s: any) => s.id === stepId);
    return step?.stage || "";
  };

  const enhancedErrors = enhanceErrorsWithLocation(errors);

  // Group errors by stage for better organization
  const errorsByStage = enhancedErrors.reduce((acc, error) => {
    const stage = getStageName(error.stepId) || "unknown";
    if (!acc[stage]) {
      acc[stage] = [];
    }
    acc[stage].push(error);
    return acc;
  }, {} as Record<string, ValidationError[]>);

  const currentStageErrors = enhancedErrors.filter((error) => {
    const errorStage = getStageName(error.stepId);
    const activeStage = getActiveStage();
    return errorStage === activeStage;
  });

  // Show current stage errors first, then others
  const sortedErrors = [
    ...currentStageErrors,
    ...enhancedErrors.filter((error) => !currentStageErrors.includes(error)),
  ];

  return (
    <CustomModal show={isOpen} onClose={onClose}>
      <div className="bg-white rounded-sm shadow-lg md:min-w-[600px] max-w-2xl w-full max-h-[80vh] overflow-hidden border">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b">
          <div className="flex items-center">
            <AlertCircle className="text-red-500 w-5 h-5 mr-2" />
            <h3 className="text-lg font-semibold text-red-600">
              Required Fields Missing
            </h3>
          </div>
          <Button
            onClick={onClose}
            variant="transparent"
            className="text-gray-400 hover:text-gray-600 transition-colors p-1"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        {/* Content */}
        <div className="p-4 overflow-y-auto max-h-[60vh]">
          <p className="text-sm text-gray-600 mb-4">
            Please fix the following errors to continue:
          </p>

          <div className="space-y-3">
            {sortedErrors.map((error, index) => {
              const location = findFieldLocation(error.fieldId, error.stage);
              const stepName = location
                ? getStepName(location.stepId)
                : getStepName(error.stepId);
              const screenName = location
                ? getScreenName(location.stepId, location.screenId)
                : getScreenName(error.stepId, error.screenId);
              const stageName = location?.stage || getStageName(error.stepId);
              const isCurrentStage = stageName === getActiveStage();

              return (
                <div
                  key={`${error.fieldId}-${index}`} // Use fieldId + index for unique keys
                  className={`flex items-center p-3 rounded-lg border transition-colors`}
                >
                  <div className="flex-1">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <p className="text-sm font-medium text-gray-900">
                            {error.fieldLabel}
                          </p>
                        </div>
                        <p className="text-xs text-gray-600 mb-1">
                          {error.message}
                        </p>
                      </div>
                      <Button
                        onClick={() => handleFixError(error)}
                        variant="outline"
                        className={`ml-3 text-xs px-3 py-1.5 h-auto flex items-center gap-1 transition-colors ${"text-red-600 bg-red-50 border-red-200 hover:bg-red-100"}`}
                      >
                        Fix Error
                        <ArrowRight className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-between items-center gap-2 p-4 border-t bg-gray-50">
          <div className="text-xs text-gray-500">
            <p>
              {sortedErrors.length} error{sortedErrors.length !== 1 ? "s" : ""}{" "}
              found
            </p>
          </div>
          <Button
            variant="outline"
            onClick={onClose}
            className="px-4 py-2 text-sm"
          >
            Close
          </Button>
        </div>
      </div>
    </CustomModal>
  );
};

export default ValidationErrorModal;