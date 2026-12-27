/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useCallback } from "react";
import { useForm } from "../contexts/FormContext";
import { useWorkflow } from "../contexts/WorkflowContext";
import {
  FormField,
  InputValue,
  UseFormFieldReturn,
  Triggers,
} from "@incorp-inc/commons-package";

/**
 * Custom hook for handling form field interactions
 * @param {string} fieldId - ID of the field
 * @returns {UseFormFieldReturn} Form field handling utilities
 */
export const useFormField = (fieldId: string): UseFormFieldReturn => {
  const { updateFormValue } = useForm();
  const { currentStep, formData, currentScreen, workflowDefinition, errors } =
    useWorkflow();
  /**
   * Get field metadata from the workflow definition
   * @returns {FormField | null} Field metadata or null
   */
  const getFieldMetadata = useCallback((): FormField | null => {
    if (!workflowDefinition || !currentStep || !currentScreen) return null;

    const step = workflowDefinition.steps.find((s) => s.id === currentStep);
    if (!step) return null;

    const screen = step.screens.find((s) => s.id === currentScreen);
    if (!screen) return null;

    return screen.formFields.find((field) => field.id === fieldId) || null;
  }, [workflowDefinition, currentStep, currentScreen, fieldId]);

  const fieldMetadata = getFieldMetadata();

  /**
   * Handle field change
   * @param {React.ChangeEvent | InputValue} e - Change event or input value object
   */
  const handleChange = useCallback(
    async (
      e:
        | React.ChangeEvent<
          HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
        >
        | InputValue,
      triggers?: Triggers, defaultValueUpdate?: boolean
    ) => {
      // Handle direct object updates (used by complex components like AddressInput)
      if (!("target" in e)) {
        updateFormValue(e.name, e.value, {}, false, triggers, defaultValueUpdate);
        return;
      }
      // Handle standard event objects
      const target = e.target;
      const { type, checked, value } = target as HTMLInputElement;
      // TODO: Check files is null issue.
      // Handle different input types
      if (type === "checkbox") {
        updateFormValue(fieldId, checked, {}, false, triggers);
      } else if (type === "file") {
        const fileInput = target as HTMLInputElement;
        const files = fileInput?.files as FileList;
        // const blobfiles = [];
        if (files != null) {
          for (const file of files) {
            const formData = new FormData();
            formData.append("file", file);
          }
        }

        updateFormValue(fieldId, files, {}, false, triggers);
        // if (fieldMetadata?.type === 'fileUpload') {
        //   // updateFormValue(fieldId, files?.[0] || null);
        // } else if (fieldMetadata?.type === 'fileUploadMultiple') {
        //   // const fileArray = files ? Array.from(files) : [];
        // }
      } else {
        updateFormValue(fieldId, value, {}, false, triggers);
      }
    },
    [fieldId, updateFormValue]
  );

  return {
    value: formData[fieldId] ?? undefined,
    error: errors[fieldId],
    handleChange,
    metadata: fieldMetadata,
    required: fieldMetadata?.required || false,
  };
};
