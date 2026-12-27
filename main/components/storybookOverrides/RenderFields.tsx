"use client";

// Local override dispatcher for RenderFields.
//
// The published @incorp-inc/storybook-package build cannot be republished right now
// (GitHub Packages billing block), but the source for ShareholderScreen,
// HierarchicalToggle and FileUpload has changed. This component reproduces those
// switch-case branches from the package's RenderFields to render the local,
// updated copies of those components, and delegates every other field type to the
// published package's RenderFields unchanged.
import React from "react";
import { RenderFields as PackageRenderFields } from "@incorp-inc/storybook-package";
import ShareholderScreen from "./ShareholderScreen";
import HierarchicalToggle from "./HierarchicalToggle";
import FileUploadView from "./FileUploadView";

const RenderFields = ({ field }: { field: any }) => {
  const { contextHandlers = {} } = field;

  const {
    useFormField,
    useWorkflow,
    disableIds = {},
    LoggerFunctions = () => ({ logEvent: () => { } }),
  } = contextHandlers;

  const formData = useWorkflow?.()?.formData || field.formData || {};
  const uniqueId = useWorkflow?.()?.uniqueId || "";
  const { logEvent } = LoggerFunctions();

  const { value, error, handleChange, metadata, required } = useFormField?.(field.id) || {
    value: field.value,
    error: field.error,
    handleChange: field.onChange || (() => { }),
    metadata: {},
    required: field.required,
  };

  const { id, disabled, type, onChange, passField = false } = field;

  const getConditionalLabel = (field: any) => {
    if (field.conditionalLabel && field.conditionalLabel.length > 0) {
      const matchingLabel = field.conditionalLabel.find((condLabel: any) => {
        const dependentValue = formData[condLabel.dependedOn];
        return dependentValue === condLabel.showWhen;
      });
      return matchingLabel ? matchingLabel.label : field.label;
    }
    return field.label;
  };

  const checkConditionalRequired = () => {
    if (field?.conditionalRequired) {
      const formDataValue = field?.formData || formData || {};
      let dependsOn = formDataValue?.[field?.requiredWhen || ""];
      if (dependsOn === "true") dependsOn = true;
      if (dependsOn === "false") dependsOn = false;
      if (dependsOn == field?.showWhen) {
        return true;
      }
      return false;
    }
    return false;
  };

  const handleInputChange = (event: any) => {
    if (onChange) {
      onChange(event, passField ? field : undefined);
    } else if (handleChange) {
      const inputValue =
        type === "hierarchicalToggle" ? { name: id, value: event } : event;
      handleChange(inputValue, field?.triggers);
    }
  };

  switch (field.type) {
    case "connectedParties":
      if (!field.dependedOn) {
        console.error("connectedParties field requires dependedOn property");
        return null;
      }
      return (
        <ShareholderScreen
          field={{
            ...field,
            dependedOn: field.dependedOn,
            validations: field.validations || [],
          }}
        />
      );

    case "hierarchicalToggle":
      return (
        <HierarchicalToggle
          key={field.id}
          id={field.id}
          field={field}
          label={getConditionalLabel(field)}
          description={field.description}
          required={field.required || required || checkConditionalRequired()}
          disabled={disabled || disableIds?.[field?.id]}
          error={error}
          errorMessage={field.errorMessage}
          toolTip={field?.toolTip}
          steps={field.steps || []}
          value={field?.value || value || {}}
          onChange={(newValue: any) => {
            handleInputChange(newValue);
          }}
          className={field.className}
          dependsOn={field.dependsOn}
          autoSelectWhen={field.autoSelectWhen}
          formData={field.formData || formData}
          fieldErrors={field.fieldErrors || {}}
          contextHandlers={contextHandlers}
        />
      );

    // Local copy so uploads use the raw-binary transport that gets past the
    // WAF's multipart parser (rules 200002/200003). Mirrors the package's case.
    case "fileUploadMultiple":
    case "fileUpload":
      return (
        <FileUploadView
          title={field.title}
          description={field.desc}
          instanceId={uniqueId}
          fieldData={field}
          officerId={field?.officerId}
          onUploadComplete={(uploadedFiles: any) => {
            logEvent("Onboarding-Document_Upload_Success", {
              fieldId: field.id,
              uploadedFiles,
            });
          }}
          fileUploadProps={{
            id,
            value: field?.value || value,
            error,
            handleChange: (e: any) => {
              if (onChange) {
                onChange(e, passField ? field : undefined);
              } else if (handleChange) {
                handleChange(
                  { name: field.id, value: e.target.files },
                  field?.triggers
                );
              }
            },
            sampleView: field?.sampleView,
            toolTip: field?.toolTip,
            multiple: type === "fileUploadMultiple",
            description: field?.description,
            metadata,
            required: field.required || required || checkConditionalRequired(),
          }}
        />
      );

    default:
      return <PackageRenderFields field={field} />;
  }
};

export default RenderFields;
