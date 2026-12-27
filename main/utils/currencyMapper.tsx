import { countries } from "@incorp-inc/commons-package";

export function createCurrencyMapping(): Map<string, string> {
  const currencyMapping = new Map<string, string>();

  // First, add direct mappings from countries JSON
  countries.forEach((country: any) => {
    if (country.currencyName && country.currencyCode) {
      // Map currency code to currency name
      currencyMapping.set(
        country.currencyCode.toUpperCase(),
        country.currencyName
      );

      // Map currency name to itself (for exact matches)
      currencyMapping.set(
        country.currencyName.toUpperCase(),
        country.currencyName
      );
    }
  });

  // Add common verbose currency name mappings
  const verboseMappings = new Map<string, string>([
    // Singapore Dollar variations
    ["SINGAPORE DOLLAR", "Singapore Dollar"],
    ["SINGAPORE DOLLARS", "Singapore Dollar"],
    ["SGD", "Singapore Dollar"],

    // US Dollar variations
    ["UNITED STATES DOLLAR", "US Dollar"],
    ["UNITED STATES OF AMERICA DOLLAR", "US Dollar"],
    ["US DOLLARS", "US Dollar"],
    ["AMERICAN DOLLAR", "US Dollar"],
    ["USD", "US Dollar"],

    // Euro variations
    ["EURO", "Euro"],
    ["EUROS", "Euro"],
    ["EURO MEMBER COUNTRIES EURO", "Euro"],
    ["EUROPEAN EURO", "Euro"],
    ["EUR", "Euro"],

    // British Pound variations
    ["BRITISH POUND", "Pound Sterling"],
    ["POUND STERLING", "Pound Sterling"],
    ["UK POUND", "Pound Sterling"],
    ["UNITED KINGDOM POUND", "Pound Sterling"],
    ["GBP", "Pound Sterling"],

    // Australian Dollar variations
    ["AUSTRALIAN DOLLAR", "Australian Dollar"],
    ["AUSTRALIA DOLLAR", "Australian Dollar"],
    ["AUD", "Australian Dollar"],

    // Canadian Dollar variations
    ["CANADIAN DOLLAR", "Canadian Dollar"],
    ["CANADA DOLLAR", "Canadian Dollar"],
    ["CAD", "Canadian Dollar"],

    // Japanese Yen variations
    ["JAPANESE YEN", "Yen"],
    ["JAPAN YEN", "Yen"],
    ["JPY", "Yen"],

    // Swiss Franc variations
    ["SWISS FRANC", "Swiss Franc"],
    ["SWITZERLAND FRANC", "Swiss Franc"],
    ["CHF", "Swiss Franc"],

    // Chinese Yuan variations
    ["CHINESE YUAN", "Yuan Renminbi"],
    ["CHINA YUAN", "Yuan Renminbi"],
    ["YUAN RENMINBI", "Yuan Renminbi"],
    ["RENMINBI", "Yuan Renminbi"],
    ["CNY", "Yuan Renminbi"],

    // Indian Rupee variations
    ["INDIAN RUPEE", "Indian Rupee"],
    ["INDIA RUPEE", "Indian Rupee"],
    ["INR", "Indian Rupee"],

    // Malaysian Ringgit variations
    ["MALAYSIAN RINGGIT", "Malaysian Ringgit"],
    ["MALAYSIA RINGGIT", "Malaysian Ringgit"],
    ["MYR", "Malaysian Ringgit"],

    // Thai Baht variations
    ["THAI BAHT", "Baht"],
    ["THAILAND BAHT", "Baht"],
    ["THB", "Baht"],

    // Hong Kong Dollar variations
    ["HONG KONG DOLLAR", "Hong Kong Dollar"],
    ["HK DOLLAR", "Hong Kong Dollar"],
    ["HKD", "Hong Kong Dollar"],

    // New Zealand Dollar variations
    ["NEW ZEALAND DOLLAR", "New Zealand Dollar"],
    ["NZ DOLLAR", "New Zealand Dollar"],
    ["NZD", "New Zealand Dollar"],

    // South Korean Won variations
    ["SOUTH KOREAN WON", "Won"],
    ["KOREAN WON", "Won"],
    ["KRW", "Won"],

    // Norwegian Krone variations
    ["NORWEGIAN KRONE", "Norwegian Krone"],
    ["NORWAY KRONE", "Norwegian Krone"],
    ["NOK", "Norwegian Krone"],

    // Swedish Krona variations
    ["SWEDISH KRONA", "Swedish Krona"],
    ["SWEDEN KRONA", "Swedish Krona"],
    ["SEK", "Swedish Krona"],

    // Danish Krone variations
    ["DANISH KRONE", "Danish Krone"],
    ["DENMARK KRONE", "Danish Krone"],
    ["DKK", "Danish Krone"],
  ]);

  // Add verbose mappings to the main mapping
  verboseMappings.forEach((standardName, verboseName) => {
    currencyMapping.set(verboseName.toUpperCase(), standardName);
  });

  return currencyMapping;
}

/**
 * Gets currency code from currency name
 * @param currencyName - The currency name
 * @returns Currency code (e.g., "SGD", "USD") or null if not found
 */
export function getCurrencyCode(currencyName: string): string | null {
  if (!currencyName || typeof currencyName !== "string") {
    return null;
  }

  // Find the country with matching currency name
  const country = countries.find(
    (country: any) =>
      country.currencyName &&
      country.currencyName.toLowerCase() === currencyName.toLowerCase()
  );

  return country?.currencyCode || null;
}

/**
 * Utility function specifically for API response processing
 * Maps verbose API currency names to standardized currencyName from countries JSON
 */
export function processCurrencyForAPI(apiCurrencyName: string): string {
  if (!apiCurrencyName || typeof apiCurrencyName !== "string") {
    return "Singapore Dollar"; // Default fallback
  }

  // Handle common verbose API currency names to standard currencyName from JSON
  const verboseToStandardMapping: { [key: string]: string } = {
    // Singapore Dollar variations
    "SINGAPORE DOLLAR": "Singapore Dollar",
    "SINGAPORE DOLLARS": "Singapore Dollar",
    SGD: "Singapore Dollar",

    // US Dollar variations
    "UNITED STATES DOLLAR": "US Dollar",
    "UNITED STATES OF AMERICA DOLLAR": "US Dollar",
    "US DOLLARS": "US Dollar",
    "AMERICAN DOLLAR": "US Dollar",
    USD: "US Dollar",

    // Euro variations
    EURO: "Euro",
    EUROS: "Euro",
    "EURO MEMBER COUNTRIES EURO": "Euro",
    "EUROPEAN EURO": "Euro",
    EUR: "Euro",

    // British Pound variations
    "BRITISH POUND": "Pound Sterling",
    "POUND STERLING": "Pound Sterling",
    "UK POUND": "Pound Sterling",
    "UNITED KINGDOM POUND": "Pound Sterling",
    GBP: "Pound Sterling",

    // Australian Dollar variations
    "AUSTRALIAN DOLLAR": "Australian Dollar",
    "AUSTRALIA DOLLAR": "Australian Dollar",
    AUD: "Australian Dollar",

    // Canadian Dollar variations
    "CANADIAN DOLLAR": "Canadian Dollar",
    "CANADA DOLLAR": "Canadian Dollar",
    CAD: "Canadian Dollar",

    // Japanese Yen variations
    "JAPANESE YEN": "Yen",
    "JAPAN YEN": "Yen",
    JPY: "Yen",

    // Swiss Franc variations
    "SWISS FRANC": "Swiss Franc",
    "SWITZERLAND FRANC": "Swiss Franc",
    CHF: "Swiss Franc",

    // Chinese Yuan variations
    "CHINESE YUAN": "Yuan Renminbi",
    "CHINA YUAN": "Yuan Renminbi",
    "YUAN RENMINBI": "Yuan Renminbi",
    RENMINBI: "Yuan Renminbi",
    CNY: "Yuan Renminbi",

    // Indian Rupee variations
    "INDIAN RUPEE": "Indian Rupee",
    "INDIA RUPEE": "Indian Rupee",
    INR: "Indian Rupee",

    // Malaysian Ringgit variations
    "MALAYSIAN RINGGIT": "Malaysian Ringgit",
    "MALAYSIA RINGGIT": "Malaysian Ringgit",
    MYR: "Malaysian Ringgit",

    // Thai Baht variations
    "THAI BAHT": "Baht",
    "THAILAND BAHT": "Baht",
    THB: "Baht",

    // Hong Kong Dollar variations
    "HONG KONG DOLLAR": "Hong Kong Dollar",
    "HK DOLLAR": "Hong Kong Dollar",
    HKD: "Hong Kong Dollar",

    // New Zealand Dollar variations
    "NEW ZEALAND DOLLAR": "New Zealand Dollar",
    "NZ DOLLAR": "New Zealand Dollar",
    NZD: "New Zealand Dollar",

    // South Korean Won variations
    "SOUTH KOREAN WON": "Won",
    "KOREAN WON": "Won",
    KRW: "Won",

    // Norwegian Krone variations
    "NORWEGIAN KRONE": "Norwegian Krone",
    "NORWAY KRONE": "Norwegian Krone",
    NOK: "Norwegian Krone",

    // Swedish Krona variations
    "SWEDISH KRONA": "Swedish Krona",
    "SWEDEN KRONA": "Swedish Krona",
    SEK: "Swedish Krona",

    // Danish Krone variations
    "DANISH KRONE": "Danish Krone",
    "DENMARK KRONE": "Danish Krone",
    DKK: "Danish Krone",

    // Additional currencies based on your JSON
    // Afghan currencies
    "AFGHAN AFGHANI": "Afghani",
    "AFGHANISTAN AFGHANI": "Afghani",
    AFN: "Afghani",

    // Albanian Lek
    "ALBANIAN LEK": "Lek",
    "ALBANIA LEK": "Lek",
    ALL: "Lek",

    // Algerian Dinar
    "ALGERIAN DINAR": "Algerian Dinar",
    "ALGERIA DINAR": "Algerian Dinar",
    DZD: "Algerian Dinar",

    // Argentine Peso
    "ARGENTINE PESO": "Argentine Peso",
    "ARGENTINA PESO": "Argentine Peso",
    ARS: "Argentine Peso",

    // Armenian Dram
    "ARMENIAN DRAM": "Armenian Dram",
    "ARMENIA DRAM": "Armenian Dram",
    AMD: "Armenian Dram",

    // Aruban Florin
    "ARUBAN FLORIN": "Aruban Florin",
    "ARUBA FLORIN": "Aruban Florin",
    AWG: "Aruban Florin",

    // Azerbaijan Manat
    "AZERBAIJAN MANAT": "Azerbaijan Manat",
    "AZERBAIJANI MANAT": "Azerbaijan Manat",
    AZN: "Azerbaijan Manat",

    // Bahamian Dollar
    "BAHAMIAN DOLLAR": "Bahamian Dollar",
    "BAHAMAS DOLLAR": "Bahamian Dollar",
    BSD: "Bahamian Dollar",

    // Bahraini Dinar
    "BAHRAINI DINAR": "Bahraini Dinar",
    "BAHRAIN DINAR": "Bahraini Dinar",
    BHD: "Bahraini Dinar",

    // Bangladeshi Taka
    "BANGLADESHI TAKA": "Taka",
    "BANGLADESH TAKA": "Taka",
    BDT: "Taka",

    // Barbados Dollar
    "BARBADOS DOLLAR": "Barbados Dollar",
    "BARBADIAN DOLLAR": "Barbados Dollar",
    BBD: "Barbados Dollar",

    // Belarusian Ruble
    "BELARUSIAN RUBLE": "Belarusian Ruble",
    "BELARUS RUBLE": "Belarusian Ruble",
    BYN: "Belarusian Ruble",

    // Belize Dollar
    "BELIZE DOLLAR": "Belize Dollar",
    "BELIZEAN DOLLAR": "Belize Dollar",
    BZD: "Belize Dollar",

    // Brazilian Real
    "BRAZILIAN REAL": "Brazilian Real",
    "BRAZIL REAL": "Brazilian Real",
    BRL: "Brazilian Real",

    // Brunei Dollar
    "BRUNEI DOLLAR": "Brunei Dollar",
    "BRUNEIAN DOLLAR": "Brunei Dollar",
    BND: "Brunei Dollar",

    // Bulgarian Lev
    "BULGARIAN LEV": "Bulgarian Lev",
    "BULGARIA LEV": "Bulgarian Lev",
    BGN: "Bulgarian Lev",

    // Chilean Peso
    "CHILEAN PESO": "Chilean Peso",
    "CHILE PESO": "Chilean Peso",
    CLP: "Chilean Peso",

    // Colombian Peso
    "COLOMBIAN PESO": "Colombian Peso",
    "COLOMBIA PESO": "Colombian Peso",
    COP: "Colombian Peso",

    // Costa Rican Colon
    "COSTA RICAN COLON": "Costa Rican Colon",
    "COSTA RICA COLON": "Costa Rican Colon",
    CRC: "Costa Rican Colon",

    // Croatian Kuna
    "CROATIAN KUNA": "Kuna",
    "CROATIA KUNA": "Kuna",
    HRK: "Kuna",

    // Czech Koruna
    "CZECH KORUNA": "Czech Koruna",
    "CZECH REPUBLIC KORUNA": "Czech Koruna",
    CZK: "Czech Koruna",

    // Egyptian Pound
    "EGYPTIAN POUND": "Egyptian Pound",
    "EGYPT POUND": "Egyptian Pound",
    EGP: "Egyptian Pound",

    // Ethiopian Birr
    "ETHIOPIAN BIRR": "Ethiopian Birr",
    "ETHIOPIA BIRR": "Ethiopian Birr",
    ETB: "Ethiopian Birr",

    // Fiji Dollar
    "FIJI DOLLAR": "Fiji Dollar",
    "FIJIAN DOLLAR": "Fiji Dollar",
    FJD: "Fiji Dollar",

    // Ghanaian Cedi
    "GHANAIAN CEDI": "Ghana Cedi",
    "GHANA CEDI": "Ghana Cedi",
    GHS: "Ghana Cedi",

    // Guatemalan Quetzal
    "GUATEMALAN QUETZAL": "Quetzal",
    "GUATEMALA QUETZAL": "Quetzal",
    GTQ: "Quetzal",

    // Hungarian Forint
    "HUNGARIAN FORINT": "Forint",
    "HUNGARY FORINT": "Forint",
    HUF: "Forint",

    // Icelandic Krona
    "ICELANDIC KRONA": "Iceland Krona",
    "ICELAND KRONA": "Iceland Krona",
    ISK: "Iceland Krona",

    // Indonesian Rupiah
    "INDONESIAN RUPIAH": "Rupiah",
    "INDONESIA RUPIAH": "Rupiah",
    IDR: "Rupiah",

    // Iranian Rial
    "IRANIAN RIAL": "Iranian Rial",
    "IRAN RIAL": "Iranian Rial",
    IRR: "Iranian Rial",

    // Israeli Shekel
    "ISRAELI SHEKEL": "New Israeli Sheqel",
    "ISRAEL SHEKEL": "New Israeli Sheqel",
    "NEW ISRAELI SHEQEL": "New Israeli Sheqel",
    ILS: "New Israeli Sheqel",

    // Jamaican Dollar
    "JAMAICAN DOLLAR": "Jamaican Dollar",
    "JAMAICA DOLLAR": "Jamaican Dollar",
    JMD: "Jamaican Dollar",

    // Jordanian Dinar
    "JORDANIAN DINAR": "Jordanian Dinar",
    "JORDAN DINAR": "Jordanian Dinar",
    JOD: "Jordanian Dinar",

    // Kazakhstani Tenge
    "KAZAKHSTANI TENGE": "Tenge",
    "KAZAKHSTAN TENGE": "Tenge",
    KZT: "Tenge",

    // Kenyan Shilling
    "KENYAN SHILLING": "Kenyan Shilling",
    "KENYA SHILLING": "Kenyan Shilling",
    KES: "Kenyan Shilling",

    // Kuwaiti Dinar
    "KUWAITI DINAR": "Kuwaiti Dinar",
    "KUWAIT DINAR": "Kuwaiti Dinar",
    KWD: "Kuwaiti Dinar",

    // Lebanese Pound
    "LEBANESE POUND": "Lebanese Pound",
    "LEBANON POUND": "Lebanese Pound",
    LBP: "Lebanese Pound",

    // Mexican Peso
    "MEXICAN PESO": "Mexican Peso",
    "MEXICO PESO": "Mexican Peso",
    MXN: "Mexican Peso",

    // Moroccan Dirham
    "MOROCCAN DIRHAM": "Moroccan Dirham",
    "MOROCCO DIRHAM": "Moroccan Dirham",
    MAD: "Moroccan Dirham",

    // Nigerian Naira
    "NIGERIAN NAIRA": "Naira",
    "NIGERIA NAIRA": "Naira",
    NGN: "Naira",

    // Omani Rial
    "OMANI RIAL": "Rial Omani",
    "OMAN RIAL": "Rial Omani",
    OMR: "Rial Omani",

    // Pakistani Rupee
    "PAKISTANI RUPEE": "Pakistan Rupee",
    "PAKISTAN RUPEE": "Pakistan Rupee",
    PKR: "Pakistan Rupee",

    // Philippine Peso
    "PHILIPPINE PESO": "Philippine Peso",
    "PHILIPPINES PESO": "Philippine Peso",
    PHP: "Philippine Peso",

    // Polish Zloty
    "POLISH ZLOTY": "Zloty",
    "POLAND ZLOTY": "Zloty",
    PLN: "Zloty",

    // Qatari Rial
    "QATARI RIAL": "Qatari Rial",
    "QATAR RIAL": "Qatari Rial",
    QAR: "Qatari Rial",

    // Romanian Leu
    "ROMANIAN LEU": "Romanian Leu",
    "ROMANIA LEU": "Romanian Leu",
    RON: "Romanian Leu",

    // Russian Ruble
    "RUSSIAN RUBLE": "Russian Ruble",
    "RUSSIA RUBLE": "Russian Ruble",
    RUB: "Russian Ruble",

    // Saudi Riyal
    "SAUDI RIYAL": "Saudi Riyal",
    "SAUDI ARABIA RIYAL": "Saudi Riyal",
    SAR: "Saudi Riyal",

    // South African Rand
    "SOUTH AFRICAN RAND": "Rand",
    "SOUTH AFRICA RAND": "Rand",
    ZAR: "Rand",

    // Sri Lankan Rupee
    "SRI LANKAN RUPEE": "Sri Lanka Rupee",
    "SRI LANKA RUPEE": "Sri Lanka Rupee",
    LKR: "Sri Lanka Rupee",

    // Turkish Lira
    "TURKISH LIRA": "Turkish Lira",
    "TURKEY LIRA": "Turkish Lira",
    TRY: "Turkish Lira",

    // Ukrainian Hryvnia
    "UKRAINIAN HRYVNIA": "Hryvnia",
    "UKRAINE HRYVNIA": "Hryvnia",
    UAH: "Hryvnia",

    // UAE Dirham
    "UAE DIRHAM": "UAE Dirham",
    "UNITED ARAB EMIRATES DIRHAM": "UAE Dirham",
    AED: "UAE Dirham",

    // Vietnamese Dong
    "VIETNAMESE DONG": "Dong",
    "VIETNAM DONG": "Dong",
    VND: "Dong",

    // Zambian Kwacha
    "ZAMBIAN KWACHA": "Zambian Kwacha",
    "ZAMBIA KWACHA": "Zambian Kwacha",
    ZMW: "Zambian Kwacha",
  };

  // Normalize the input and try direct mapping
  const normalizedInput = apiCurrencyName.toUpperCase().trim();
  const directMapping = verboseToStandardMapping[normalizedInput];

  if (directMapping) {
    return directMapping;
  }

  // Try to find a match in countries JSON by currency code or currency name
  const matchingCountry = countries.find((country: any) => {
    if (!country.currencyName || !country.currencyCode) return false;

    const currencyCodeMatch =
      country.currencyCode.toUpperCase() === normalizedInput;
    const currencyNameMatch =
      country.currencyName.toUpperCase() === normalizedInput;

    return currencyCodeMatch || currencyNameMatch;
  });

  if (matchingCountry) {
    return matchingCountry.currencyName;
  }

  // If no mapping found, return the original value or default
  return apiCurrencyName || "Singapore Dollar";
}
