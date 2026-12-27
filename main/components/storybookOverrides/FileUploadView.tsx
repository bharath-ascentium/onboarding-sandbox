import React from "react";
import FileUpload from "./FileUpload";
import { FileImage } from "lucide-react";
import { FileUploadViewProps } from "@incorp-inc/commons-package";
import { InfoWrapper } from "@incorp-inc/storybook-package";

// Extended props to include progress tracking
interface ExtendedFileUploadViewProps extends FileUploadViewProps {
  instanceId?: string;
  fieldData?: any;
  onUploadComplete?: (uploadedFiles: any[]) => void;
  officerId?: string;
  sampleView?: any;
  fileUploadProps: any;
}

const FileUploadView: React.FC<ExtendedFileUploadViewProps> = ({
  icon = <FileImage className="h-5 w-5 text-accent" />,
  title,
  description,
  fileUploadProps: {
    id,
    label,
    description: uploadDescription,
    metadata,
    className,
    handleChange,
    value,
    multiple,
    toolTip,
    sampleView,
    required,
    error,
  },
  documentNote,
  instanceId,
  fieldData,
  onUploadComplete,
  officerId,
}) => {


  const handleViewSampleClick = (additionalInfo: any) => {
    const link = document.createElement("a");
    link.href = `${additionalInfo?.link}`; // Path relative to public folder
    link.download =
      `${additionalInfo?.documentName}.${additionalInfo?.type}` ||
      `${additionalInfo?.title}.${additionalInfo?.type}`; // Filename for download
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden shadow-sm">
      {/* Header section with improved styling */}
      <div className="p-4 border-b border-gray-200">
        <div className="flex items-start gap-3">
          <div className="bg-white p-2 rounded-full shadow-sm flex items-center justify-center">
            {icon}
          </div>
          <div>
            <div className="flex items-center gap-2">
            <h4 className="text-sm font-medium items-center text-accent">
              {title}
              {toolTip && <InfoWrapper toolTip={toolTip} />}
              {required && <span className="text-red-500 text-sm">*</span>}
            </h4>
              {sampleView?.additionalInfo && <span onClick={() => handleViewSampleClick(sampleView?.additionalInfo)} className="text-blue-500 text-sm underline cursor-pointer">{sampleView?.additionalInfo?.text}</span>}
            </div>
            <p className="text-xs text-gray-500 mt-1">{description}</p>
          </div>
        </div>
      </div>

      {/* File upload section with improved padding */}
      <div className="p-4">
        <FileUpload
          id={id}
          label={label}
          description={uploadDescription}
          value={value}
          metadata={metadata}
          className={className || "w-full"}
          handleChange={handleChange}
          multiple={multiple}
          required={required}
          error={error}
          instanceId={instanceId}
          fieldData={fieldData}
          onUploadComplete={onUploadComplete}
          officerId={officerId}
        />
      </div>

      {/* Requirements section with improved styling - only renders if documentNote exists */}
      {documentNote && documentNote.list && documentNote.list.length > 0 && (
        <div className="bg-gray-50 p-4 border-t border-gray-200">
          <div className="flex items-center gap-2 mb-2">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-gray-500"
            >
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="16" x2="12" y2="12" />
              <line x1="12" y1="8" x2="12.01" y2="8" />
            </svg>
            <p className="text-xs font-medium text-gray-700">
              {documentNote.title}
            </p>
          </div>
          <ul
            style={{
              listStyleType: "disc",
              display: "flex",
              flexDirection: "column",
              marginLeft: "2rem",
            }}
          >
            {documentNote.list.map((item: string, index: number) => (
              <li
                key={index}
                style={{
                  fontSize: "0.75rem",
                  color: "#4B5563",
                  marginTop: "0.5rem",
                }}
              >
                {item}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default FileUploadView;