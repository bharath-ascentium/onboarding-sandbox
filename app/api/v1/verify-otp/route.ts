// api/send-otp/route.ts
import { getRedisHelper } from "@/main/services/redis";
import { NextRequest, NextResponse } from "next/server";

// api/send-otp/route.ts
export async function POST(req: NextRequest) {
  try {
    const payload = await req.json();
    const { email, otp, instanceId, } = payload;

    if (!email || !otp) {
      return NextResponse.json(
        { error: "Email and OTP is required" },
        { status: 400 }
      );
    }

    try {
      const redis = getRedisHelper();

      const redisOtp = await redis.get(`otp-${email}`);

      if (otp == redisOtp) {
        await redis.set(`${instanceId}-emailVerified`, "true", 30 * 60);
        return NextResponse.json({
          success: true,
          message: "OTP Verified successfully",
        });
      } else {
        const getAttempt = await redis.get(`otp-${email}-attempt`);
        if (parseInt(getAttempt) >= 5) {
          await redis.set(`${email}-locked`, new Date(), 5 * 60);
          await redis.delete(`otp-${email}-attempt`);
          return NextResponse.json(
            {
              success: false,
              error: "Invalid OTP",
              message: "Your account has been locked,Please try again later",
            },
            { status: 400 }
          );
        }
        if (getAttempt) {
          await redis.increment(`otp-${email}-attempt`, 1);
        } else {
          await redis.set(`otp-${email}-attempt`, 1, 5 * 60);
        }
        return NextResponse.json(
          { success: false, error: "Invalid OTP" },
          { status: 400 }
        );
      }
    } catch (redisError) {
      console.error("Redis operation failed:", redisError);

      return NextResponse.json(
        {
          success: false,
          error: "Redis connection failed",
        },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error("Error in OTP verification:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
