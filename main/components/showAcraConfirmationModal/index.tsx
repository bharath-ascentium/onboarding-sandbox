import { useWorkflow } from "@/main/contexts/WorkflowContext";
import { Button, CustomModal } from "@incorp-inc/storybook-package";
import React from "react";

const ShowAcraConfirmation = () => {
  const {
    showAcraConfirmationDetails,
    setShowAcraConfirmationDetails,
    formData,
    setFormData,
    setErrors,
    errors,
  } = useWorkflow();
  const mostRecent = formData?.acraRecordData?.reduce(
    (latest: any, current: any) => {
      return new Date(current.timestamp) > new Date(latest.timestamp)
        ? current
        : latest;
    }
  );

  const mostRecentUen = mostRecent.uen;
  const handleCancel = () => {
    setShowAcraConfirmationDetails(false);
    setErrors({
      ...errors,
      uen: "You have exceeded the limit for fetching data from ACRA.",
    });
    setFormData({ ...formData, uen: mostRecentUen });
  };

  const handleConfirm = () => {
    setShowAcraConfirmationDetails(false);
    let emptyValues = {};
    if (Array.isArray(formData?.acraFetchedValues)) {
      emptyValues = formData?.acraFetchedValues?.reduce(
        (acc: any, field: any) => ({
          ...acc,
          [field]: "",
        }),
        {}
      );
    }
    setFormData({
      ...formData,
      ...emptyValues,
      acraFetchedValues: [],
      acraFetchedKeys: false,
    });
  };

  return (
    <CustomModal show={showAcraConfirmationDetails} onClose={handleCancel}>
      <div className="bg-white max-md:mx-4 rounded-lg shadow-xl max-w-md mx-auto">
        {/* Content */}
        <div className="px-6 pt-6 pb-4">
          <h3 className="text-lg font-semibold text-gray-900 mb-3">
            You've reached the limit for fetching data from ACRA.
          </h3>
        </div>

        {/* Content */}
        <div className="px-6 pb-4">
          <p className="text-gray-700 leading-relaxed mb-4">
            You can either continue with the existing UEN or clear it to start
            fresh.
          </p>
          <p className="text-sm text-gray-600 leading-relaxed">
            <strong>Please note:</strong> If you choose to clear the UEN, all
            previously fetched data will be permanently deleted, and you'll need
            to enter the details manually.{" "}
            <strong>This action cannot be undone.</strong>
          </p>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 rounded-b-lg">
          <div className="flex justify-end gap-3">
            <Button
              variant="outline"
              onClick={handleConfirm}
              className={`px-4 py-2 transition-all duration-200 `}
            >
              Clear UEN
            </Button>
            <Button onClick={handleCancel} className="px-4 py-2">
              Continue
            </Button>
          </div>
        </div>
      </div>
    </CustomModal>
  );
};

export default ShowAcraConfirmation;
