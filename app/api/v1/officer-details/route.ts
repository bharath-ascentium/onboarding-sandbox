import { processOfficerDetailsArray } from "@/main/services/officersDetails";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const payload = await req.json();

    // Extract the officer details from your payload
    // Assuming payload contains the constructed officer details array
    const { officerDetailsArray, jurisdiction = "sg" } = payload;
    if (!officerDetailsArray || !Array.isArray(officerDetailsArray)) {
      return NextResponse.json(
        { error: "Invalid officer details array" },
        { status: 400 }
      );
    }

    // Process each officer in the array
    const result = await processOfficerDetailsArray(
      officerDetailsArray,
      jurisdiction
    );

    return NextResponse.json({
      message: "Officer details processed successfully",
      data: result,
    });
  } catch (error) {
    console.error("Error processing officer data:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
