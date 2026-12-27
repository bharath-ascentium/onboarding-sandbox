import { useWorkflow } from "@/main/contexts/WorkflowContext";
import {
  Button,
  CheckboxInput,
  CustomModal,
} from "@incorp-inc/storybook-package";
import { Clock, LucideIcon, Shield, ShieldCheck } from "lucide-react";
import Link from "next/link";
import React, { useState } from "react";
import DataUsageNotice from "./DataUsageNotice";

// Types
interface OnboardingItem {
  icon?: LucideIcon;
  text: string;
}

interface PartData {
  id: string;
  label: string;
  title: string;
  description: string;
  estimatedTime: string;
  color: string;
  items: OnboardingItem[];
  needsTitle?: string;
}

interface SecurityConfig {
  title: string;
  description: string;
  linkText: string;
}

interface OnboardingConfig {
  title: string;
  description: string;
  sectionTitle: string;
  sectionDescription: string;
  security: SecurityConfig;
}

interface Colors {
  primary: string;
  text: string;
  border: string;
  partA: string;
  partB: string;
}

interface HeaderProps {
  title: string;
  description: string;
}

interface SectionHeaderProps {
  title: string;
  description: string;
}

interface ItemListProps {
  items: OnboardingItem[];
  color: string;
}

interface TimeEstimateProps {
  time: string;
  color: string;
}

interface OnboardingCardProps {
  data: PartData;
}

// Constants
const welcomeData: OnboardingConfig = {
  title: "Welcome to our Onboarding Form",
  description:
    "Thank you for choosing to work with us! We've designed a simple and secure onboarding process to help us understand your business and verify key details.",
  sectionTitle: "What to Expect",
  sectionDescription: "Our Onboarding Form is divided into two parts:",
  security: {
    title: "Your Data Is Safe",
    description:
      "We take data privacy seriously. All information you provide is encrypted and handled in accordance with our privacy policy.",
    linkText: "Click here to read our privacy policy",
  },
};

const dataUsageNoticeContent = {
  title: "Personal Data Collection Statement (Singapore)",
  preamble:
    'In this statement, "<strong>Ascentium</strong>", "<strong>we</strong>", "<strong>us</strong>" and "<strong>our</strong>" refer to the Ascentium entity or entities in Singapore that request your personal data or provide services to you or the relevant entity, as identified in the customer due diligence form, engagement documents or other communications with you. Ascentium Business Services Pte. Ltd. is the contact point for all data protection enquiries and requests on behalf of those entities.',
  introduction: {
    content: "This statement is intended to inform you of:",
    items: [
      { text: "the reasons for collecting your personal data;" },
      { text: "how it will be used;" },
      { text: "to whom it may be disclosed; and" },
      {
        text: "how you can access, review, and correct your personal data, and withdraw your consent.",
      },
    ],
  },
  disclaimer:
    "We recognise our responsibilities in relation to the collection, holding, processing, and use of personal data. The provision of personal data is voluntary. However, if you do not provide the personal data we request for customer due diligence or other necessary purposes, we may be unable to commence or continue providing services to you or the relevant entity.",
  sections: [
    {
      title:
        'We collect and process your personal data for the following purposes (the "<strong>Purposes</strong>"):',
      items: [
        {
          text: "To conduct client onboarding, customer due diligence and ongoing monitoring;",
        },
        {
          text: "To verify your identity, including through biometric or facial recognition technology (such as a liveness check) and device or location data, where such verification methods are used by us or our appointed service providers;",
        },
        { text: "To provide services to you and/or the relevant entity;" },
        {
          text: "To communicate with you regarding the provision of such services;",
        },
        {
          text: "To comply with legal, regulatory, or governmental requirements, including anti-money laundering, counter-terrorism financing and sanctions requirements, or assist with law enforcement or official investigations; and",
        },
        {
          text: 'For any other purpose that we notify to you at or before the time of collection, or that is otherwise permitted under the Personal Data Protection Act 2012 (the "<strong>PDPA</strong>").',
        },
      ],
      isNumbered: true,
    },
    {
      content:
        "Where you provide us with personal data relating to another individual (for example, a director, shareholder, beneficial owner, authorised signatory or employee of the relevant entity), you confirm that you have informed that individual of the matters set out in this statement and obtained their consent to the collection, use and disclosure of their personal data for the Purposes, or that you are otherwise permitted by law to provide it to us.",
    },
    {
      content:
        "We treat your personal data as confidential. However, it may be disclosed, transferred, or made accessible to the following parties, to the extent necessary to fulfil the Purposes:",
      items: [
        {
          text: "Any member of the Ascentium group involved in providing or supporting the relevant services, customer due diligence, compliance or administration;",
        },
        {
          text: "Agents, contractors, or third-party service providers (whether within or outside the Ascentium group) engaged to support service delivery or our business operations, including screening and information technology providers, and our professional advisers and auditors;",
        },
        {
          text: "Governmental, regulatory or law enforcement authorities, courts and tribunals, and any other party to whom we are required or permitted to disclose personal data under applicable law; and",
        },
        {
          text: "Any other party to whom you or the relevant entity have authorised us to disclose it.",
        },
      ],
      isNumbered: true,
    },
    {
      content:
        "In connection with any actual or proposed acquisition, sale, merger or reorganisation of all or part of our business, your personal data may be transferred or disclosed as part of that transaction. If practicable and legally permissible, we will ensure the data continues to be handled in accordance with this statement and, in the case of a sale, will require the purchaser to do the same.",
    },
    {
      content:
        "Your personal data may be transferred to, stored in or accessed from locations outside Singapore, including by Ascentium entities and service providers in other jurisdictions in which we operate, strictly for the Purposes. Where we do so, we will ensure that the recipient is bound by legally enforceable obligations (such as contractual clauses or binding intra-group arrangements) to protect your personal data to a standard comparable to that under the PDPA.",
    },
    {
      content:
        "Personal data will be retained only for as long as necessary to fulfil the Purposes or as required or permitted by applicable law.",
    },
    {
      content:
        'For further information on how Ascentium handles personal data, please refer to our Group Privacy Statement at <a href="https://www.ascentium.com/privacy-policy" target="_blank" rel="noopener noreferrer" class="text-blue-600 hover:text-blue-800 underline">Privacy Policy | Ascentium</a> (www.ascentium.com/privacy-policy).',
    },
  ],
  contactInfo: {
    description:
      "You may request access to, and correction of, your personal data, and may withdraw your consent to its collection, use or disclosure at any time on reasonable notice. If you withdraw your consent, we will inform you of the likely consequences, which may include our being unable to continue providing services to you or the relevant entity. We may continue to collect, use or disclose your personal data where required or permitted by law. Requests, and any questions about this statement, should be made in writing to our Data Protection Officer:",
    companyName: "Ascentium Business Services Pte. Ltd.",
    address: ["36 Robinson Road, #20-01 City House,", "Singapore 068877"],
    attention: "Attention: Data Protection Officer",
    email: "sg-dpo@ascentium.com",
  },
  effectiveDate: "Effective date: 1 October 2026",
};

const onboardingData = [
  {
    id: "partA",
    label: "A",
    title: "Part A: Basic Information",
    description:
      "This section collects essential details about your company and key individuals. It includes:",
    estimatedTime: "5–10 minutes",
    color: "var(--primary)", // Uses #BB2121 from CSS
    needsTitle: "You'll need:",
    items: [
      { text: "Company name and registration number" },
      { text: "Contact details" },
      { text: "Names and roles of key individuals" },
    ],
  },
  {
    id: "partB",
    label: "B",
    title: "Part B: Supporting Documents & Detailed Info",
    description:
      "This section requires more comprehensive information and document uploads. You can complete this part later, once you have everything ready.",
    estimatedTime: "10–20 minutes",
    color: "var(--accent)", // Uses #336699 from CSS
    needsTitle: "You'll need:",
    items: [
      {
        text: "Passport copy or government-issued ID (for key individuals)",
      },
      {
        text: "Proof of residential address (e.g., utility bill, bank statement)",
      },
      { text: "Business registration documents" },
      { text: "Any relevant compliance or tax certificates" },
    ],
  },
];

// Reusable Components
const Header: React.FC<HeaderProps> = ({ title, description }) => (
  <div className="text-center mb-6">
    <h1 className="text-xl text-chart-3 font-bold mb-3">{title}</h1>
    <p className="text-sm max-w-2xl mx-auto text-chart-4">{description}</p>
  </div>
);

const SectionHeader: React.FC<SectionHeaderProps> = ({
  title,
  description,
}) => (
  <div className="mb-6">
    <h2 className="text-lg text-chart-3 font-semibold mb-3 text-center">
      {title}
    </h2>
    <p className="text-center mb-4 text-sm text-chart-4">{description}</p>
  </div>
);

const ItemList: React.FC<ItemListProps> = ({ items, color }) => (
  <div className="space-y-2 mb-4">
    {items.map((item, index) => {
      const IconComponent = item.icon;
      return (
        <ul key={index} className="flex items-start list-disc pl-6 space-x-2">
          {IconComponent && (
            <IconComponent
              className="w-4 h-4 mt-0.5 flex-shrink-0"
              style={{ color }}
            />
          )}
          <li className="text-sm text-chart-3">{item.text}</li>
        </ul>
      );
    })}
  </div>
);

const TimeEstimate: React.FC<TimeEstimateProps> = ({ time, color }) => (
  <div
    className="flex items-center rounded-lg px-3 py-2"
    style={{ backgroundColor: `${color}1A` }}
  >
    <Clock className="w-4 h-4 mr-2" style={{ color }} />
    <span className="font-medium text-sm" style={{ color }}>
      Estimated time: {time}
    </span>
  </div>
);

const OnboardingCard: React.FC<OnboardingCardProps> = ({ data }) => (
  <div
    className={`bg-white rounded-sm border-input border p-5 transition-all duration-300 `}
  >
    <div className="flex items-center mb-4">
      {data.label && (
        <div
          className="w-8 h-8 rounded-sm flex items-center justify-center mr-3"
          style={{ backgroundColor: data.color }}
        >
          <span className="text-white font-bold text-sm">{data.label}</span>
        </div>
      )}

      <h3 className="text-base text-chart-3 font-medium">{data.title}</h3>
    </div>

    <p className="mb-4 text-sm text-chart-4">{data.description}</p>

    {data.needsTitle && (
      <p className="font-semibold text-chart-3 mb-3 text-sm">
        {data.needsTitle}
      </p>
    )}

    <ItemList items={data.items} color={data.color} />
    <TimeEstimate time={data.estimatedTime} color={data.color} />
  </div>
);

// Main Component
const ClientOnboardingPortal: React.FC = () => {
  const {
    showWelcomePopup,
    setShowWelcomePopup,
    setEmailVerified,
    setCheckTerms,
    onboardingType,
  } = useWorkflow();
  const [isChecked, setIsChecked] = useState<boolean>(false);
  const [privacyNotice, setShowPrivacyNotice] = useState<boolean>(false);

  const handleCheckboxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const checkedValue = e?.target?.checked;
    setIsChecked(checkedValue);
  };

  // Filter onboarding data based on onboardingType
  const getOnboardingData = () => {
    if (onboardingType === "onboarding_notstarted_welcome_email") {
      // Only show Part B but modify it to appear as a single part
      const partBData = onboardingData.find((item) => item.id === "partB");
      if (partBData) {
        return [
          {
            ...partBData,
            label: "", // No label for single part
            title: "Supporting Documents & Detailed Info", // Change title to be more generic
            description:
              "This section requires comprehensive information and document uploads to complete your onboarding process.",
          },
        ];
      }
      return [];
    }
    return onboardingData;
  };

  // Get section header content based on onboardingType
  const getSectionHeaderContent = () => {
    if (onboardingType === "onboarding_notstarted_welcome_email") {
      return {
        title: "What to Expect",
        description:
          "Please complete the following section to proceed with your onboarding:",
      };
    }
    return {
      title: welcomeData.sectionTitle,
      description: welcomeData.sectionDescription,
    };
  };

  const filteredOnboardingData = getOnboardingData();
  const sectionHeaderContent = getSectionHeaderContent();

  return (
    <>
      <CustomModal
        show={showWelcomePopup}
        onClose={() => setShowWelcomePopup(false)}
        backgroundBlur={true}
      >
        <div className="relative bg-white max-h-[85vh] max-md:mx-4 overflow-y-auto rounded-sm">
          <div className="container mx-auto px-6 py-6 max-w-4xl">
            <Header
              title={welcomeData.title}
              description={welcomeData.description}
            />

            <SectionHeader
              title={sectionHeaderContent.title}
              description={sectionHeaderContent.description}
            />

            <div className="flex flex-col gap-5 mb-6">
              {filteredOnboardingData?.map((item, index) => (
                <div key={index} className="w-full">
                  <OnboardingCard data={item} />
                  {/* Show middle section only when displaying both parts and it's Part A */}
                  {filteredOnboardingData.length === 2 &&
                    item.id === "partA" && (
                      <div className="flex items-center justify-center my-6 px-4">
                        <div className="flex-1 h-px bg-gray-300"></div>
                        <div className="mx-4 text-center">
                          <div className="bg-blue-50 rounded-lg px-4 py-3 border border-blue-200">
                            <p className="text-sm text-accent font-medium">
                              Part A : Basic Information
                            </p>
                            <p className="text-xs text-accent mt-1">
                              Verification of your Basic Information may take
                              approximately 5 days. Once completed, you will
                              receive a link to proceed with Part B
                            </p>
                          </div>
                        </div>
                        <div className="flex-1 h-px bg-gray-300"></div>
                      </div>
                    )}
                </div>
              ))}
            </div>

            <div className="bg-gray-50 rounded-lg border border-input p-5 mb-6">
              <div className="flex items-center justify-center mb-4">
                <div className="w-8 h-8 rounded-lg bg-chart-3 flex items-center justify-center mr-3">
                  <ShieldCheck className="w-5 h-5 text-white" />
                </div>
                <h3 className="text-lg text-chart-3 font-semibold">
                  {welcomeData?.security.title}
                </h3>
              </div>

              <div className="text-left">
                <CheckboxInput
                  key="consent-checkbox"
                  value={isChecked}
                  // error={checkboxError}
                  handleChange={handleCheckboxChange}
                  metadata={{}}
                  id={`consent-checkbox`}
                  label={
                    <span className="text-left block leading-relaxed">
                      By selecting this checkbox, you acknowledge that you have
                      read and agree to our{" "}
                      <Link
                        href="https://www.ascentium.com/terms-of-use"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:text-blue-800 underline"
                        onClick={(e) => e.stopPropagation()}
                      >
                        Terms & Conditions
                      </Link>
                      ,{" "}
                      <Link
                        href="https://www.ascentium.com/privacy-policy"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:text-blue-800 underline"
                        onClick={(e) => e.stopPropagation()}
                      >
                        Privacy Policy
                      </Link>
                      , and consent to the use of your data as per our{" "}
                      <button
                        type="button"
                        className="text-blue-600 text-left hover:text-blue-800   bg-transparent border-none p-0 cursor-pointer inline"
                        onClick={() => setShowPrivacyNotice(true)}
                      >
                        <span className="underline">
                          Personal Data Collection Statement
                        </span>
                        <span className="text-red-500 ml-1 no-underline">
                          *
                        </span>
                      </button>
                    </span>
                  }
                  description=""
                />
              </div>
            </div>
          </div>

          {/* Sticky Button */}
          <div className="sticky bottom-0 left-0 w-full bg-white border-t border-input p-4">
            <div className="flex justify-center">
              <Button
                onClick={() => {
                  setShowWelcomePopup(false);
                  setEmailVerified(false);
                  setCheckTerms(true);
                }}
                disabled={!isChecked}
                className="px-8 py-2"
              >
                Get Started
              </Button>
            </div>
          </div>
        </div>
      </CustomModal>
      {privacyNotice && (
        <DataUsageNotice
          show={privacyNotice}
          onClose={() => setShowPrivacyNotice(false)}
          content={dataUsageNoticeContent}
          closeButtonText="Close"
        />
      )}
    </>
  );
};

export default ClientOnboardingPortal;
