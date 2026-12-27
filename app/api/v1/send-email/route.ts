/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextRequest, NextResponse } from "next/server";
import { createServiceBusEvent } from "@/main/services/serviceBus";
import { getRedisHelper } from "@/main/services/redis";

/**
 * POST handler for saving audit logs and generating documents
 * @param {NextRequest} req - Request object
 * @returns {Promise<NextResponse>} Response object
 */

function generateOTP(length: number = 6): string {
  const digits = "0123456789";
  let otp = "";
  for (let i = 0; i < length; i++) {
    otp += digits[Math.floor(Math.random() * digits.length)];
  }
  return otp;
}

export async function POST(req: NextRequest) {
  try {
    const emailpayload = await req.json();
    const {
      instanceId,
      expirationMinutes = 5,
      email,
      jurisdiction,
      templateId,
      templateData,
      otpStage,
      apiVersion,
      // lastStage,
      removeCC,
    } = emailpayload;

    if (!jurisdiction || !templateId) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    let emailTemplateData: { [key: string]: any } = templateData;
    let toEmails: string[] = [];
    let ccEmails: string[] = [];
    const docs: any[] = [];

    if (!otpStage) {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_DOMAIN_BASE_URL}/api/${apiVersion}/form-data/${instanceId}?jurisdiction=${jurisdiction}`
      );

      if (!response.ok) {
        throw new Error(`Failed to fetch form data: ${response.statusText}`);
      }

      const data = await response.json();
      toEmails = [data?.clientEmail];
      const csicEmails = !data.cssic ? [] :
        typeof data.cssic === "string" ? [data.cssic] :
          Array.isArray(data.cssic) && data.cssic[0]?.value ?
            data.cssic.map((item: any) => item.value) :
            data.cssic
      ccEmails = removeCC ? [] : [...csicEmails];

      emailTemplateData = {
        ...emailTemplateData,
        dealName: data.dealName || "",
      };

      // Handle document generation for last stage
      // if (lastStage) {
      //   const cddDocumentUrl = data?.CDDDocument?.url;

      //   emailTemplateData = {
      //     ...emailTemplateData,
      //     documentUrl: cddDocumentUrl,
      //   };
      // }
    }

    if (otpStage) {
      toEmails = [email];
      emailTemplateData = {
        ...emailTemplateData,
        otp: generateOTP(8),
        expirationMinutes,
      };
    }

    const eventData = {
      body: {
        to: toEmails,
        ...(ccEmails?.length > 0 && { cc: ccEmails }),
        metadata: {
          ...emailTemplateData,
        },
        ...(docs?.length > 0 && { attachments: docs }),
      },
      event: `${jurisdiction}-email-template-${templateId?.toLowerCase()}`,
      sessionId: instanceId,
    };

    const result = await createServiceBusEvent(eventData);

    if (!result?.success) {
      return NextResponse.json({
        success: false,
        message: "Error in sending email",
      });
    }

    if (otpStage) {
      try {
        const otp = emailTemplateData.otp;
        const redis = getRedisHelper();
        try {
          await redis.set(`otp-${email}`, otp, expirationMinutes * 60);
        } catch (err) {
          console.error(err);
        }
      } catch {
        console.error("Error in redis");
      }
    }

    return NextResponse.json({
      success: true,
      message: "Email queued successfully",
      ...(docs.length > 0 && { documentGenerated: true }),
    });
  } catch (error) {
    console.error("Error in sending email", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
