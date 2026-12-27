import { encryptionConfig } from "@/configs/encryptDecryptConfig";
import { EncryptionHelper } from "@incorp-inc/commons-package";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    // Validate that JWT_SECRET exists
    if (!encryptionConfig.secret) {
      return NextResponse.json(
        { error: "ENCRYPT_TOKEN environment variable is not configured" },
        { status: 500 }
      );
    }

    const data = await req.json();
    const encryptionHelper = new EncryptionHelper(encryptionConfig);
    const encryptedData = encryptionHelper.encrypt(data);

    return NextResponse.json(encryptedData);
  } catch (error) {
    console.error("Error encrypting data:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
