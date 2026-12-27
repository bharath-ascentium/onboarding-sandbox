/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Utility functions for working with workflow data
 * @module workflowUtils
 */

import {
  acraRecordData,
  FormField,
  Screen,
  WorkflowDefinition,
} from "@incorp-inc/commons-package";

/**
 * Extracts flat form data from structured workflow data
 * @param {any} structuredData - Structured workflow data
 * @returns {Record<string, any>} Flat form data
 */
export function extractFlatFormData(structuredData: any): Record<string, any> {
  const flatData: Record<string, any> = {};

  // If not structured properly, return as is or empty object
  if (!structuredData || typeof structuredData !== "object") {
    return structuredData || {};
  }

  // Check if it has a formValues property (fallback format)
  if (structuredData.formValues) {
    return structuredData.formValues;
  }

  // If no steps, it might already be flat data
  if (!structuredData.steps) {
    return structuredData;
  }

  // Process each step
  for (const step of structuredData.steps) {
    if (!step.screens) continue;

    // Process each screen
    for (const screen of step.screens) {
      if (!screen.formFields) continue;

      // Process each field
      for (const field of screen.formFields) {
        // Add the main field value if it exists
        if (field.id && field.value !== undefined) {
          flatData[field.id] = field.value;
        }

        // Handle textArray fields (e.g., companyNameAlternative1)
        if (field.type === "textArray") {
          for (const key in field) {
            if (
              key.startsWith(field.id + "Alternative") &&
              field[key] !== undefined
            ) {
              flatData[key] = field[key];
            }
          }
        }

        // Handle conditional fields
        if (field.type === "conditional" && Array.isArray(field.fields)) {
          for (const subField of field.fields) {
            if (subField.id && subField.value !== undefined) {
              flatData[subField.id] = subField.value;
            }
          }
        }

        // Handle array fields (like shareholders, share classes)
        if (field.type === "array" && field.items) {
          flatData[field.id] = field.items;
        }
      }
    }
  }

  return flatData;
}

export function extractFormFieldIds(
  config: WorkflowDefinition
): Record<string, string> {
  const fieldIds = new Set<string>();

  function getIdsFromFields(fields: FormField[]): void {
    // Add defensive check for fields array
    if (!fields || !Array.isArray(fields)) {
      return;
    }

    fields.forEach((field) => {
      // Add defensive check for field object
      if (!field || typeof field !== "object") {
        return;
      }

      if (field.id) {
        fieldIds.add(field.id);
      }

      if (field.itemFields?.length) {
        field.itemFields.forEach((itemField) => {
          if (itemField && itemField.id) {
            fieldIds.add(itemField.id);
          }
          if (itemField && itemField.itemFields?.length) {
            getIdsFromFields(itemField.itemFields);
          }
        });
      }

      if (field.fields?.length) {
        getIdsFromFields(field.fields);
      }

      if (field.type === "togggleFields" && field.fields?.length) {
        field.fields.forEach((toggleField) => {
          if (toggleField && toggleField.itemFields?.length) {
            getIdsFromFields(toggleField.itemFields);
          }
        });
      }
    });
  }

  // Add defensive checks for config structure
  if (!config || !config.steps || !Array.isArray(config.steps)) {
    return {};
  }

  config.steps.forEach((step) => {
    // Add defensive check for step
    if (!step || !step.screens || !Array.isArray(step.screens)) {
      return;
    }

    step.screens.forEach((screen) => {
      // Add defensive check for screen and formFields
      if (!screen || !screen.formFields) {
        return;
      }

      getIdsFromFields(screen.formFields);
    });
  });

  const result: Record<string, string> = {};
  fieldIds.forEach((id) => {
    result[id] = "";
  });

  return result;
}

export function constructAcraRecordsData(
  acraRecords: acraRecordData[],
  currentRecord: acraRecordData
): acraRecordData[] {
  // Find the index of existing record with the same UEN
  const existingIndex = acraRecords.findIndex(
    (record) => record.uen === currentRecord.uen
  );

  // Create a copy of the original array to avoid mutation
  const updatedRecords = [...acraRecords];

  if (existingIndex !== -1) {
    // Update existing record
    updatedRecords[existingIndex] = { ...currentRecord };
  } else {
    // Add new record to the array
    updatedRecords.push({ ...currentRecord });
  }

  return updatedRecords;
}
