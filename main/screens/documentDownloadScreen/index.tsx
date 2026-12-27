"use client";
import EmailVerification from "@/main/components/emailVerification/emailVerificationUI";
import { CustomModal } from "@incorp-inc/storybook-package";
import React, { useState, useEffect } from "react";

interface DocumentDownloadProps {
  dealId?: string;
  documentUrl: string;
  currentJurisdiction?: string;
  allowedEmails?: string[];
}

const DocumentDownload: React.FC<DocumentDownloadProps> = ({
  dealId,
  currentJurisdiction,
  documentUrl,
  allowedEmails,
}) => {
  // Email verification states
  // const [step, setStep] = useState<"email" | "otp" | "success">("email");
  const [downloadLoader, setDownloadLoader] = useState(false);
  const [error, setError] = useState(false);
  const [success, setSuccess] = useState(false);
  // const [enteredEmail, setEnteredEmail] = useState("");
  // const [emailError, setEmailError] = useState("");
  // const [isLoading, setIsLoading] = useState(false);
  // const [isChecked, setIsChecked] = useState(false);

  // // OTP states
  // const [otpStatus, setOtpStatus] = useState<string>("idle");
  // const [otpError, setOtpError] = useState("");
  // const [resendTimer, setResendTimer] = useState(0);
  // const [canResend, setCanResend] = useState(false);

  // // Lock states
  // const [isLocked, setIsLocked] = useState(false);
  // const [lockRemainingTime, setLockRemainingTime] = useState(0);

  // // Timer effect for resend functionality
  // useEffect(() => {
  //   let interval: NodeJS.Timeout;
  //   if (resendTimer > 0) {
  //     interval = setInterval(() => {
  //       setResendTimer((prev) => {
  //         if (prev <= 1) {
  //           setCanResend(true);
  //           return 0;
  //         }
  //         return prev - 1;
  //       });
  //     }, 1000);
  //   }
  //   return () => {
  //     if (interval) clearInterval(interval);
  //   };
  // }, [resendTimer]);

  // // Start timer when OTP step is reached
  // useEffect(() => {
  //   if (step === "otp") {
  //     setResendTimer(60);
  //     setCanResend(false);
  //   }
  // }, [step]);

  // // Lock timer countdown effect
  // useEffect(() => {
  //   let lockInterval: NodeJS.Timeout;
  //   if (lockRemainingTime > 0 && isLocked) {
  //     lockInterval = setInterval(() => {
  //       setLockRemainingTime((prev) => {
  //         if (prev <= 1) {
  //           setIsLocked(false);
  //           return 0;
  //         }
  //         return prev - 1;
  //       });
  //     }, 1000);
  //   }
  //   return () => {
  //     if (lockInterval) clearInterval(lockInterval);
  //   };
  // }, [lockRemainingTime, isLocked]);

  // const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
  //   const value = e.target.value;
  //   setEnteredEmail(value);
  //   if (emailError) {
  //     setEmailError("");
  //   }
  // };

  // const handleEmailSubmit = async () => {
  //   if (isLocked) {
  //     setEmailError("Please wait before trying again");
  //     return;
  //   }

  //   // Validate email
  //   if (!enteredEmail) {
  //     setEmailError("Please enter your email address");
  //     return;
  //   }
  //   if (
  //     !allowedEmails
  //       ?.map((email) => email.toLowerCase())
  //       ?.includes(enteredEmail.toLowerCase())
  //   ) {
  //     setEmailError("Email address does not match our records");
  //     return;
  //   }

  //   setEmailError("");
  //   setIsLoading(true);

  //   try {
  //     // API call to send OTP
  //     const response = await fetch("/api/v1/send-email", {
  //       method: "POST",
  //       headers: {
  //         "Content-Type": "application/json",
  //       },
  //       body: JSON.stringify({
  //         templateId: "SEND_OTP",
  //         email: enteredEmail,
  //         otpStage: true,
  //         jurisdiction: currentJurisdiction,
  //         templateData: {
  //           recipientName: "User",
  //         },
  //         instanceId: dealId,
  //       }),
  //     });

  //     if (response.ok) {
  //       setStep("otp");
  //     } else {
  //       throw new Error("Failed to send OTP");
  //     }
  //   } catch (error) {
  //     setEmailError("Failed to send verification code. Please try again.");
  //   } finally {
  //     setIsLoading(false);
  //   }
  // };

  // const handleEmailKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
  //   if (e.key === "Enter") {
  //     e.preventDefault();
  //     if (!isLocked) {
  //       handleEmailSubmit();
  //     }
  //   }
  // };

  // const handleOTPComplete = async (otp: string) => {
  //   setOtpStatus("loading");
  //   setOtpError("");

  //   try {
  //     const response = await fetch("v1/verify-otp", {
  //       method: "POST",
  //       headers: {
  //         "Content-Type": "application/json",
  //       },
  //       body: JSON.stringify({
  //         email: enteredEmail,
  //         otp: otp,
  //         documentId: dealId,
  //       }),
  //     });

  //     const data = await response.json();

  //     if (data?.success) {
  //       setOtpStatus("success");
  //       setStep("success");
  //       handleDownload();
  //     } else {
  //       setOtpStatus("error");
  //       setOtpError("Invalid verification code. Please try again.");

  //       // Handle blocking logic if needed
  //       if (data?.blocked) {
  //         setIsLocked(true);
  //         setLockRemainingTime(300); // 5 minutes
  //       }
  //     }
  //   } catch (error) {
  //     setOtpStatus("error");
  //     setOtpError("Verification failed. Please try again.");
  //   }
  // };

  // const handleResendOTP = async () => {
  //   if (!canResend || isLocked) return;

  //   setOtpStatus("loading");
  //   setOtpError("");
  //   setCanResend(false);

  //   try {
  //     await handleEmailSubmit();
  //     setResendTimer(60);
  //     setOtpStatus("idle");
  //   } catch (error) {
  //     setOtpStatus("error");
  //     setOtpError("Failed to resend code. Please try again.");
  //     setCanResend(true);
  //   }
  // };

  // const handleCheckboxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
  //   setIsChecked(e.target.checked);
  // };

  useEffect(() => {
    handleDownload();
  }, []);

  const handleDownload = async () => {
    setDownloadLoader(true);
    try {
      // Direct download using URL
      const link = document.createElement("a");
      link.href = documentUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setSuccess(true);
    } catch (error) {
      console.error("Download failed:", error);
      setError(true);
      alert("Download failed. Please try again.");
    } finally {
      setDownloadLoader(false);
    }
  };

  return (
    // <div className={`document-download`}>
    //   <EmailVerification
    //     step={step}
    //     enteredEmail={enteredEmail}
    //     emailError={emailError}
    //     isLoading={isLoading}
    //     isLocked={isLocked}
    //     lockRemainingTime={lockRemainingTime}
    //     firstStage={false}
    //     isChecked={isChecked}
    //     otpLength={8}
    //     otpStatus={otpStatus}
    //     otpError={otpError}
    //     resendTimer={resendTimer}
    //     canResend={canResend}
    //     onEmailChange={handleEmailChange}
    //     onEmailSubmit={handleEmailSubmit}
    //     onEmailKeyPress={handleEmailKeyPress}
    //     onOTPComplete={handleOTPComplete}
    //     onResendOTP={handleResendOTP}
    //     onCheckboxChange={handleCheckboxChange}
    //     customTitle="Verify Email for Download"
    //     customDescription="Please verify your email address to download the document"
    //     showConsentCheckbox={false}
    //     displayText={`Please confirm your email address to download the document.`}
    //     emailSuccessText="Your document has been successfully downloaded."
    //   />
    // </div>
    <CustomModal show={true} onClose={() => {}}>
      <div className="p-6 bg-white text-center rounded-sm">
        {downloadLoader && (
          <div className="space-y-4">
            <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
            <p className="text-gray-700">Downloading document...</p>
          </div>
        )}

        {success && (
          <div className="space-y-4">
            <div className="w-8 h-8 bg-green-500 rounded-full flex items-center justify-center mx-auto">
              <svg
                className="w-5 h-5 text-white"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M5 13l4 4L19 7"
                />
              </svg>
            </div>
            <p className="text-gray-700">Document downloaded successfully</p>
          </div>
        )}

        {error && (
          <div className="space-y-4">
            <div className="w-8 h-8 bg-red-500 rounded-full flex items-center justify-center mx-auto">
              <svg
                className="w-5 h-5 text-white"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </div>
            <p className="text-gray-700">Download failed. Please try again.</p>
            <div className="flex space-x-3 justify-center">
              <button
                onClick={handleDownload}
                className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
              >
                Retry
              </button>
            </div>
          </div>
        )}
      </div>
    </CustomModal>
  );
};

export default DocumentDownload;
