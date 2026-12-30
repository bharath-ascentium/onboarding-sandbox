import type { AssistantConfig } from "@incorp-inc/ai-widget";

const LOGO = "/ai-widget/logo.jpg";
const BRAND_COLOR = "#fe6613";

/** Everything the chat widget shows. Change its content here. */
export const assistantConfig: AssistantConfig = {
  app: "sg-onboarding",
  // Nothing answers here yet, so a message shows "I couldn't reach the assistant."
  agentUrl: "/api/agent",
  title: "Ascentium AI",
  subtitle: "A Smarter Way to Get Things Done !",
  logo: LOGO,
  launcher: { icon: LOGO },
  // The sticky notes use the bottom right corner. Raised to clear the Next.js button in development
  position: { draggable: true, corner: "bottom-left", offset: { x: 24, y: 80 } },
  resizable: true,
  upload: { enabled: true },

  // Add, remove or reorder cards here. The facts match main/components/welcomePage
  guide: {
    heading: "A Quick Guide",
    intro: "What you need to complete your onboarding form.",
    cards: [
      {
        title: "Part A: Basic Information",
        text: "Takes 5 to 10 minutes. You'll need:\n• Company name and registration number\n• Contact details\n• Names and roles of key individuals",
      },
      {
        title: "Part B: Supporting Documents",
        text: "Takes 10 to 20 minutes. You'll need:\n• Passport copy or government-issued ID\n• Proof of residential address\n• Business registration documents\n• Any relevant compliance or tax certificates",
      },
      {
        title: "Check and submit",
        text: "Look over your answers before you continue. Only you can submit the form.",
      },
      {
        title: "Your data is safe",
        text: "Your information is handled in accordance with our privacy policy.",
        link: { label: "Read our privacy policy", url: "https://www.ascentium.com/privacy-policy" },
      },
    ],
  },

  theme: {
    primary: BRAND_COLOR,
    "brand-text": "#000000",
    "header-color": BRAND_COLOR,
    "header-text": "#000000",
    "header-subtitle": "#ffffff",
    "header-icon": "#ffffff",
  },

  // Logs the names of changed fields to the browser console, never the answers
  debug: process.env.NEXT_PUBLIC_APP_MODE === "local",
};
