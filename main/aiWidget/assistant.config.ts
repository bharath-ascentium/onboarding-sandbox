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

  // Sample text. Add, remove or reorder cards here
  guide: {
    heading: "A Quick Guide",
    intro: "Sample guide for the onboarding form.",
    cards: [
      { title: "Fill in your details", text: "Go through the form one step at a time." },
      { title: "Check your answers", text: "Look over each step before you continue." },
      { title: "Submit the form", text: "Only you can submit it." },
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
