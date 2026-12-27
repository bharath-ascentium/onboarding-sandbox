import React, { useState, useEffect } from "react";
import { useWorkflow } from "@/main/contexts/WorkflowContext";
import { LoggerFunctions } from "@/main/hooks/useWorkflowHooks";
import { useForm } from "@/main/contexts/FormContext";
import { mixpanelUserCreation } from "@/main/services/mixpanelAnalytics";
import EmailVerification from "./emailVerificationUI";
import { maskEmail } from "@incorp-inc/commons-package";
import { redisEmailFlowHandler } from "@/main/utils/serverFunctionUtils";
import { setLocalSessionWithExpiry } from "@/main/utils/sessionHandler";
import { verificationStatus } from "@/main/utils/constants";

interface EmailVerificationWrapperProps {
  emailId: string | undefined;
  emailVerified: boolean | undefined;
  setEmailVerified: (verified: boolean) => void;
  className?: string;
  apiVersion?: string;
  // Optional customization props
  customTitle?: string;
  customDescription?: string;
  showConsentCheckbox?: boolean;
  termsLink?: string;
  privacyLink?: string;
  otpLength?: number;

  // Optional API endpoints
  sendEmailEndpoint?: string;
  verifyOtpEndpoint?: string;

  // Optional callbacks
  onEmailSent?: (email: string) => void;
  onEmailVerified?: (email: string) => void;
  onEmailBlocked?: (email: string) => void;
}

const LoginEmailVerification: React.FC<EmailVerificationWrapperProps> = ({
  emailId,
  emailVerified,
  setEmailVerified,
  className = "",
  customTitle,
  customDescription,
  showConsentCheckbox = false,
  termsLink,
  privacyLink,
  otpLength = 8,
  sendEmailEndpoint = "/api/send-email",
  verifyOtpEndpoint,
  onEmailSent,
  onEmailVerified,
  onEmailBlocked,
  apiVersion,
}) => {
  const { dealOwnerEmail, eventTrackingType, setShowAllScreens } = useWorkflow();

  const verifyOtpEndpointWithVersion =
    verifyOtpEndpoint || `/api/${apiVersion}/verify-otp`;

  const [step, setStep] = useState<"email" | "otp" | "success">("email");
  const [enteredEmail, setEnteredEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const [otpStatus, setOtpStatus] = useState<string>("idle");
  const [otpError, setOtpError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // Resend timer states
  const [resendTimer, setResendTimer] = useState(0);
  const [canResend, setCanResend] = useState(false);
  const [isChecked, setIsChecked] = useState(false);

  // Lock timer states
  const [isLocked, setIsLocked] = useState(false);
  const [lockRemainingTime, setLockRemainingTime] = useState(0);

  const {
    currentStage,
    setFormData,
    formData,
    instanceId,
    firstStage,
    getEmailLockedTimer,
    setGetEmailLockedTimer,
    currentJurisdiction,
    userName,
    workflowDefinition,
    currentStep,
    currentScreenDetails,
    onboardingType,
    setCurrentLoggedEmail,
    instanceStatus,
    setStageCompleted,
    setInstanceStatus
  } = useWorkflow();
  const { logEvent, mixpanelEventTrack } = LoggerFunctions();
  const { updateFormValue } = useForm();

  // Calculate lock timer on component mount and when getEmailLockedTimer changes
  useEffect(() => {
    if (getEmailLockedTimer) {
      const lockStartTime = new Date(getEmailLockedTimer).getTime();
      const currentTime = new Date().getTime();
      const lockDuration = 5 * 60 * 1000; // 5 minutes in milliseconds
      const lockEndTime = lockStartTime + lockDuration;
      const timeDifference = lockEndTime - currentTime;

      if (timeDifference > 0) {
        // Still locked
        setIsLocked(true);
        setLockRemainingTime(Math.ceil(timeDifference / 1000)); // Convert to seconds
      } else {
        // Lock has expired
        setIsLocked(false);
        setLockRemainingTime(0);
      }
    } else {
      setIsLocked(false);
      setLockRemainingTime(0);
    }
  }, [getEmailLockedTimer]);

  function getEmailVerificationStatus(
    stepId: string,
    onboardingType?: string
  ): string {
    if (!workflowDefinition) return "";
    const isClient = enteredEmail.toLowerCase() !== dealOwnerEmail.toLowerCase()
    if (verificationStatus.includes(instanceStatus) && isClient) {
      return instanceStatus;
    }

    // Handle onboardingType dynamically by finding the matching step
    if (onboardingType) {
      // Find the step that has initialStatus matching the onboardingType
      const matchingStep = workflowDefinition.steps.find(
        (step) =>
          step.initialStatus === onboardingType ||
          `${step.initialStatus}_welcome_email` === onboardingType
      );

      if (matchingStep?.emailVerificationStatus) {
        if (verificationStatus.includes(instanceStatus) && !isClient) {
          return matchingStep.verificationInProgressStatus ? matchingStep.verificationInProgressStatus : matchingStep.emailVerificationStatus;
        }
        return matchingStep.emailVerificationStatus;
      }
    }

    // Fallback: Get emailVerificationStatus from the current step
    const currentStep = workflowDefinition.steps.find((s) => s.id === stepId);
    if (!currentStep) return "";

    // If current step has emailVerificationStatus, return it
    if (currentStep.emailVerificationStatus) {
      if (verificationStatus.includes(instanceStatus) && !isClient) {
        return currentStep.verificationInProgressStatus ? currentStep.verificationInProgressStatus : currentStep.emailVerificationStatus;
      }
      return currentStep.emailVerificationStatus;
    }

    // Find the emailVerificationStatus from previous steps
    const stepIndex = workflowDefinition.steps.findIndex(
      (s) => s.id === stepId
    );

    for (let i = stepIndex - 1; i >= 0; i--) {
      const prevStep = workflowDefinition.steps[i];
      if (prevStep.emailVerificationStatus) {
        if (verificationStatus.includes(instanceStatus) && !isClient) {
          return prevStep.verificationInProgressStatus ? prevStep.verificationInProgressStatus : prevStep.emailVerificationStatus;
        }
        return prevStep.emailVerificationStatus;
      }
    }

    // Final fallback to first step's emailVerificationStatus or default
    return workflowDefinition.steps[0]?.emailVerificationStatus || "notStarted";
  }

  // Lock timer countdown effect
  useEffect(() => {
    let lockInterval: NodeJS.Timeout;

    if (lockRemainingTime > 0 && isLocked) {
      lockInterval = setInterval(() => {
        setLockRemainingTime((prev) => {
          if (prev <= 1) {
            setIsLocked(false);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }

    return () => {
      if (lockInterval) {
        clearInterval(lockInterval);
      }
    };
  }, [lockRemainingTime, isLocked]);

  useEffect(() => {
    if (emailVerified) {
      setStep("success");
    } else {
      setStep("email");
      setEnteredEmail("");
      setEmailError("");
      setOtpStatus("idle");
      setOtpError("");
      setResendTimer(0);
      setCanResend(false);
    }
  }, [emailVerified]);

  // Timer effect for resend functionality
  useEffect(() => {
    let interval: NodeJS.Timeout;

    if (resendTimer > 0) {
      interval = setInterval(() => {
        setResendTimer((prev) => {
          if (prev <= 1) {
            setCanResend(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }

    return () => {
      if (interval) {
        clearInterval(interval);
      }
    };
  }, [resendTimer]);

  // Start timer when OTP step is reached
  useEffect(() => {
    if (step === "otp") {
      setResendTimer(60); // 1 minute = 60 seconds
      setCanResend(false);
    }
  }, [step]);

  /**
   * Handle email input change
   */
  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setEnteredEmail(value);

    // Clear error when user starts typing
    if (emailError) {
      setEmailError("");
    }
  };

  /**
   * Format timer display for lock timer (MM:SS format)
   */
  const formatLockTimer = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  /**
   * Validate and proceed to OTP step
   */
  const handleEmailSubmit = async () => {
    if (isLocked) {
      setEmailError(
        `Please wait ${formatLockTimer(lockRemainingTime)} before trying again`
      );
      return;
    }

    // Check if entered email matches the expected email
    if (emailId) {
      if (
        enteredEmail.toLowerCase() !== emailId.toLowerCase() &&
        enteredEmail?.toLocaleLowerCase() !==
        dealOwnerEmail?.toLocaleLowerCase()
      ) {
        setEmailError("Email address does not match our records");
        return;
      }

      // Clear any previous errors
      setEmailError("");
      setIsLoading(true);

      try {
        // API call to send email uncomment for otp-send email flow
        const response = await fetch(`/api/v1/fetch-document-status?instanceId=${instanceId}`, {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },

        });

        const data = await response.json();
        if (data?.status == 'onboarding_submitted') {
          setInstanceStatus('onboarding_submitted');
          setStageCompleted(true);
          return;
        }

        // if (response.ok) {
        //   setStep("otp");
        //   onEmailSent?.(enteredEmail);
        // } else {
        //   throw new Error("Failed to send email");
        // }

        // Remove the code when we need to send the email
        setOtpStatus("success");
        setCurrentLoggedEmail(enteredEmail);
        logEvent(`${eventTrackingType}-Email_Verification_Success`, {
          email: enteredEmail,
        });
        setEmailVerified(true);
        updateFormValue("", "", {
          emailId: emailId,
          status: getEmailVerificationStatus(currentStep, onboardingType),
          emailVerifiedBy: enteredEmail,
        });

        if (enteredEmail.toLowerCase() !== dealOwnerEmail && verificationStatus.includes(instanceStatus)) {
          setStageCompleted(true)
        }
        if (enteredEmail.toLowerCase() == dealOwnerEmail) {
          setShowAllScreens(true);
        }

        try {
          await setLocalSessionWithExpiry(`auth_key_${instanceId}`, enteredEmail);
          await redisEmailFlowHandler(instanceId, "set");
        } catch {
          console.error("Error in storing email");
        }
        // if (!formData?.checkedTermsAndConditions) {
        try {
          await mixpanelUserCreation({
            dealId: instanceId,
            email: enteredEmail,
            currentStage: currentStage,
            onboardingType: onboardingType,
            eventTrackingType: eventTrackingType,
          });
        } catch (error) {
          console.error("Error tracking user creation:", error);
        }
        // } else {
        //   mixpanelEventTrack(
        //     `${
        //       eventTrackingType
        //     }-Email_Validate`,
        //     {
        //       email: enteredEmail,
        //     }
        //   );
        // }
      } catch (error) {
        // setEmailError("Failed to send verification code. Please try again.");
        console.error("Error in storing email", error);
      } finally {
        setIsLoading(false);
      }
    }
  };

  /**
   * Handle OTP completion
   */
  const handleOTPComplete = async (otp: string) => {
    setOtpStatus("loading");
    setOtpError("");

    try {
      if (otp.length == otpLength) {
        const result = await fetch(verifyOtpEndpointWithVersion, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: emailId,
            otp: otp,
            instanceId,
            currentStage,
          }),
        });

        const data = await result.json();

        if (data?.success) {
          setOtpStatus("success");

          logEvent(`${eventTrackingType}-Email_Verification_Failure`, {
            email: enteredEmail,
          });
          setEmailVerified(true);
          updateFormValue("", "", {
            emailId: emailId,
            status: getEmailVerificationStatus(currentStep, onboardingType),
          });

          // if (!formData?.checkedTermsAndConditions) {
          try {
            await mixpanelUserCreation({
              dealId: instanceId,
              email: enteredEmail,
              currentStage: currentStage,
              onboardingType: onboardingType,
              eventTrackingType: eventTrackingType,
            });
          } catch (error) {
            console.error("Error tracking user creation:", error);
          }
          // } else {
          //   mixpanelEventTrack(
          //     `${eventTrackingType}-otp`,
          //     {
          //       email: enteredEmail,
          //       currentStage: currentStage,
          //       dealId: instanceId,
          //       status: "verified",
          //     }
          //   );
          // }

          onEmailVerified?.(enteredEmail);

          setTimeout(() => {
            setStep("success");
          }, 1000);
        } else {
          setOtpStatus("error");
          setOtpError("Invalid verification code. Please try again.");
          if (data?.message) {
            setStep("email");
            logEvent(`${eventTrackingType}-Email_Locked`, {
              email: enteredEmail,
              time: new Date(),
            });
            setGetEmailLockedTimer(new Date());
            onEmailBlocked?.(enteredEmail);
          }
        }
      }
    } catch (error) {
      setOtpStatus("error");
      setOtpError("Verification failed. Please try again.");
    }
  };

  /**
   * Handle key press for email input
   */
  const handleEmailKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (!isLocked) {
        handleEmailSubmit();
      }
    }
  };

  /**
   * Resend OTP functionality
   */
  const handleResendOTP = async () => {
    if (!canResend || isLocked) return;

    setOtpStatus("loading");
    setOtpError("");
    setCanResend(false);

    try {
      // Call the same API as initial send
      await handleEmailSubmit();

      // Reset timer for another minute
      setResendTimer(60);
      setOtpStatus("idle");
    } catch (error) {
      setOtpStatus("error");
      setOtpError("Failed to resend code. Please try again.");
      setCanResend(true); // Allow retry if failed
    }
  };

  const handleCheckboxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const checkedValue = e?.target?.checked;
    setIsChecked(checkedValue);
  };

  // Don't render if email is already verified
  if (emailVerified && step === "success") {
    return null;
  }

  return (
    <EmailVerification
      step={step}
      emailId={emailId}
      enteredEmail={enteredEmail}
      emailError={emailError}
      isLoading={isLoading}
      isLocked={isLocked}
      lockRemainingTime={lockRemainingTime}
      isChecked={isChecked}
      otpLength={otpLength}
      otpStatus={otpStatus}
      otpError={otpError}
      resendTimer={resendTimer}
      canResend={canResend}
      onEmailChange={handleEmailChange}
      onEmailSubmit={handleEmailSubmit}
      onEmailKeyPress={handleEmailKeyPress}
      onOTPComplete={handleOTPComplete}
      onResendOTP={handleResendOTP}
      onCheckboxChange={handleCheckboxChange}
      className={className}
      customTitle={customTitle}
      customDescription={customDescription}
      showConsentCheckbox={showConsentCheckbox}
      displayText={
        firstStage
          ? `Please confirm your registered email address (
                    <strong>${maskEmail(emailId)}</strong>) to begin the
                    Onboarding process.`
          : `Please confirm your registered email (
                    <strong>${maskEmail(verificationStatus?.includes(instanceStatus) ? dealOwnerEmail : emailId)}</strong>) address to complete
                    your company details.`
      }
      termsLink={termsLink}
      privacyLink={privacyLink}
    />
  );
};

export default LoginEmailVerification;
