// import CountriesList from "@/main/data/countries.json";
import { countries } from "@incorp-inc/commons-package";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = await new URL(req.url);

    const nationalityOptions = searchParams.get("nationality");
    const currencyOptions = searchParams.get("currency");
    const includeFlags = true; // New flag parameter

    if (nationalityOptions) {
      // Create a Set to track unique nationalities and avoid duplicates
      const uniqueNationalities = new Set();
      const nationality = countries
        .filter((country) => {
          if (uniqueNationalities.has(country.nationality)) {
            return false; // Skip if we've already seen this nationality
          }
          uniqueNationalities.add(country.nationality);
          return true;
        })
        .map((country) => {
          const baseOption = {
            label: country.nationality,
            value: country.nationality,
            key: country.nationality,
          };

          // Add flag data if requested
          if (includeFlags) {
            return {
              ...baseOption,
              flag: `https://flagcdn.com/24x18/${country.iso.toLowerCase()}.png`,
              flagCode: country.iso.toLowerCase(),
              emoji: country.emoji,
            };
          }

          return baseOption;
        });
      return NextResponse.json(nationality, { status: 200 });
    }

    if (currencyOptions) {
      // Create a Set to track unique currencies and avoid duplicates
      const uniqueCurrencies = new Set();
      const currency = countries
        .filter((country) => {
          if (uniqueCurrencies.has(country.currencyName)) {
            return false; // Skip if we've already seen this currency
          }
          uniqueCurrencies.add(country.currencyName);
          return true;
        })
        .map((country) => {
          const baseOption = {
            label: `${country.currencyName} (${country.currencyCode})`,
            value: `${country.currencyName}`,
            key: country.currencyName,
          };

          return baseOption;
        });

      return NextResponse.json(currency, { status: 200 });
    }

    // For countries, use the unique _id as key
    const countryValues = countries.map((country) => {
      const baseOption = {
        label: country.name,
        value: country.name,
        key: country._id,
      };

      // Add flag data if requested
      if (includeFlags) {
        return {
          ...baseOption,
          flag: `https://flagcdn.com/24x18/${country.iso.toLowerCase()}.png`,
          flagCode: country.iso.toLowerCase(),
          emoji: country.emoji,
        };
      }

      return baseOption;
    });

    return NextResponse.json(countryValues, { status: 200 });
  } catch (error) {
    console.error(`Error getting countries:`, error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
