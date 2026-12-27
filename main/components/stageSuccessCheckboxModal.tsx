import React, { useEffect, useState } from "react";
import {
  Button,
  CalendarInput,
  CheckboxInput,
  CustomModal,
  TextareaInput,
  TextInput,
} from "@incorp-inc/storybook-package";
import { X } from "lucide-react";
import { useWorkflow } from "../contexts/WorkflowContext";
import { useForm } from "../contexts/FormContext";
import { WorkflowDefinition } from "@incorp-inc/commons-package";
import { generateDocument } from "../services/document/documentGenerator";
import {
  constructAndUpdateOfficerDetailsArray,
  generateAndUploadDocument,
} from "../utils/serverFunctionUtils";
import { generateZipDocuments } from "../services/document/uploadAllDocuments";
import { LoggerFunctions } from "../hooks/useWorkflowHooks";
import { dealOwnerVerificationStatus, formatDateTime, verificationStatus } from "../utils/constants";

interface PopupConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (name: string) => void;
  isLoading?: boolean;
}

interface ConfirmationData {
  isChecked: boolean;
  name: string;
  date: Date;
}

const PopupConfirmationModal: React.FC<PopupConfirmationModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  // isLoading = false,
}) => {
  const {
    formData,
    currentStage,
    eventTrackingType,
    onboardingType,
    firstStage,
    lastStage,
    currentStep,
    workflowDefinition,
    currentJurisdiction,
    formFieldIds,
    instanceId,
    currentScreenDetails,
    uniqueId,
    getNextStep,
    setInstanceStatus,
    instanceStatus,
    apiVersion,
    hasDealOwnerLoggedIn,
    showAllScreens
  } = useWorkflow();
  const { mixpanelEventTrack } = LoggerFunctions();
  function getStageSignatureKey(stepId: string): string {
    if (!workflowDefinition) return "";

    // const step = workflowDefinition.steps.find((s) => s.id === stepId);
    let step;

    if (onboardingType) {
      const matchingStep = workflowDefinition.steps.find(
        (step) =>
          step.initialStatus === onboardingType ||
          `${step.initialStatus}_welcome_email` === onboardingType
      );
      step = matchingStep;
    }
    if (!step) return "";

    // If step has signatureKey, return it
    if (step.signatureKey) return step.signatureKey;

    // Find the emailTemplateId from previous steps
    const stepIndex = workflowDefinition.steps.findIndex(
      (s) => s.id === stepId
    );

    for (let i = stepIndex - 1; i >= 0; i--) {
      const prevStep = workflowDefinition.steps[i];
      if (prevStep.signatureKey) {
        return prevStep.signatureKey;
      }
    }

    // Fallback to first step's signatureKey or default
    return workflowDefinition.steps[0]?.signatureKey || "sinatureBy";
  }

  function getCompletionStatus(stepId: string): string {
    if (!workflowDefinition) return "";

    let step;

    if (onboardingType) {
      const matchingStep = workflowDefinition.steps.find(
        (step) =>
          step.initialStatus === onboardingType ||
          `${step.initialStatus}_welcome_email` === onboardingType
      );
      step = matchingStep;
    }

    if (verificationStatus.includes(instanceStatus) && hasDealOwnerLoggedIn) {
      // const submittedStatus = instanceStatus.replace('verification', 'submitted')
      // return submittedStatus;
      if (step) {
        return step.finalStatus || "completed";
      }
      const submittedStatus = (workflowDefinition.steps as any).find((step: any) => step.stage === currentStage).finalStatus;
      return submittedStatus;
    }

    // const step = workflowDefinition.steps.find((s) => s.id === stepId);
    if (!step) return "";

    // If step has completionStatus, return it
    if (step.completionStatus) return step.completionStatus;

    // Find the completionStatus from previous steps
    const stepIndex = workflowDefinition.steps.findIndex(
      (s) => s.id === stepId
    );

    for (let i = stepIndex - 1; i >= 0; i--) {
      const prevStep = workflowDefinition.steps[i];
      if (prevStep.completionStatus) {
        return prevStep.completionStatus;
      }
    }

    // Fallback to first step's completionStatus or default
    return workflowDefinition.steps[0]?.completionStatus || "completed";
  }
  const { saveFormData } = useForm();

  function getStageConfirmationText(stepId: string): string {
    if (!workflowDefinition) return "";

    const step = workflowDefinition.steps.find((s) => s.id === stepId);
    if (!step) return "";

    // If step has stageConfirmationText, return it
    // if (step.stageConfirmationText) return step.stageConfirmationText;
    if (step.stageConfirmationText) {
      if (hasDealOwnerLoggedIn) {
        return step.stageConfirmationDealownerText || step.stageConfirmationText;
      }
      return step.stageConfirmationText;
    }

    // Find the current step index
    const stepIndex = workflowDefinition.steps.findIndex(
      (s) => s.id === stepId
    );

    // Look backwards through previous steps to find stageConfirmationText
    for (let i = stepIndex - 1; i >= 0; i--) {
      const prevStep = workflowDefinition.steps[i];
      if (prevStep.stageConfirmationText) {
        if (hasDealOwnerLoggedIn) {
          return prevStep.stageConfirmationDealownerText || prevStep.stageConfirmationText;
        }
        return prevStep.stageConfirmationText;
      }
    }

    // Fallback to first step's stageConfirmationText or default
    return workflowDefinition.steps[0]?.stageConfirmationText || "signatureBy";
  }

  const [isLoading, setIsLoading] = useState(false);

  const [isChecked, setIsChecked] = useState(
    formData[`${currentStage}-confirmation`] || false
  );
  const [name, setName] = useState(
    formData[`${currentStage}-confirmedName`] || ""
  );

  const [isValid, setIsValid] = useState(false);
  const [comments, setComments] = useState("");

  // Reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      const existingChecked = formData[`${currentStage}-confirmation`] || false;
      const existingName = formData[`${currentStage}-confirmedName`] || "";

      setIsChecked(existingChecked);
      setName(existingName);
      validateFields(existingChecked, existingName);
    }
  }, [isOpen, formData, currentStage]);

  const validateFields = (checkedValue: boolean, nameValue: string) => {
    let valid = true;

    // Validate checkbox
    if (!checkedValue) {
      valid = false;
    }

    // Validate name
    if (!nameValue.trim()) {
      valid = false;
    } else if (nameValue.trim().length < 2) {
      valid = false;
    }

    setIsValid(valid);
    return valid;
  };

  const handleCheckboxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const checkedValue = e?.target?.checked;
    setIsChecked(checkedValue);
    validateFields(checkedValue, name);
  };

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nameValue = e.target.value;
    setName(nameValue);
    validateFields(isChecked, nameValue);
  };
  const handleSubmit = async () => {
    if (validateFields(isChecked, name)) {
      setIsLoading(true);
      const nextStep = getNextStep(currentStep) || "";
      const updatedValues = {
        signatureKeys: [
          ...(Array.isArray(formData?.signatureKeys) &&
            formData.signatureKeys?.length > 0
            ? formData.signatureKeys
            : []),
          {
            name: name,
            dateTime: new Date().toISOString(),
            localDateTime: formatDateTime(new Date()),
            type: getStageSignatureKey(currentStep),
            singlePage: showAllScreens,
            userRole: hasDealOwnerLoggedIn ? "dealOwner" : "clientAdmin",
          },
        ],
        status: getCompletionStatus(currentStep),
        ...(comments && { dealOwnerComments: comments }),
        ...(nextStep && {
          lastAccessedStep: nextStep?.id,
          lastAccessedScreen: nextStep.screens?.[0]?.id,
        }),
      };

      let updatedData: any = {
        ...formData,
        ...updatedValues,
      };
      if (verificationStatus?.includes(instanceStatus)) {
        const CDDDocument =
        (await generateAndUploadDocument(
            { ...formFieldIds, ...updatedData },
            uniqueId
          )) || {};
        updatedData = {
          ...updatedData,
          CDDDocument: CDDDocument,
        };
        const allDocuments = await generateZipDocuments(updatedData, uniqueId);
        updatedData = {
          ...updatedData,
          allDocuments: allDocuments,
        };

        await constructAndUpdateOfficerDetailsArray(
          {
            ...updatedData,
            jurisdiction: currentJurisdiction,
          },
          apiVersion
        );
            
      }
      setInstanceStatus(getCompletionStatus(currentStep));
      const eventName = `${eventTrackingType}-Stage_Submit`
      mixpanelEventTrack(
        eventName,
        {
          stage: currentStage,
          signatureBy: name,
        }
      );
      
      try {
        await saveFormData(updatedData);
      } catch {
        console.error("Failed to save form data");
      }

      onSubmit(name);
      setIsLoading(false);
    }
  };

  const handleClose = () => {
    onClose();
  };

  return (
    <CustomModal show={isOpen} onClose={handleClose} className="max-w-2xl">
      <div className="p-6 bg-white rounded-sm mx-4">
        {/* Header */}
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-semibold text-gray-900">
            {hasDealOwnerLoggedIn ? "Verify" : "Confirm"} Submission
          </h2>
          <button
            onClick={handleClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
            disabled={isLoading}
          >
            <X size={24} />
          </button>
        </div>

        {/* Content */}
        <div className="space-y-8">
          {/* Confirmation Checkbox */}
          <CheckboxInput
            key="popup-confirmation-checkbox"
            value={isChecked}
            // error={checkboxError}
            handleChange={handleCheckboxChange}
            metadata={{}}
            disabled={isLoading}
            required={true}
            id={`popup-${currentStage}-confirmation`}
            label={getStageConfirmationText(currentStep)}
            description=""
          />

          {/* Signature and Date Fields */}
          <div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <TextInput
                id={`popup-${currentStage}-confirmedName`}
                placeholder="Enter your full name"
                label="Digital Signature"
                required={true}
                value={name}
                onChange={handleNameChange}
                restrictNumbers={true}
                restrictSpecialCharacters={true}
                //   error={nameError}
                disabled={isLoading}
              />
              <div className="">
                <CalendarInput
                  selected={new Date()}
                  label="Date & Time"
                  id="popup-confirmationDate"
                  disabled={true}
                  showTimeSelect={true}
                  dateFormat="MMMM d, yyyy @ h:mm aa"
                />
              </div>
            </div>
            {verificationStatus.includes(instanceStatus) && hasDealOwnerLoggedIn && (
              <div className="pt-8">
                <TextareaInput
                  id={"comments-textarea"}
                  label="Special Instructions"
                  placeholder="Add any comments here..."
                  value={comments}
                  onChange={(e) => setComments(e.target.value)}
                />
              </div>
            )}

          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-3 mt-8 pt-6 border-t">
          <Button variant="outline" onClick={handleClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!isValid || isLoading}
            loading={isLoading}
          >
            Confirm
          </Button>
        </div>
      </div>
    </CustomModal>
  );
};

export default PopupConfirmationModal;
