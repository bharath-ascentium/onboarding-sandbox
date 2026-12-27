"use client";

// src/components/RenderFields/HierarchicalToggle.tsx - With Auto-scroll functionality
import React, { useState, useEffect, useRef } from "react";
import { Label } from "@/shadcn/components/ui/label";
import { AlertCircle } from "lucide-react";
import { cn } from "@/shadcn/lib/utils";
import { YesNoToggle } from "@incorp-inc/storybook-package";
import RenderFields from "./RenderFields";
import { FieldValidator } from "@incorp-inc/commons-package";

interface HierarchicalStep {
  id: string;
  label: string;
  description?: string;
  required?: boolean;
  toolTip?: any;
  yesOption?: {
    label?: string;
    nextStep?: string;
    fields?: any[];
    dataKey?: string; // Key to group fields under (e.g., "nric", "fin", "passport")
  };
  noOption?: {
    label?: string;
    nextStep?: string;
    fields?: any[];
    dataKey?: string; // Key to group fields under
  };
}

interface HierarchicalToggleProps {
  id: string;
  label?: string;
  description?: string;
  required?: boolean;
  disabled?: boolean;
  error?: boolean | string;
  errorMessage?: string;
  toolTip?: any;
  steps: HierarchicalStep[];
  value?: Record<string, any>;
  onChange?: (value: Record<string, any>) => void;
  className?: string;
  dependsOn?: any;
  autoSelectWhen?: any;
  formData?: Record<string, any>;
  fieldErrors?: Record<string, string[]>; // Accept field errors from parent
  contextHandlers?: any; // Context handlers from parent
  field: any
}

// Confirmation modal component
interface ConfirmationModalProps {
  isOpen: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  title: string;
  message: string;
}

const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  isOpen,
  onConfirm,
  onCancel,
  title,
  message,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black bg-opacity-50"
        onClick={onCancel}
      />

      {/* Modal */}
      <div className="relative bg-white rounded-lg shadow-xl max-w-md mx-4 p-6">
        <div className="flex items-start gap-3">
          <div className="flex-shrink-0">
            <AlertCircle className="h-6 w-6 text-amber-500" />
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-medium text-gray-900 mb-2">{title}</h3>
            <p className="text-sm text-gray-600 mb-4">{message}</p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={onCancel}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={onConfirm}
                className="px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-md transition-colors"
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const HierarchicalToggle: React.FC<HierarchicalToggleProps> = ({
  id,
  label,
  description,
  required = false,
  disabled = false,
  error,
  errorMessage,
  toolTip,
  steps = [],
  value = {},
  onChange,
  field,
  className,
  dependsOn,
  autoSelectWhen,
  formData: payloadFormData,
  fieldErrors = {},
  contextHandlers = {},
}) => {
  // Extract context handlers with fallbacks
  const { useWorkflow = () => ({ formData: {}, errors: {} }) } =
    contextHandlers;

  const { formData: workflowFormData, errors } = useWorkflow();
  const formData = payloadFormData || workflowFormData;

  // Create refs for each step's fields container
  const stepFieldsRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const scrollTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Helper function to scroll to newly rendered fields
  const scrollToNewFields = (stepId: string) => {
    // Clear any existing timeout
    if (scrollTimeoutRef.current) {
      clearTimeout(scrollTimeoutRef.current);
    }

    // Use setTimeout to ensure DOM has updated
    scrollTimeoutRef.current = setTimeout(() => {
      const fieldsContainer = stepFieldsRefs.current[stepId];
      if (fieldsContainer) {
        fieldsContainer.scrollIntoView({
          behavior: "smooth",
          block: "nearest",
          inline: "nearest",
        });
      }
    }, 100); // Small delay to ensure DOM is updated
  };

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }
    };
  }, []);

  // Helper function to calculate active steps based on current step values
  const calculateActiveSteps = (currentStepValues: Record<string, any>) => {
    if (steps.length === 0) return [];

    const newActiveSteps = [steps[0].id];
    let currentStep: any = steps[0];

    while (currentStep) {
      const currentStepValue = currentStepValues[currentStep.id];

      if (currentStepValue === undefined) break;

      const nextStepId =
        currentStepValue === "yes"
          ? currentStep.yesOption?.nextStep
          : currentStep.noOption?.nextStep;

      if (nextStepId) {
        newActiveSteps.push(nextStepId);
        currentStep = steps.find((s) => s.id === nextStepId);
      } else {
        break;
      }
    }

    return newActiveSteps;
  };

  // Initialize state with proper active steps calculation
  const [stepValues, setStepValues] = useState<Record<string, any>>(value);
  const [activeSteps, setActiveSteps] = useState<string[]>(() => {
    return calculateActiveSteps(value);
  });
  const [previousDependencyValue, setPreviousDependencyValue] =
    useState<any>(null);

  // Confirmation modal state
  const [confirmationState, setConfirmationState] = useState<{
    isOpen: boolean;
    pendingStepId: string | null;
    pendingValue: boolean | null;
  }>({
    isOpen: false,
    pendingStepId: null,
    pendingValue: null,
  });

  // Initialize with first step always active and calculate based on initial values
  useEffect(() => {
    if (steps.length > 0) {
      const initialActiveSteps = calculateActiveSteps(value || {});
      setActiveSteps(initialActiveSteps);
    }
  }, [steps, value]);

  // Watch for dependency changes and clear data when it changes
  useEffect(() => {
    if (dependsOn && formData?.[dependsOn] !== undefined) {
      const currentDependencyValue = formData[dependsOn];

      if (
        previousDependencyValue !== null &&
        previousDependencyValue !== currentDependencyValue
      ) {
        const clearedValues = {};
        setStepValues(clearedValues);
        setActiveSteps(steps.length > 0 ? [steps[0].id] : []);

        if (onChange) {
          console.log("OnChange with cleared values", clearedValues);
          onChange(clearedValues);
        }
      }

      setPreviousDependencyValue(currentDependencyValue);
    }
  }, [formData?.[dependsOn], dependsOn, previousDependencyValue, steps]);

  // Handle auto-selection based on dependency
  useEffect(() => {
    if (autoSelectWhen && formData?.[autoSelectWhen.fieldName] !== undefined && !field?.defaultValue) {
      const shouldAutoSelect =
        formData[autoSelectWhen.fieldName] === autoSelectWhen.fieldValue;

      if (shouldAutoSelect) {
        const newStepValues = { ...stepValues };
        newStepValues[autoSelectWhen.selectStep] = autoSelectWhen.selectOption;

        const newActiveSteps = calculateActiveSteps(newStepValues);

        setStepValues(newStepValues);
        setActiveSteps(newActiveSteps);

        if (onChange) {
          console.log("OnChange with newStepValues", newStepValues);
          onChange(newStepValues);
        }
      }
    }
  }, [formData?.[autoSelectWhen?.fieldName], autoSelectWhen, steps]);

  // Update local state when value prop changes
  useEffect(() => {
    if (value !== stepValues) {
      setStepValues(value);
      const newActiveSteps = calculateActiveSteps(value);
      setActiveSteps(newActiveSteps);
    }
  }, [value]);

  // Get data key for the current step option
  const getDataKey = (
    step: HierarchicalStep,
    option: "yes" | "no"
  ): string | null => {
    if (option === "yes") {
      return step.yesOption?.dataKey || null;
    } else {
      return step.noOption?.dataKey || null;
    }
  };

  // Helper function to check if there are filled values in current selection AND all child hierarchies
  const hasFilledValues = (step: HierarchicalStep): boolean => {
    // Check current step's direct fields
    const currentStepValue = stepValues[step.id];
    if (currentStepValue) {
      const currentOption =
        currentStepValue === "yes" ? step.yesOption : step.noOption;

      if (currentOption && currentOption.fields) {
        const dataKey = currentOption.dataKey;
        const fieldsData = dataKey ? stepValues[dataKey] : stepValues;

        if (fieldsData) {
          // Check if any field has a non-empty value
          const hasDirectValues = currentOption.fields.some((field: any) => {
            const fieldValue = fieldsData[field.id];
            return (
              fieldValue !== undefined &&
              fieldValue !== null &&
              fieldValue !== "" &&
              (typeof fieldValue !== "object" ||
                Object.keys(fieldValue).length > 0)
            );
          });

          if (hasDirectValues) return true;
        }
      }
    }

    // Check all child steps recursively
    const currentStepIndex = steps.findIndex((s) => s.id === step.id);
    const childSteps = steps.slice(currentStepIndex + 1);

    return childSteps.some((childStep) => {
      return hasFilledValuesInStep(childStep);
    });
  };

  // Helper function to check if a specific step has filled values (for recursive checking)
  const hasFilledValuesInStep = (step: HierarchicalStep): boolean => {
    const stepValue = stepValues[step.id];
    if (!stepValue) return false;

    const option = stepValue === "yes" ? step.yesOption : step.noOption;
    if (!option) return false;

    // Check direct fields in this step
    if (option.fields) {
      const dataKey = option.dataKey;
      const fieldsData = dataKey ? stepValues[dataKey] : stepValues;

      if (fieldsData) {
        const hasValues = option.fields.some((field: any) => {
          const fieldValue = fieldsData[field.id];
          return (
            fieldValue !== undefined &&
            fieldValue !== null &&
            fieldValue !== "" &&
            (typeof fieldValue !== "object" ||
              Object.keys(fieldValue).length > 0)
          );
        });

        if (hasValues) return true;
      }
    }

    // Check if this step leads to another step (child hierarchy)
    const nextStepId = option.nextStep;
    if (nextStepId) {
      const nextStep = steps.find((s) => s.id === nextStepId);
      if (nextStep) {
        return hasFilledValuesInStep(nextStep);
      }
    }

    return false;
  };

  // Helper function to get nested field error key
  const getNestedFieldErrorKey = (
    stepId: string,
    fieldId: string,
    dataKey?: string
  ) => {
    if (dataKey) {
      return `${id}.${dataKey}.${fieldId}`;
    }
    return `${id}.${stepId}.${fieldId}`;
  };

  // Function to actually perform the step change with proper cleanup
  const performStepChange = (stepId: string, selectedValue: boolean) => {
    const step = steps.find((s) => s.id === stepId);
    if (!step) return;

    const previousStepValue = stepValues[stepId];
    const newStepValues = { ...stepValues };
    const selectedOption = selectedValue ? "yes" : "no";
    newStepValues[stepId] = selectedOption;

    // Clear any subsequent step values and their nested data
    const currentStepIndex = steps.findIndex((s) => s.id === stepId);
    const subsequentSteps = steps.slice(currentStepIndex + 1);

    // Clear subsequent steps and their data keys
    subsequentSteps.forEach((subsequentStep) => {
      delete newStepValues[subsequentStep.id];

      // Also clear data keys for subsequent steps
      if (subsequentStep.yesOption?.dataKey) {
        delete newStepValues[subsequentStep.yesOption.dataKey];
      }
      if (subsequentStep.noOption?.dataKey) {
        delete newStepValues[subsequentStep.noOption.dataKey];
      }
    });

    // Clear data keys from the current step's non-selected option
    const currentStep = steps[currentStepIndex];
    if (currentStep) {
      if (selectedOption === "yes" && currentStep.noOption?.dataKey) {
        delete newStepValues[currentStep.noOption.dataKey];
      } else if (selectedOption === "no" && currentStep.yesOption?.dataKey) {
        delete newStepValues[currentStep.yesOption.dataKey];
      }
    }

    // Initialize the selected data key if it exists
    const selectedDataKey = getDataKey(step, selectedOption);
    if (selectedDataKey) {
      newStepValues[selectedDataKey] = {};
    }

    // Calculate active steps based on the new step values
    const newActiveSteps = calculateActiveSteps(newStepValues);

    newStepValues.manuallyUpdated = true;

    setStepValues(newStepValues);
    setActiveSteps(newActiveSteps);

    if (onChange) {
      onChange(newStepValues);
    }

    // Check if new fields are being rendered and scroll to them
    const selectedStepOption = selectedValue ? step.yesOption : step.noOption;
    const hasNewFields =
      selectedStepOption &&
      selectedStepOption.fields &&
      selectedStepOption.fields.length > 0;

    // Only scroll if:
    // 1. There are new fields to render
    // 2. The step value actually changed (not just initial render)
    // 3. The step is not hidden (auto-selected)
    if (
      hasNewFields &&
      previousStepValue !== selectedOption &&
      !isStepHidden(step)
    ) {
      scrollToNewFields(stepId);
    }
  };

  // Handle step toggle change - Updated to check for filled values and show confirmation
  const handleStepChange = (stepId: string, selectedValue: boolean) => {
    const step = steps.find((s) => s.id === stepId);
    if (!step) return;

    const currentStepValue = stepValues[stepId];

    // If there's no current value or it's the same as the new value, proceed directly
    if (
      !currentStepValue ||
      currentStepValue === (selectedValue ? "yes" : "no")
    ) {
      performStepChange(stepId, selectedValue);
      return;
    }

    // Check if there are filled values in the current selection
    if (hasFilledValues(step)) {
      // Show confirmation modal
      setConfirmationState({
        isOpen: true,
        pendingStepId: stepId,
        pendingValue: selectedValue,
      });
    } else {
      // No filled values, proceed directly
      performStepChange(stepId, selectedValue);
    }
  };

  // Handle confirmation modal actions
  const handleConfirmChange = () => {
    if (
      confirmationState.pendingStepId &&
      confirmationState.pendingValue !== null
    ) {
      performStepChange(
        confirmationState.pendingStepId,
        confirmationState.pendingValue
      );
    }
    setConfirmationState({
      isOpen: false,
      pendingStepId: null,
      pendingValue: null,
    });
  };

  const handleCancelChange = () => {
    setConfirmationState({
      isOpen: false,
      pendingStepId: null,
      pendingValue: null,
    });
  };

  // Handle field changes within steps
  const handleFieldChange = (
    fieldId: string,
    fieldValue: any,
    dataKey?: string
  ) => {
    const newStepValues = { ...stepValues };

    if (dataKey) {
      // Store under the data key structure
      if (!newStepValues[dataKey]) {
        newStepValues[dataKey] = {};
      }
      newStepValues[dataKey][fieldId] = fieldValue;
    } else {
      // Store directly
      newStepValues[fieldId] = fieldValue;
    }

    setStepValues(newStepValues);
    if (onChange) {
      onChange(newStepValues);
    }
  };

  // Check if step should be hidden based on auto-selection
  const isStepHidden = (step: HierarchicalStep): boolean => {
    if (
      autoSelectWhen &&
      autoSelectWhen.selectStep === step.id &&
      formData[autoSelectWhen.fieldName] === autoSelectWhen.fieldValue
    ) {
      return true;
    }
    return false;
  };

  // Get fields and data key for a specific step based on its current value
  const getStepInfo = (
    step: HierarchicalStep
  ): { fields: any[]; dataKey?: string } => {
    // If step is auto-selected, show the fields for the auto-selected option
    if (
      autoSelectWhen &&
      autoSelectWhen.selectStep === step.id &&
      formData[autoSelectWhen.fieldName] === autoSelectWhen.fieldValue
    ) {
      const option =
        autoSelectWhen.selectOption === "yes" ? step.yesOption : step.noOption;
      return {
        fields: option?.fields || [],
        dataKey: option?.dataKey,
      };
    }

    const stepValue = stepValues[step.id];
    if (stepValue === "yes") {
      return {
        fields: step.yesOption?.fields || [],
        dataKey: step.yesOption?.dataKey,
      };
    } else if (stepValue === "no") {
      return {
        fields: step.noOption?.fields || [],
        dataKey: step.noOption?.dataKey,
      };
    }
    return { fields: [] };
  };

  // Get field value from the correct location (nested or direct)
  const getFieldValue = (fieldId: string, dataKey?: string) => {
    if (dataKey && stepValues[dataKey]) {
      return stepValues[dataKey][fieldId];
    }
    return stepValues[fieldId];
  };

  // Get calculated minDate for nested date fields
  const getCalculatedMinDate = (field: any, dataKey?: string) => {
    if (field.type !== "date" || !field.minDateValue) {
      return FieldValidator.constructDate(field.minDate);
    }

    const fieldsData = dataKey ? stepValues[dataKey] : stepValues;
    const dependentValue = fieldsData?.[field.minDateValue];

    if (dependentValue) {
      const issueDate = new Date(dependentValue);
      if (!isNaN(issueDate.getTime())) {
        const nextDay = new Date(issueDate);
        nextDay.setDate(nextDay.getDate() + 1);
        return nextDay;
      }
    }

    return field.minDate;
  };

  // Get error for nested field
  const getNestedFieldError = (
    stepId: string,
    fieldId: string,
    dataKey?: string
  ) => {
    const errorKey = getNestedFieldErrorKey(stepId, fieldId, dataKey);
    const fieldError = fieldErrors[errorKey];
    return fieldError && fieldError.length > 0 ? fieldError[0] : undefined;
  };

  // Convert stepValue to the format expected by YesNoToggle
  const getToggleValue = (stepId: string) => {
    const stepValue = stepValues[stepId];
    if (stepValue === "yes") return "yes";
    if (stepValue === "no") return "no";
    return null;
  };

  return (
    <>
      <div className={cn("space-y-3 md:space-y-6", className)}>
        {/* Main Label */}
        {label && (
          <div className="flex items-start">
            <Label
              className={cn(
                "text-base font-medium text-accent",
                disabled && "text-gray-500"
              )}
            >
              {label}
              {required && <span className="text-red-500 text-sm ml-1">*</span>}
            </Label>
          </div>
        )}

        {/* Render Active Steps */}
        <div className="space-y-6">
          {steps.map((step, index) => {
            const isStepActive = activeSteps.includes(step.id);
            const isHidden = isStepHidden(step);

            if (!isStepActive) return null;

            const { fields: fieldsToRender, dataKey } = getStepInfo(step);

            return (
              <div
                key={step.id}
                style={{ paddingLeft: `${index * 30}px` }}
                className="space-y-6"
              >
                {/* Step Label and Toggle - Hide toggle if step is auto-selected */}
                {!isHidden && (
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex-1">
                      <Label className="text-sm font-medium text-accent">
                        {step.label}
                      </Label>
                      {step.description && (
                        <p className="text-xs text-gray-500 mt-1">
                          {step.description}
                        </p>
                      )}
                    </div>

                    <YesNoToggle
                      id={`${id}-${step.id}`}
                      value={getToggleValue(step.id)}
                      disabled={
                        disabled ||
                        formData?.acraFetchedFields?.includes(
                          `${id}.${step.id}`
                        )
                      }
                      onChange={(value) => handleStepChange(step.id, value)}
                      size="md"
                    />
                  </div>
                )}

                {/* Render Fields for Selected Option */}
                {fieldsToRender.length > 0 && (
                  <div
                    ref={(el) => {
                      stepFieldsRefs.current[step.id] = el;
                    }}
                    className={cn(
                      "md:space-y-8 space-y-5",
                      !isHidden && "ml-4 pl-4"
                    )}
                  >
                    {fieldsToRender.map((field) => {
                      const fieldValue = getFieldValue(field.id, dataKey);
                      const calculatedMinDate = getCalculatedMinDate(
                        field,
                        dataKey
                      );
                      const fieldError = getNestedFieldError(
                        step.id,
                        field.id,
                        dataKey
                      );

                      return (
                        <RenderFields
                          key={field.id}
                          field={{
                            ...field,
                            disabled:
                              field.disabled ||
                              disabled ||
                              formData?.acraFetchedFields?.includes(
                                `${id}.${dataKey}.${field.id}`
                              ),
                            minDate: calculatedMinDate,
                            error: !!fieldError,
                            errorMessage: fieldError,
                            // IMPORTANT: Pass contextHandlers to nested fields
                            contextHandlers,
                            onChange: (e: any) => {
                              const value =
                                field.type === "boolean"
                                  ? e.target.checked
                                  : field.type === "date" ||
                                    field.type === "address"
                                    ? e
                                    : field.type === "phoneNumber"
                                      ? e.value
                                      : e.target?.value || "";

                              // Special handling for issue date changes - clear dependent expiry dates
                              if (field.type === "date") {
                                // Find dependent expiry fields in the same step
                                const stepInfo = getStepInfo(step);
                                const dependentFields = stepInfo.fields.filter(
                                  (f: any) =>
                                    f.minDateValue === field.id &&
                                    f.type === "date"
                                );

                                if (dependentFields.length > 0 && value) {
                                  const newIssueDate = new Date(value);

                                  dependentFields.forEach((depField: any) => {
                                    const currentExpiryValue = getFieldValue(
                                      depField.id,
                                      dataKey
                                    );
                                    if (currentExpiryValue) {
                                      const currentExpiryDate = new Date(
                                        currentExpiryValue
                                      );

                                      if (
                                        !isNaN(newIssueDate.getTime()) &&
                                        !isNaN(currentExpiryDate.getTime()) &&
                                        currentExpiryDate <= newIssueDate
                                      ) {
                                        // Clear the dependent expiry date
                                        setTimeout(() => {
                                          handleFieldChange(
                                            depField.id,
                                            "",
                                            dataKey
                                          );
                                        }, 0);
                                      }
                                    }
                                  });
                                }
                              }

                              handleFieldChange(field.id, value, dataKey);
                            },
                            value: fieldValue,
                          }}
                        />
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Error Message */}
        {error && (
          <p className="text-xs pt-2 flex items-center gap-1 text-red-500">
            <AlertCircle size={12} />
            {error}
          </p>
        )}
      </div>

      {/* Confirmation Modal */}
      <ConfirmationModal
        isOpen={confirmationState.isOpen}
        onConfirm={handleConfirmChange}
        onCancel={handleCancelChange}
        title="Confirm Change"
        message="You have already entered some information. Changing this selection will clear all the entered data. Are you sure you want to continue?"
      />
    </>
  );
};

export default HierarchicalToggle;
