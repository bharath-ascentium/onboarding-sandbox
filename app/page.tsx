"use client";

import { Button } from "@incorp-inc/storybook-package";
import Image from "next/image";

export default function WelcomePage() {
  // Option 1: Simple mailto link
  const handleContactSupport = () => {
    const email = "Karynmak@incorp.asia";
    const subject = "Support Request - Onboarding Assistance";
    const body = `Hello,

I'm reaching out regarding my onboarding process. I need assistance with:

- [ ] Haven't received onboarding email
- [ ] Custom link not working
- [ ] Other: 

Please provide assistance.

Best regards,
[Your Name]`;

    const mailtoLink = `mailto:${email}?subject=${encodeURIComponent(
      subject
    )}&body=${encodeURIComponent(body)}`;
    window.location.href = mailtoLink;
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="max-w-md w-full">
        {/* Logo */}
        <div className="text-center mb-8">
          <Image
            src="/ascentium-logo-black.svg"
            alt="Ascentium Logo"
            width={150}
            height={23}
            className=" mx-auto mb-6"
          />
        </div>

        {/* Card */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8">
          <div className="text-center">
            <h1 className="text-2xl font-semibold text-gray-900 mb-4">
              Welcome!
            </h1>

            <p className="text-gray-600 mb-6 leading-relaxed">
              You&apos;re seeing this page because you&apos;ve reached the
              general index. To access your application, please use the custom
              link provided in your onboarding email.
            </p>

            <p className="text-sm text-gray-500 mb-8">
              If you haven&apos;t received your onboarding email or need
              assistance, please contact our support team.
            </p>

            {/* Option 1: Primary button with mailto */}
            <Button className="w-full mb-3" onClick={handleContactSupport}>
              Contact Support
            </Button>
          </div>
        </div>

        {/* Footer */}
        <div className="text-center mt-6">
          <p className="text-xs text-gray-400">
            © 2026 Ascentium. All rights reserved.
          </p>
        </div>
      </div>
    </div>
  );
}
