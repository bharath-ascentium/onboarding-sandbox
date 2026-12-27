import { getStatusByHubspotId } from "@/main/services/cosmosService";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const instanceId = searchParams.get("instanceId");

    if (!instanceId) {
        return NextResponse.json({ status: 500, message: "Instance ID is required" });
    }

    try {

        const results = await getStatusByHubspotId(instanceId);
        // For other fieldIds, return all options
        return NextResponse.json(results, { status: 200 });
    } catch (error) {
        console.error(`Error getting status for instance ${instanceId}:`, error);
        return NextResponse.json(
            { error: "Internal server error" },
            { status: 500 }
        );
    }
}
