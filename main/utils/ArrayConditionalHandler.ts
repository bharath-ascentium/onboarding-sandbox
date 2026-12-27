// utils/conditionalLogicHandler.ts

export interface ConditionalRule {
  when: string | { [key: string]: string };
  disableOptions?: string[];
  enableOptions?: string[];
  defaultValue?: string;
  resetValue?: boolean;
  allowedValues?: string[];
  disallowedValues?: string[];
  errorMessage?: string;
}

export interface FieldTrigger {
  targetField: string;
  action: "updateOptions" | "updateVisibility" | "updateValidation";
  conditions: ConditionalRule[];
}

export interface ConditionalDisabled {
  when: { [key: string]: string };
}

export class ConditionalLogicHandler {
  /**
   * Evaluate if a condition matches the current form data
   */
  static evaluateCondition(
    condition: string | { [key: string]: string },
    formData: Record<string, any>
  ): boolean {
    if (typeof condition === "string") {
      // Handle simple string conditions like "Singaporean" or "!Singaporean"
      const isNegated = condition.startsWith("!");
      const value = isNegated ? condition.slice(1) : condition;

      // For nationality checks, look at the nationality field
      const fieldValue = formData.nationality;

      if (isNegated) {
        return fieldValue !== value;
      }
      return fieldValue === value;
    }

    if (typeof condition === "object") {
      // Handle object conditions like { "nationality": "Singaporean" }
      return Object.entries(condition).every(([fieldKey, expectedValue]) => {
        const isNegated = expectedValue.startsWith("!");
        const value = isNegated ? expectedValue.slice(1) : expectedValue;
        const fieldValue = formData[fieldKey];

        if (isNegated) {
          return fieldValue !== value;
        }
        return fieldValue === value;
      });
    }

    return false;
  }

  /**
   * Process field options based on conditional rules and triggers
   */
  static processFieldOptions(
    field: any,
    formData: Record<string, any>,
    allFields?: any[]
  ): any {
    if (!field.options || !Array.isArray(field.options)) {
      return field;
    }

    // First, handle basic conditionalDisabled rules
    let processedOptions = field.options.map((option: any) => {
      let isDisabled = option.disabled || false;

      // Check conditionalDisabled rules
      if (option.conditionalDisabled) {
        const shouldDisable = this.evaluateCondition(
          option.conditionalDisabled.when,
          formData
        );
        isDisabled = isDisabled || shouldDisable;
      }

      return {
        ...option,
        disabled: isDisabled,
      };
    });

    // Then, handle triggers from other fields that affect this field
    if (allFields) {
      for (const otherField of allFields) {
        if (otherField.triggers) {
          for (const trigger of otherField.triggers) {
            if (
              trigger.targetField === field.id &&
              trigger.action === "updateOptions"
            ) {
              for (const condition of trigger.conditions) {
                if (this.evaluateCondition(condition.when, formData)) {
                  // Apply disable/enable logic
                  if (condition.disableOptions) {
                    processedOptions = processedOptions.map((option: any) => ({
                      ...option,
                      disabled:
                        option.disabled ||
                        condition.disableOptions!.includes(option.value),
                    }));
                  }

                  if (condition.enableOptions) {
                    processedOptions = processedOptions.map((option: any) => ({
                      ...option,
                      disabled: condition.enableOptions!.includes(option.value)
                        ? false
                        : option.disabled,
                    }));
                  }

                  break; // Apply first matching condition
                }
              }
            }
          }
        }
      }
    }

    return {
      ...field,
      options: processedOptions,
    };
  }

  /**
   * Get the appropriate default value based on conditional rules and triggers
   */
  static getConditionalDefaultValue(
    field: any,
    formData: Record<string, any>,
    currentValue?: any,
    allFields?: any[]
  ): any {
    // Check triggers from other fields that might set a default value for this field
    if (allFields) {
      for (const otherField of allFields) {
        if (otherField.triggers) {
          for (const trigger of otherField.triggers) {
            if (trigger.targetField === field.id) {
              for (const condition of trigger.conditions) {
                if (this.evaluateCondition(condition.when, formData)) {
                  if (condition.resetValue && condition.defaultValue) {
                    return condition.defaultValue;
                  }
                  if (condition.defaultValue && !currentValue) {
                    return condition.defaultValue;
                  }
                }
              }
            }
          }
        }
      }
    }

    return currentValue || field.defaultValue;
  }

  /**
   * Validate field value against conditional validation rules
   */
  static validateConditionalField(
    field: any,
    value: any,
    formData: Record<string, any>
  ): { isValid: boolean; errorMessage?: string } {
    if (!field.conditionalValidations) {
      return { isValid: true };
    }

    for (const validation of field.conditionalValidations) {
      if (this.evaluateCondition(validation.when, formData)) {
        // Check if value is in disallowed values
        if (validation.disallowedValues && typeof value === "object") {
          const selectedType = Object.keys(value)[0];
          if (validation.disallowedValues.includes(selectedType)) {
            return {
              isValid: false,
              errorMessage: validation.errorMessage || "Invalid selection",
            };
          }
        }

        // Check if value is not in allowed values
        if (validation.allowedValues && typeof value === "object") {
          const selectedType = Object.keys(value)[0];
          if (!validation.allowedValues.includes(selectedType)) {
            return {
              isValid: false,
              errorMessage: validation.errorMessage || "Invalid selection",
            };
          }
        }
      }
    }

    return { isValid: true };
  }

  /**
   * Handle field value changes and trigger dependent field updates
   */
  static handleFieldChange(
    changedFieldId: string,
    newValue: any,
    allFields: any[],
    formData: Record<string, any>,
    updateCallback: (fieldId: string, value: any) => void
  ): void {
    const changedField = allFields.find((f) => f.id === changedFieldId);

    if (!changedField?.triggers) {
      return;
    }

    // Update form data with new value for evaluation
    const updatedFormData = { ...formData, [changedFieldId]: newValue };

    // Process each trigger
    for (const trigger of changedField.triggers) {
      const targetField = allFields.find((f) => f.id === trigger.targetField);

      if (!targetField) continue;

      for (const condition of trigger.conditions) {
        if (this.evaluateCondition(condition.when, updatedFormData)) {
          if (condition.resetValue && condition.defaultValue) {
            // Reset the target field to the new default value
            if (targetField.type === "customRadio") {
              updateCallback(trigger.targetField, {
                [condition.defaultValue]: {},
              });
            } else {
              updateCallback(trigger.targetField, condition.defaultValue);
            }
          }
          break; // Only apply the first matching condition
        }
      }
    }
  }

  /**
   * Check if a field should be disabled based on conditions
   */
  static isFieldDisabled(field: any, formData: Record<string, any>): boolean {
    if (!field.conditionalDisabled) {
      return field.disabled || false;
    }

    return this.evaluateCondition(field.conditionalDisabled.when, formData);
  }

  /**
   * Get all cascading updates that should be applied when a field changes
   * This prevents multiple renders and continuous updates
   */
  static getCascadingUpdates(
    changedFieldId: string,
    newValue: any,
    allFields: any[],
    formData: Record<string, any>
  ): Record<string, any> {
    const changedField = allFields.find((f) => f.id === changedFieldId);
    const cascadingUpdates: Record<string, any> = {};

    if (!changedField?.triggers) {
      return cascadingUpdates;
    }

    // Update form data with new value for evaluation
    const updatedFormData = { ...formData, [changedFieldId]: newValue };

    // Process each trigger
    for (const trigger of changedField.triggers) {
      const targetField = allFields.find((f) => f.id === trigger.targetField);

      if (!targetField) continue;

      for (const condition of trigger.conditions) {
        if (this.evaluateCondition(condition.when, updatedFormData)) {
          if (condition.resetValue && condition.defaultValue) {
            // Add to cascading updates instead of updating immediately
            if (targetField.type === "customRadio") {
              cascadingUpdates[trigger.targetField] = {
                [condition.defaultValue]: {},
              };
            } else {
              cascadingUpdates[trigger.targetField] = condition.defaultValue;
            }
          }
          break; // Only apply the first matching condition
        }
      }
    }

    return cascadingUpdates;
  }
}
