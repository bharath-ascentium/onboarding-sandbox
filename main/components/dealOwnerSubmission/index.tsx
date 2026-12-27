import { useWorkflow } from "@/main/contexts/WorkflowContext";
import { LoggerFunctions } from "@/main/hooks/useWorkflowHooks";
import { redisEmailFlowHandler } from "@/main/utils/serverFunctionUtils";
import { Button, CustomModal } from "@incorp-inc/storybook-package";
import React, { useState } from "react";

const AdminPermissionModal = () => {
  const {
    dealOwnerSubmisssionPopup,
    apiVersion,
    userName,
    instanceId,
    lastStage,
    currentJurisdiction,
    eventTrackingType,
    setDealOwnerSubmisssionPopup,
  } = useWorkflow();

  const { logEvent, mixpanelEventTrack } = LoggerFunctions();

  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const handleClose = () => {
    setDealOwnerSubmisssionPopup(false);
    // Reset success state when modal is closed
    setIsSuccess(false);
  };

  const handleNotifyAdmin = async () => {
    setIsLoading(true);
    try {
      await fetch(`/api/${apiVersion}/send-email`, {
        method: "POST",
        body: JSON.stringify({
          templateId: "onboarding_sign_off",
          templateData: {
            recipientName: userName || "",
            url: window.location.href,
          },
          instanceId: instanceId,
          lastStage: lastStage,
          jurisdiction: currentJurisdiction,
          apiVersion,
          removeCC: true,
        }),
      });

      try {
        await redisEmailFlowHandler(`${instanceId}`, "delete");
        await localStorage.removeItem(`auth_key_${instanceId}`);
      } catch {
        console.error("Error in deleting");
      }
      const eventName = `${eventTrackingType}-Notify_Admin`
      await logEvent(eventName, {});
      await mixpanelEventTrack(eventName, {});
      // Show success state
      setIsSuccess(true);

      // Optionally auto-close after a delay
    } catch {
      console.error("Error in sending email");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <CustomModal show={dealOwnerSubmisssionPopup} onClose={handleClose}>
      <div className="bg-white max-md:mx-4 rounded-lg shadow-xl max-w-md mx-auto">
        {!isSuccess ? (
          <>
            {/* Header */}
            <div className="px-6 pt-6 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-amber-100 rounded-full flex items-center justify-center flex-shrink-0">
                  <svg
                    className="w-6 h-6 text-amber-600"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z"
                    />
                  </svg>
                </div>
                <h3 className="text-lg font-semibold text-gray-900">
                  Client Admin Permission Required
                </h3>
              </div>
            </div>

            {/* Content */}
            <div className="px-6 pb-6">
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-4">
                <p className="text-amber-800 font-normal mb-2">
                  As the deal owner, you are not permitted to submit this form
                  directly.
                </p>
              </div>

              <p className="text-gray-700 leading-relaxed mb-4">
                Please notify the Client Admin to proceed. A valid signature of
                the Client Admin is mandatory to complete and submit the form.
              </p>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 rounded-b-lg">
              <div className="flex justify-end gap-3">
                <Button
                  variant="outline"
                  onClick={() => setDealOwnerSubmisssionPopup(false)}
                  className="px-4 py-2"
                >
                  Cancel
                </Button>
                <Button
                  loading={isLoading}
                  onClick={handleNotifyAdmin}
                  className="px-4 py-2"
                >
                  Notify Client Admin
                </Button>
              </div>
            </div>
          </>
        ) : (
          <>
            {/* Success State */}
            <div className="px-6 pt-6 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center flex-shrink-0">
                  <svg
                    className="w-6 h-6 text-green-600"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                </div>
                <h3 className="text-lg font-semibold text-gray-900">
                  Successfully Notified!
                </h3>
              </div>
            </div>

            {/* Success Content */}
            <div className="px-6 pb-6">
              <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
                <p className="text-green-800 font-medium">
                  The Client Admin has been successfully notified.
                </p>
              </div>

              <p className="text-gray-700 leading-relaxed mb-4">
                Your notification has been sent to the Client Admin. He/She will
                review and complete the form submission process with the
                required signature.
              </p>
            </div>
          </>
        )}
      </div>
    </CustomModal>
  );
};

export default AdminPermissionModal;
