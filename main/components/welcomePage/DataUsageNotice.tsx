import { Button, CustomModal } from "@incorp-inc/storybook-package";
import React from "react";
import DOMPurify from "dompurify";

interface ListItem {
  text: string;
}

interface Section {
  title?: string;
  content?: string;
  items?: ListItem[];
  isNumbered?: boolean;
}

interface ContactInfo {
  description: string;
  companyName: string;
  address: string[];
  attention: string;
  email?: string;
}

interface DataUsageNoticeContent {
  title: string;
  preamble?: string;
  introduction: {
    content: string;
    items: ListItem[];
  };
  disclaimer: string;
  sections: Section[];
  contactInfo: ContactInfo;
  effectiveDate?: string;
}

interface DataUsageNoticeProps {
  show: boolean;
  onClose: () => void;
  content: DataUsageNoticeContent;
  closeButtonText?: string;
}

const DataUsageNotice: React.FC<DataUsageNoticeProps> = ({
  show,
  onClose,
  content,
  closeButtonText = "Close",
}) => {
  const renderList = (items: ListItem[], isNumbered: boolean = false) => {
    const ListComponent = isNumbered ? "ol" : "ul";
    const listClass = isNumbered ? "list-decimal" : "list-disc";

    return (
      <ListComponent className={`${listClass} pl-6 space-y-1`}>
        {items.map((item, index) => (
          <li key={index} dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(item.text) }} />
        ))}
      </ListComponent>
    );
  };

  return (
    <CustomModal show={show} onClose={onClose} backgroundBlur={true}>
      <div className="bg-white rounded-lg max-w-2xl mx-auto max-h-[85vh] overflow-y-auto">
        <div className="p-6">
          <h2 className="text-lg font-semibold mb-4 text-chart-3">
            {content.title}
          </h2>

          <div className="text-sm text-chart-4 space-y-4">
            {/* Preamble */}
            {content.preamble && (
              <p dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(content.preamble) }} />
            )}

            {/* Introduction */}
            <p
              dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(content.introduction.content) }}
            />

            {content.introduction.items && (
              <div>{renderList(content.introduction.items)}</div>
            )}

            {/* Disclaimer */}
            {content.disclaimer && (
              <p dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(content.disclaimer) }} />
            )}

            {/* Dynamic Sections */}
            {content.sections.map((section, index) => (
              <div key={index}>
                {section.title && (
                  <p
                    className="font-medium mb-2"
                    dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(section.title) }}
                  />
                )}

                {section.content && (
                  <p
                    className="mb-2"
                    dangerouslySetInnerHTML={{
                      __html: DOMPurify.sanitize(section.content, { ADD_ATTR: ["target"] }),
                    }}
                  />
                )}

                {section.items && (
                  <div>{renderList(section.items, section.isNumbered)}</div>
                )}
              </div>
            ))}

            {/* Contact Information */}
            {content.contactInfo && (
              <div className="flex flex-col justify-center items-center">
                <p className="mb-2">{content.contactInfo.description}</p>
                <div className="bg-gray-50 p-3 w-fit  rounded border">
                  <p className="font-medium">
                    {content.contactInfo.companyName}
                  </p>
                  {content.contactInfo.address.map((line, index) => (
                    <p key={index}>{line}</p>
                  ))}
                  <p>{content.contactInfo.attention}</p>
                  {content.contactInfo.email && (
                    <p>
                      Email:{" "}
                      <a
                        href={`mailto:${content.contactInfo.email}`}
                        className="text-blue-600 hover:text-blue-800 underline"
                      >
                        {content.contactInfo.email}
                      </a>
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Effective Date */}
            {content.effectiveDate && (
              <p className="text-xs">{content.effectiveDate}</p>
            )}
          </div>
        </div>

        {/* Sticky Button */}
        <div className="sticky bottom-0 left-0 w-full bg-white border-t border-input p-4">
          <div className="flex justify-center">
            <Button onClick={onClose} className="px-8 py-2">
              {closeButtonText}
            </Button>
          </div>
        </div>
      </div>
    </CustomModal>
  );
};

export default DataUsageNotice;
