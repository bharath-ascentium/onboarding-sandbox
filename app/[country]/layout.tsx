import "../../app/globals.css";
// import "@incorp-inc/storybook-package/dist/styles.css";
import "react-phone-input-2/lib/style.css";
import { WorkflowProvider } from "@/main/contexts/WorkflowContext";
import { FormProvider } from "@/main/contexts/FormContext";
import { Assistant } from "@/main/aiWidget/Assistant";
import { FormBridge } from "@/main/formBridge/FormBridge";
import { Loader2 } from "lucide-react";
import { Suspense } from "react";
import { Toaster } from "@/shadcn/components/ui/sonner";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <Suspense
      fallback={
        <div className="fixed inset-0 flex items-center justify-center z-50">
          <div className="absolute inset-0 bg-black/30 backdrop-blur-sm"></div>
          <Loader2 className="animate-spin text-primary h-8 w-8" />
        </div>
      }
    >
      <WorkflowProvider>
        <FormProvider>
          {children}
          {process.env.NEXT_PUBLIC_FORM_BRIDGE === "on" && <FormBridge />}
          {process.env.NEXT_PUBLIC_AI_WIDGET === "on" && <Assistant />}
          <Toaster position="top-right" />
        </FormProvider>
      </WorkflowProvider>
    </Suspense>
  );
}
