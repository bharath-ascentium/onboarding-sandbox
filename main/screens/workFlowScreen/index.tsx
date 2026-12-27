"use client";
import { LoggerFunctions } from "@/main/hooks/useWorkflowHooks";
import dynamic from "next/dynamic";
import React, { Suspense, useEffect } from "react";
import CommonRenderScreen from "../commonRenderScreen";
import { AlertCircle } from "lucide-react";

export interface DynamicComponentProps {
  country: string;
  stepId: string;
  screenId: string;
  screenComponent: string;
  getLockedStatus?: string;
  [key: string]: any; // Allow additional props
}

interface sharedPagePropsData {
  country?: string;
  stepId?: string;
  screenId?: string;
  screenComponent?: string;
  getLockedStatus?: string;
  currentStage?: string;
  emailTemplateId?: string;
  emailVerificationStatus?: boolean;
  isExpired?: boolean;
  dealId?: string;
  skipKYCKey?: boolean;
  acraAttempts?: number;
}

const WorkFlowScreen: React.FC<sharedPagePropsData> = (props) => {
  const {
    getLockedStatus = "",
    currentStage = "",
    emailTemplateId = "",
    emailVerificationStatus = true,
    isExpired = false,
    acraAttempts = 0,
  } = props;

  return (

        <Suspense fallback={<div>Loading component...</div>}>
          {/* <DynamicComponent {...commonProps} /> */}
          {isExpired ? (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
              <div className="bg-white border border-gray-200 rounded-md shadow-sm p-8 max-w-md w-full text-center">
                <AlertCircle className="mx-auto h-12 w-12 text-red-500 mb-4" />

                <h2 className="text-xl font-semibold text-gray-900 mb-3">
                  Session Expired
                </h2>

                <p className="text-gray-600 text-sm leading-relaxed">
                  Your token has expired. Please contact our support team for
                  assistance.
                </p>
              </div>
            </div>
          ) : (
            <CommonRenderScreen
              getLockedStatus={getLockedStatus}
              currentStage={currentStage}
              emailTemplateId={emailTemplateId}
              emailVerificationStatus={emailVerificationStatus}
              acraAttempts={acraAttempts}
            />
          )}
        </Suspense>
   
  );
};

export default WorkFlowScreen;
