import React, { useState } from "react";
import { Button, CustomModal } from "@incorp-inc/storybook-package";
import { ChevronLeftCircle, UserPlus, Users, X } from "lucide-react";
import { FormField } from "@incorp-inc/commons-package";
import { Collabrator, useWorkflow } from "@/main/contexts/WorkflowContext";
// import ArrayField from "../RenderFields/ArrayField";

interface CollaboratorComponentProps {
  className?: string;
}

interface ExtendedFormField extends FormField {
  disabled?: boolean;
  ctaText?: string;
  displayOrder?: number;
  hideBorder?: boolean;
  notFoundText?: string;
  hideTitle?: boolean;
  useCardLayout?: boolean;
}

const CollaboratorComponent: React.FC<CollaboratorComponentProps> = ({
  className = "",
}) => {
  const { formData } = useWorkflow();
  const [showCollaborators, setShowCollaborators] = useState(false);

  // Check if there are existing collaborators
  const collaborators = formData?.collaborators || [];
  const hasCollaborators = collaborators.length > 0;

  const handleCollabratorSubmit = (value: Collabrator) => {
    // setShowCollaborators(false);
  };

  // Field configuration for collaborators array
  const collaboratorField: any = {
    id: "collaborators",
    type: "array",
    label: "Collaborators",
    hideTitle: true,
    disableGridView: true,
    ctaText: "Add Collaborator",
    hideBorder: true,
    onSubmit: handleCollabratorSubmit,
    notFoundText:
      "No collaborators added yet. Add collaborators to share access to this workflow.",
    required: false,
    itemFields: [
      {
        id: "fullName",
        type: "text",
        layout: "row",
        displayOrder: 1,
        label: "Full Name",
        placeholder: "Enter full name",
        showDisplayName: true,
        required: true,
        validations: ["required"],
      },
      {
        id: "accessType",
        type: "select",
        layout: "row",
        label: "Access Type",
        placeholder: "Select access type",
        displayOrder: 3,
        showDisplayName: true,
        required: true,
        disabled: true,
        defaultValue: "Editor",
        options: [
          { value: "Editor", label: "Editor" },
          { value: "Viewer", label: "Viewer" },
        ],
        validations: ["required"],
      },
      {
        id: "email",
        type: "email",
        displayOrder: 2,
        layout: "row",
        label: "Email Address",
        placeholder: "Enter email address",
        showDisplayName: true,
        required: true,
        validations: ["required", "email"],
      },
    ],
  };

  const handleInviteClick = () => {
    setShowCollaborators(true);
  };

  const handleBackToInvite = () => {
    setShowCollaborators(false);
  };

  return (
    <>
      <CustomModal
        show={showCollaborators}
        className="md:w-[50vw]  w-full"
        onClose={handleBackToInvite}
      >
        <div
          className={`w-full bg-white flex flex-col gap-4 md:p-6 p-4 max-md:mx-4 rounded-sm`}
        >
          {/* Header with back button */}

          <div className="flex items-center justify-between">
            <h3 className="text-xl text-secondary font-medium">
              Manage Collaborators
            </h3>
            <Button
              variant="ghost"
              onClick={handleBackToInvite}
              className="flex items-center gap-2 text-sm"
            >
              <X className="h-6 w-6" />
            </Button>
          </div>

          {/* Collaborators Array Field */}
          {/* <ArrayField field={collaboratorField} /> */}
        </div>
      </CustomModal>
      <div className={`flex items-center gap-3 ${className}`}>
        <Button
          onClick={handleInviteClick}
          className="flex items-center gap-2 bg-accent"
        >
          {hasCollaborators ? (
            <>
              <Users size={16} />
              Collaborators ({collaborators.length})
            </>
          ) : (
            <>
              <UserPlus size={16} />
              Invite Collaborator
            </>
          )}
        </Button>
      </div>
    </>
  );
};

export default CollaboratorComponent;
