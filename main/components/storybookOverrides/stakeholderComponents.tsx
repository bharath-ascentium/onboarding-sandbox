import React from "react";
import {
  Button,
  DeleteConfirmation,
  CheckboxInput,
} from "@incorp-inc/storybook-package"
import {
  AlertCircle,
  Trash2,
  LucideIcon,
  X,
  Plus,
  Info,
  Edit2,
  Edit,
  AlertTriangle,
} from "lucide-react";

// Tab Button Component
interface TabButtonProps {
  isActive: boolean;
  onClick: () => void;
  icon: LucideIcon;
  label: string;
  hasError?: boolean;
}

export const TabButton: React.FC<TabButtonProps> = ({
  isActive,
  onClick,
  icon: Icon,
  label,
  hasError = false,
}) => {
  return (
    <button
      onClick={onClick}
      className={`flex-1 w-fit md:px-10 px-4 py-3 text-xs whitespace-nowrap md:text-sm font-medium border-b-2 transition-colors ${
        isActive
          ? "text-gray-900 border-gray-900"
          : "text-gray-500 hover:text-gray-700 border-transparent"
      }`}
    >
      <div className="flex items-center justify-center space-x-1">
        <Icon className="h-4 w-4" />
        <span>{label}</span>
        {hasError && (
          <AlertTriangle className="w-4 h-4 text-orange-500 cursor-help" />
        )}
      </div>
    </button>
  );
};

// Custom Selection Component
interface SelectionControlProps {
  id: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  description?: string;
}

export const SelectionControl: React.FC<SelectionControlProps> = ({
  id,
  checked,
  disabled = false,
  onChange,
  label = "",
  description,
}) => {
  const handleInputChange = (e: any) => {
    onChange(e.target.checked);
  };

  return (
    <CheckboxInput
      key={id}
      value={checked}
      error={false}
      handleChange={handleInputChange}
      metadata={{}}
      disabled={disabled}
      required={false}
      id={id}
      label={label}
      description={description}
    />
  );
};

// Export alias for backward compatibility
export const ToggleSwitch = SelectionControl;

// Shareholder Card Component
interface ShareholderCardProps {
  shareholder: {
    id: string;
    fullName: string;
    email: string;
    isNewShareholder?: boolean;
    relationship: string;
  };
  isSelected: boolean;
  isComplete: boolean;
  displayRole: string;
  canDelete: boolean;
  isShareholderByRole: boolean;
  incompleteFields: string[];
  onToggle: (id: string, checked: boolean) => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
}

export const ShareholderCard: React.FC<ShareholderCardProps> = ({
  shareholder,
  isSelected,
  isComplete,
  displayRole,
  canDelete,
  isShareholderByRole,
  incompleteFields,
  onToggle,
  onEdit,
  onDelete,
}) => {
  return (
    <div className="border border-gray-200 rounded-lg p-3 bg-white hover:border-gray-300 transition-colors">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <ToggleSwitch
            id={`shareholder-${shareholder.id}`}
            checked={isSelected}
            disabled={isShareholderByRole}
            onChange={(checked) => onToggle(shareholder.id, checked)}
          />

          <ShareholderInfo
            shareholder={shareholder}
            displayRole={displayRole}
            isSelected={isSelected}
            isComplete={isComplete}
            incompleteFields={incompleteFields}
          />
        </div>

        <ShareholderActions
          isSelected={isSelected}
          isComplete={isComplete}
          canDelete={canDelete}
          onEdit={() => onEdit(shareholder.id)}
          onDelete={() => onDelete(shareholder.id)}
        />
      </div>
    </div>
  );
};

// Tooltip Component
interface TooltipProps {
  content: string;
  children: React.ReactNode;
}

export const Tooltip: React.FC<TooltipProps> = ({ content, children }) => {
  const [isVisible, setIsVisible] = React.useState(false);

  return (
    <div className="relative inline-block">
      <div
        onMouseEnter={() => setIsVisible(true)}
        onMouseLeave={() => setIsVisible(false)}
      >
        {children}
      </div>
      {isVisible && (
        <div className="absolute bottom-full min-w-[300px] left-1/2 transform -translate-x-1/2 mb-2 px-3 py-2 text-sm text-black bg-white rounded-lg shadow-xl z-10">
          {content}
          <div className="absolute top-full left-1/2 transform -translate-x-1/2 border-4 border-transparent border-t-white"></div>
        </div>
      )}
    </div>
  );
};

// Shareholder Info Component
interface ShareholderInfoProps {
  shareholder: {
    fullName: string;
    email: string;
    isNewShareholder?: boolean;
  };
  displayRole: string;
  isSelected: boolean;
  isComplete: boolean;
  incompleteFields: string[];
}

export const ShareholderInfo: React.FC<ShareholderInfoProps> = ({
  shareholder,
  displayRole,
  isSelected,
  isComplete,
  incompleteFields,
}) => {
  return (
    <div className="flex-1">
      <div className="flex items-center space-x-2">
        <h4 className="font-medium text-gray-900">
          {shareholder.fullName || "New Shareholder"}
        </h4>
        <RoleBadge role={displayRole} />
        {shareholder.isNewShareholder && <NewBadge />}
        {isSelected && !isComplete && (
          <Tooltip content={`Missing: ${incompleteFields.join(", ")}`}>
            <Info className="h-4 w-4 text-orange-500 cursor-help" />
          </Tooltip>
        )}
      </div>
    </div>
  );
};

// Role Badge Component
interface RoleBadgeProps {
  role: string;
}

export const RoleBadge: React.FC<RoleBadgeProps> = ({ role }) => {
  return (
    <span className="px-2 py-1 text-xs font-medium rounded-sm bg-gray-100 text-gray-700">
      {role}
    </span>
  );
};

// New Badge Component
export const NewBadge: React.FC = () => {
  return (
    <span className="px-2 py-1 text-xs font-medium rounded-sm bg-blue-100 text-blue-700">
      New
    </span>
  );
};

// Shareholder Actions Component
interface ShareholderActionsProps {
  isSelected: boolean;
  isComplete: boolean;
  canDelete: boolean;
  onEdit: () => void;
  onDelete: () => void;
}

export const ShareholderActions: React.FC<ShareholderActionsProps> = ({
  isSelected,
  isComplete,
  canDelete,
  onEdit,
  onDelete,
}) => {
  return (
    <div className="flex items-center space-x-2">
      {isSelected && (
        <Button
          variant="outline"
          size="sm"
          onClick={onEdit}
          className="text-gray-700 border-gray-300"
        >
          <Edit />
        </Button>
      )}

      {canDelete && (
        <Button
          variant="outline"
          size="sm"
          onClick={onDelete}
          className="text-gray-600 border-gray-300 hover:bg-gray-50 hover:text-red-600"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      )}
    </div>
  );
};

// Header Section Component
interface HeaderSectionProps {
  title: string;
  description: string;
  onAddNew: () => void;
  ctaText?: string;
}

export const HeaderSection: React.FC<HeaderSectionProps> = ({
  title,
  description,
  onAddNew,
  ctaText = "Add Shareholder",
}) => {
  return (
    <div className="flex items-start justify-between">
      <div className="flex-1">
        <h3 className="text-lg font-semibold text-gray-900 mb-2">{title}</h3>
        <p className="text-sm text-gray-600 max-w-2xl">{description}</p>
      </div>

      {/* <Button onClick={onAddNew} variant="outline" className="">
        <Plus className="h-4 w-4" />
        <span>{ctaText}</span>
      </Button> */}
    </div>
  );
};

// Modal Header Component
interface ModalHeaderProps {
  title: string;
  onClose: () => void;
}

export const ModalHeader: React.FC<ModalHeaderProps> = ({ title, onClose }) => {
  return (
    <div className="px-4 md:px-6 py-4 border-b border-gray-200 flex items-center justify-between">
      <h4 className="text-base md:text-lg font-semibold text-secondary">
        {title}
      </h4>
      <Button
        variant="ghost"
        size="sm"
        onClick={onClose}
        className="h-8 w-8 p-0 text-gray-400 hover:text-gray-600"
      >
        <X className="h-4 w-4" />
      </Button>
    </div>
  );
};

// Modal Footer Component
interface ModalFooterProps {
  onCancel: () => void;
  onSave: (isFormChange?: boolean, newCurrentShareholder?:any) => void;
  isSaveDisabled?: boolean;
  saveText?: string;
  cancelText?: string;
}

export const ModalFooter: React.FC<ModalFooterProps> = ({
  onCancel,
  onSave,
  isSaveDisabled = false,
  saveText = "Save Details",
  cancelText = "Cancel",
}) => {
  return (
    <div className="flex gap-3 items-center justify-end p-4 md:p-6 border-t border-gray-200 bg-gray-50">
      {/* <Button variant="outline" onClick={onCancel} className="">
        {cancelText}
      </Button> */}
      <Button onClick={()=>onSave(false)}
      // disabled={isSaveDisabled}
      className="">
        {saveText}
      </Button>
    </div>
  );
};

// Tab Navigation Component
interface TabNavigationProps {
  activeTab: any;
  tabs: Array<{
    id: string;
    label: string;
    icon: LucideIcon;
    hasError?: boolean;
  }>;
  onTabChange: (tabId: string) => void;
}

export const TabNavigation: React.FC<TabNavigationProps> = ({
  activeTab,
  tabs,
  onTabChange,
}) => {
  return (
    <div className="flex border-b w-full">
      <div className="flex gap-2 overflow-x-auto hideScrollbar">
        {tabs.map((tab) => (
          <TabButton
            key={tab.id}
            isActive={activeTab === tab.id}
            onClick={() => onTabChange(tab.id)}
            icon={tab.icon}
            label={tab.label}
            hasError={tab.hasError}
          />
        ))}
      </div>
    </div>
  );
};
