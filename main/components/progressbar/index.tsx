// stepIcons.ts
import { LucideIcon } from "lucide-react";

import { useWorkflow } from "@/main/contexts/WorkflowContext";
import { ProgressBar as CustomProgressBar } from "@incorp-inc/storybook-package";
import React, { useEffect } from "react";

// Extend the WorkflowStep interface to include icon properties
interface ExtendedWorkflowStep {
  name: string;
  id: string;
  icon?: LucideIcon;
  activeIcon?: LucideIcon;
}

interface ProgressBarProps {
  className?: string;
  simpleMode?: boolean; // New prop to control display mode
  component?: any; // Optional prop for auto-save component
}

const ProgressBar: React.FC<ProgressBarProps> = ({
  className,
  simpleMode = true,
  component, // Optional prop for auto-save component
}) => {
  const {
    workflowDefinition,
    currentStep,
    getTotalProgress,
    updatedProgress,
    setUpdatedProgress,
    isLoading,
  } = useWorkflow();

  // Safe check for workflowDefinition and steps existence
  const steps: ExtendedWorkflowStep[] = React.useMemo(() => {
    try {
      // Check if workflowDefinition exists and has steps array
      if (
        workflowDefinition?.steps &&
        Array.isArray(workflowDefinition.steps)
      ) {
        return workflowDefinition.steps.map((step) => {
          if (!step || typeof step !== "object") {
            console.warn("Invalid step object:", step);
            return { name: "Unknown", id: "unknown" };
          }
          return {
            name: step.name || "Unnamed Step",
            id: step.id || "unknown-id",
            // No icons for simple mode
          };
        });
      }

      // Return empty array if workflowDefinition or steps is not available
      return [];
    } catch (error) {
      console.error("Error processing workflow steps:", error);
      return [];
    }
  }, [workflowDefinition]);

  // useEffect(() => {
  //   const totalProgress = getTotalProgress();
  //   setUpdatedProgress(totalProgress);
  // }, [getTotalProgress]);

  // Safe wrapper for getTotalProgress

  const safeGetTotalProgress = React.useCallback(() => {
    try {
      if (getTotalProgress()) {
        return getTotalProgress() == 100 ? 99 : getTotalProgress();
      }
      return 10;
    } catch (error) {
      console.error("Error getting total progress:", error);
      return 10;
    }
  }, [getTotalProgress]);

  return (
    <CustomProgressBar
      steps={steps}
      currentStep={currentStep || ""}
      getTotalProgress={safeGetTotalProgress}
      className={className}
      simpleMode={simpleMode}
      component={component}
    />
  );
};

export default ProgressBar;
