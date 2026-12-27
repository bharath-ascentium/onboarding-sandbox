import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
    try {
        const { searchParams } = await new URL(req.url);
        const instanceId = searchParams.get("instanceId") || 1;
        const jurisdiction = searchParams.get("jurisdiction") || "";
        const apiVersion = searchParams.get("apiVersion") || "v1";
        const formData = await fetch(
            `${process.env.NEXT_PUBLIC_DOMAIN_BASE_URL}/api/${apiVersion}/form-data/${instanceId}?jurisdiction=${jurisdiction}`
        );
        if (!formData.ok) {
            console.log("Unable to fetch form data");
            return NextResponse.json(
                { error: "Unable to create Case in BlueMeg" },
                { status: 500 }
            );
        }
        const payload = await formData.json();
        // Extract the officer details from your payload
        const response = await fetch(`${process.env.EXTERNAL_INTEGRATION_SERVICE_API_BASE_URL}/api/createCompanyInBluemeg?code=${process.env.EXTERNAL_INTEGRATION_SERVICE_AUTH_CODE}`, {
            method: 'POST',
            body: JSON.stringify(payload)
        });
        if (!response.ok) {
            return NextResponse.json(
                { error: "Unable to create Case in BlueMeg" },
                { status: 500 }
            );
        }
        const data = await response.json();
        console.log(data, 'datadatadatadata')
        return NextResponse.json({ message: "Case created successfully", data }, { status: 200 });
    } catch (error) {
        console.error("Error processing officer data:", error);
        return NextResponse.json(
            { error: "Unable to create Case in BlueMeg" },
            { status: 500 }
        );
    }
}
