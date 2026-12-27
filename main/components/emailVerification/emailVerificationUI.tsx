import React from "react";
import { Mail, ArrowRight, CheckCircle, Clock } from "lucide-react";
import {
  Button,
  CheckboxInput,
  CustomModal,
  OTPInput,
  TextInput,
} from "@incorp-inc/storybook-package";
import Link from "next/link";
import { maskEmail } from "@incorp-inc/commons-package";
import DOMPurify from "dompurify";

export interface EmailVerificationUIProps {
  // Step management
  step: "email" | "otp" | "success";

  // Email step props
  emailId?: string;
  enteredEmail: string;
  emailError: string;
  isLoading: boolean;
  isLocked: boolean;
  lockRemainingTime: number;
  firstStage?: boolean;
  isChecked: boolean;

  // OTP step props
  otpLength: number;
  otpStatus: string;
  otpError: string;
  resendTimer: number;
  canResend: boolean;

  // Event handlers
  onEmailChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onEmailSubmit: () => void;
  onEmailKeyPress: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  onOTPComplete: (otp: string) => void;
  onResendOTP: () => void;
  onCheckboxChange: (e: React.ChangeEvent<HTMLInputElement>) => void;

  // Optional styling
  className?: string;

  // Custom content
  customTitle?: string;
  customDescription?: string;
  showConsentCheckbox?: boolean;
  termsLink?: string;
  privacyLink?: string;
  displayText?: any;
  emailSuccessText?: string;
}

const EmailVerification: React.FC<EmailVerificationUIProps> = ({
  step,
  enteredEmail,
  emailError,
  isLoading,
  isLocked,
  lockRemainingTime,
  firstStage,
  isChecked,
  otpLength,
  otpStatus,
  otpError,
  resendTimer,
  displayText,
  canResend,
  onEmailChange,
  onEmailSubmit,
  onEmailKeyPress,
  onOTPComplete,
  onResendOTP,
  onCheckboxChange,
  className = "",
  customTitle = "Email Verification",
  customDescription = "Verify your email address to continue",
  showConsentCheckbox = false,
  termsLink = "https://www.ascentium.com/terms-of-use",
  privacyLink = "https://www.ascentium.com/privacy-policy",
  emailSuccessText = "Your email address has been successfully verified.",
}) => {
  /**
   * Format timer display for lock timer (MM:SS format)
   */
  const formatLockTimer = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  /**
   * Mask email address for display
   * Example: john.doe@example.com -> j***@e***.com
   */

  /**
   * Format timer display
   */
  const formatTimer = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const safeDisplayText = DOMPurify.sanitize(displayText);

  return (
    <div
      className={`fixed inset-0 overflow-y-auto bg-black/30 backdrop-blur-sm z-50`}
    >
      <div className="flex items-center justify-center min-h-[100vh]">
        <div
          className={`bg-white max-md:mx-4 max-w-lg border border-gray-200 rounded-lg p-4 md:p-6 ${className}`}
        >
          <div className="flex items-center mb-6">
            <div className="flex items-center justify-center w-10 h-10 bg-blue-100 rounded-full mr-3">
              <Mail className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">
                {customTitle}
              </h3>
              <p className="text-sm text-gray-600">{customDescription}</p>
            </div>
          </div>

          {/* Lock Timer Warning */}
          {isLocked && (
            <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg">
              <div className="flex items-center">
                <Clock className="w-5 h-5 text-amber-600 mr-2" />
                <div>
                  <p className="text-sm font-medium text-amber-800">
                    Verification Temporarily Locked
                  </p>
                  <p className="text-xs text-amber-700">
                    Please wait {formatLockTimer(lockRemainingTime)} before
                    trying again
                  </p>
                </div>
              </div>
            </div>
          )}

          {step === "email" && (
            <div className="space-y-4">
              <div className="space-y-6">
                <p
                  dangerouslySetInnerHTML={{ __html: safeDisplayText }}
                  className="text-sm text-gray-700 leading-relaxed"
                ></p>

                <div className="flex flex-col gap-2">
                  <TextInput
                    id="email-verification"
                    label="Email Address"
                    type="email"
                    placeholder="Enter your email address"
                    value={enteredEmail}
                    onChange={onEmailChange}
                    onKeyPress={onEmailKeyPress}
                    error={emailError}
                    required
                    disabled={isLoading || isLocked}
                    icon={<Mail size={16} />}
                  />
                  {showConsentCheckbox && (
                    <CheckboxInput
                      key="consent-checkbox"
                      value={isChecked}
                      handleChange={onCheckboxChange}
                      metadata={{}}
                      disabled={isLoading || isLocked}
                      required={true}
                      id={`consent-checkbox`}
                      label={
                        <span>
                          By checking this box, you agree to our{" "}
                          <Link
                            href={termsLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 hover:text-blue-800 underline"
                            onClick={(e) => e.stopPropagation()}
                          >
                            Terms & Conditions
                          </Link>{" "}
                          and consent to the usage of your data as outlined in
                          our{" "}
                          <Link
                            href={privacyLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 hover:text-blue-800 underline"
                            onClick={(e) => e.stopPropagation()}
                          >
                            Privacy Policy
                          </Link>{" "}
                        </span>
                      }
                      description=""
                    />
                  )}
                </div>
              </div>

              <div className="flex items-center justify-center">
                <Button
                  onClick={onEmailSubmit}
                  disabled={
                    !enteredEmail ||
                    isLoading ||
                    isLocked ||
                    (showConsentCheckbox && !isChecked)
                  }
                  loading={isLoading}
                >
                  {isLoading ? "Sending..." : "Proceed"}
                </Button>
              </div>
            </div>
          )}

          {step === "otp" && (
            <div className="space-y-4">
              <div>
                <p className="text-sm text-gray-700 mb-4">
                  Please enter the {otpLength}-digit verification OTP sent to
                  your registered email ID{" "}
                  <strong className="text-gray-900">
                    {maskEmail(enteredEmail)}
                  </strong>
                </p>

                <div className="mb-4">
                  <OTPInput
                    length={otpLength}
                    onComplete={onOTPComplete}
                    status={otpStatus}
                    errorMessage={otpError}
                    disabled={otpStatus === "loading" || isLocked}
                    autoFocus={!isLocked}
                  />
                </div>

                <div className="flex items-center justify-between mt-4">
                  <div className="text-sm text-gray-600">
                    {isLocked ? (
                      <span className="text-amber-600">
                        Locked for {formatLockTimer(lockRemainingTime)}
                      </span>
                    ) : resendTimer > 0 ? (
                      <span>Resend OTP in {formatTimer(resendTimer)}</span>
                    ) : (
                      <Button
                        onClick={onResendOTP}
                        variant="link"
                        disabled={
                          !canResend || otpStatus === "loading" || isLocked
                        }
                      >
                        {otpStatus === "loading" ? "Sending..." : "Resend Code"}
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === "success" && (
            <div className="text-center py-4">
              <div className="flex items-center justify-center w-12 h-12 bg-green-100 rounded-full mx-auto mb-3">
                <CheckCircle className="w-6 h-6 text-green-600" />
              </div>
              <h4 className="text-lg font-semibold text-gray-900 mb-2">
                Email Verified!
              </h4>
              <p className="text-sm text-gray-600">{emailSuccessText}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default EmailVerification;
