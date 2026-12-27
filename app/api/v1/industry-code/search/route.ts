import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const searchText = searchParams.get("search");

    if (!searchText) {
      return NextResponse.json(
        { error: "Search parameter is required" },
        { status: 400 }
      );
    }

    const response = await fetch(
      `${process.env.NEXT_PUBLIC_SSIC_API_URL}/indexes/ssic-index-1/docs/search.post.suggest?api-version=2025-05-01-preview`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "api-key": process.env.NEXT_PUBLIC_SSIC_API_KEY || "",
        },
        body: JSON.stringify({
          search: searchText,
          select: "ssic_code,description",
          suggesterName: "sg",
          top: 30,
          fuzzy: true,
        }),
      }
    );

    if (!response.ok) {
      throw new Error(`API request failed with status ${response.status}`);
    }

    const data = await response.json();
    const options =
      data.value?.map((item: { ssic_code: string; description: string }) => ({
        label: `${item?.ssic_code} - ${item?.description}`,
        value: `${item?.ssic_code} - ${item?.description}`,
      })) || [];

    return NextResponse.json(options, { status: 200 });
  } catch (error) {
    console.error(`Error getting SSIC codes:`, error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
