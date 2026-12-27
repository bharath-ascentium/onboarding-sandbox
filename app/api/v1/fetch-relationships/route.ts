import { NextRequest, NextResponse } from "next/server";

/**
 * GET handler for retrieving form data by instance ID
 * @param {NextRequest} req - Request object
 * @param {string} req.url - Instance ID
 * @returns {Promise<NextResponse>} Response object
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const instanceId = searchParams.get("instanceId");
  const fieldId = searchParams.get("fieldId");
  const jurisdiction = searchParams.get("jurisdiction") || "sg";
  const shareholderPage = searchParams.get("shareholderDetails");

  // Base options without UBO
  const baseOptions = [
    { label: "Director", value: "Director" },
    ...(shareholderPage
      ? [{ label: "Shareholder", value: "Shareholder" }]
      : []),
     {
      label: "Ultimate Beneficial Owner (UBO)",
      value: "Ultimate Beneficial Owner",
    },  
  ];

  // Complete options including UBO
  const allOptions = [
    ...baseOptions,
    {
      label: "Ultimate Beneficial Owner (UBO)",
      value: "Ultimate Beneficial Owner",
    },
  ];
  // return NextResponse.json(allOptions, { status: 200 });
  try {
    if (!instanceId) {
      return NextResponse.json(allOptions, { status: 200 });
    }
    // Fetch form data for the instance
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_DOMAIN_BASE_URL}/api/form-data/${instanceId}?jurisdiction=${jurisdiction}`
    );

    if (!response.ok) {
        return NextResponse.json(allOptions, { status: 200 });
      throw new Error(`Failed to fetch form data: ${response.statusText}`);
    }

    const formData = await response.json();
    if (fieldId) {

      const fields = Array.isArray(formData?.[fieldId])
        ? formData?.[fieldId]
        : [];
      const hasUBO = fields?.some(
        (director: { relationship: string }) =>
          director.relationship === "Ultimate Beneficial Owner"
      );

      if (!hasUBO && shareholderPage) {
        const hasUBO = Object.values(
          formData?.officerDetails || {}
        )?.some(
          (director) =>
            (director as { relationship: string }).relationship ===
            "Ultimate Beneficial Owner"
        );
        // If UBO exists, return options without UBO, otherwise return all options
        const optionsToReturn = hasUBO ? baseOptions : allOptions;
        return NextResponse.json(optionsToReturn, { status: 200 });
      }
      // If UBO exists, return options without UBO, otherwise return all options
      const optionsToReturn = hasUBO ? baseOptions : allOptions;

      return NextResponse.json(optionsToReturn, { status: 200 });
    }

    // For other fieldIds, return all options
    return NextResponse.json(allOptions, { status: 200 });
  } catch (error) {
    console.error(`Error getting form data for instance ${instanceId}:`, error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
