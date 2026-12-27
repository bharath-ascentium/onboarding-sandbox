import { useWorkflow } from "@/main/contexts/WorkflowContext";
import {
  Button,
  CustomModal
} from "@incorp-inc/storybook-package";

const UBOConfirmationModal = () => {
  const {
    showUboConfirmationModal,
    setShowUboConfirmationModal,
    setShowPopupConfirmationModal,
    hasDealOwnerLoggedIn,
    setDealOwnerSubmisssionPopup,
  } = useWorkflow();

  const handleCancel = () => {
    setShowUboConfirmationModal(false);
  };

  const handleConfirm = () => {
    if (hasDealOwnerLoggedIn) {
      setDealOwnerSubmisssionPopup(true);
      return;
    }
    setShowUboConfirmationModal(false);
    setShowPopupConfirmationModal(true);
  };

  return (
    <CustomModal show={showUboConfirmationModal} onClose={handleCancel}>
      <div className="bg-white max-md:mx-4 rounded-lg shadow-xl max-w-md mx-auto">
        {/* Content */}
        <div className="px-6 py-6">
          <p className="text-gray-700 leading-relaxed">
            You haven’t selected any Beneficial Owner (BO). Are you sure you
            want to proceed without this information?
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
              Proceed Anyway
            </Button>
            <Button onClick={handleCancel} className="px-4 py-2">
              Add BO
            </Button>
          </div>
        </div>
      </div>
    </CustomModal>
  );
};

export default UBOConfirmationModal;
