import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = await new URL(req.url);
    const page = searchParams.get("page") || 1;
    const top = searchParams.get("top") || 10;
    const skip = (Number(page) - 1) * Number(top);
    const getOptions = await fetch(
      `${process.env.NEXT_PUBLIC_SSIC_API_URL}/indexes/ssic-index-1/docs?search=*&api-version=2025-05-01-preview&%24top=${top}&%24skip=${skip}&count=true&queryType=semantic&semanticConfiguration=my-semantic-config&captions=extractive&answers=extractive%7Ccount-3&queryLanguage=en-us&queryRewrites=generative`,
      {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          "api-key": process.env.NEXT_PUBLIC_SSIC_API_KEY || "",
        },
      }
    );
    const data = await getOptions.json();
    const options = data.value.map(
      (item: { ssic_code: string; description: string }) => {
        return {
          label: `${item?.ssic_code} - ${item?.description}`,
          value: `${item?.ssic_code} - ${item?.description}`,
        };
      }
    );
    return NextResponse.json(options, { status: 200 });
  } catch (error) {
    console.error(`Error getting countries:`, error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
