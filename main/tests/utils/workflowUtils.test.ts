import { extractFlatFormData } from "@/main/utils/workflowUtils";

describe("workflowUtils", () => {
  describe("extractFlatFormData", () => {
    test("should handle null or undefined input", () => {
      expect(extractFlatFormData(null)).toEqual({});
      expect(extractFlatFormData(undefined)).toEqual({});
    });

    test("should handle non-object input", () => {
      expect(extractFlatFormData("string")).toEqual("string");
      expect(extractFlatFormData(123)).toEqual(123);
    });

    test("should return formValues if present", () => {
      const input = {
        formValues: { name: "Test", email: "test@example.com" },
      };
      expect(extractFlatFormData(input)).toEqual({
        name: "Test",
        email: "test@example.com",
      });
    });

    test("should return the input if no steps property and not formValues", () => {
      const input = { name: "Test", email: "test@example.com" };
      expect(extractFlatFormData(input)).toEqual(input);
    });

    test("should extract basic form fields from structured data", () => {
      const input = {
        steps: [
          {
            screens: [
              {
                formFields: [
                  { id: "name", value: "Company Inc." },
                  { id: "email", value: "contact@company.com" },
                ],
              },
            ],
          },
        ],
      };
      expect(extractFlatFormData(input)).toEqual({
        name: "Company Inc.",
        email: "contact@company.com",
      });
    });

    test("should extract textArray fields with alternatives", () => {
      const input = {
        steps: [
          {
            screens: [
              {
                formFields: [
                  {
                    id: "companyName",
                    type: "textArray",
                    value: "Main Company",
                    companyNameAlternative1: "Company Alt 1",
                    companyNameAlternative2: "Company Alt 2",
                  },
                ],
              },
            ],
          },
        ],
      };
      expect(extractFlatFormData(input)).toEqual({
        companyName: "Main Company",
        companyNameAlternative1: "Company Alt 1",
        companyNameAlternative2: "Company Alt 2",
      });
    });

    test("should extract conditional fields", () => {
      const input = {
        steps: [
          {
            screens: [
              {
                formFields: [
                  {
                    id: "hasAdditionalInfo",
                    type: "conditional",
                    value: true,
                    fields: [
                      {
                        id: "additionalInfo",
                        value: "Some additional information",
                      },
                      { id: "extraNote", value: "Extra note" },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      };
      expect(extractFlatFormData(input)).toEqual({
        hasAdditionalInfo: true,
        additionalInfo: "Some additional information",
        extraNote: "Extra note",
      });
    });

    test("should extract array fields", () => {
      const shareholders = [
        { name: "John Doe", shares: 100 },
        { name: "Jane Smith", shares: 200 },
      ];
      const input = {
        steps: [
          {
            screens: [
              {
                formFields: [
                  {
                    id: "shareholders",
                    type: "array",
                    items: shareholders,
                  },
                ],
              },
            ],
          },
        ],
      };
      expect(extractFlatFormData(input)).toEqual({
        shareholders: shareholders,
      });
    });

    test("should handle multiple steps and screens", () => {
      const input = {
        steps: [
          {
            screens: [
              {
                formFields: [{ id: "step1Screen1Field1", value: "Value 1" }],
              },
              {
                formFields: [{ id: "step1Screen2Field1", value: "Value 2" }],
              },
            ],
          },
          {
            screens: [
              {
                formFields: [{ id: "step2Screen1Field1", value: "Value 3" }],
              },
            ],
          },
        ],
      };
      expect(extractFlatFormData(input)).toEqual({
        step1Screen1Field1: "Value 1",
        step1Screen2Field1: "Value 2",
        step2Screen1Field1: "Value 3",
      });
    });

    test("should handle a complex mixed input scenario", () => {
      const input = {
        steps: [
          {
            screens: [
              {
                formFields: [
                  { id: "companyName", value: "Acme Corporation" },
                  {
                    id: "companyType",
                    type: "conditional",
                    value: "LLC",
                    fields: [{ id: "llcTaxOption", value: "S-Corp" }],
                  },
                ],
              },
            ],
          },
          {
            screens: [
              {
                formFields: [
                  {
                    id: "directors",
                    type: "array",
                    items: [
                      { name: "John Director", position: "CEO" },
                      { name: "Jane Director", position: "CFO" },
                    ],
                  },
                  {
                    id: "businessName",
                    type: "textArray",
                    value: "Acme",
                    businessNameAlternative1: "Acme Corp",
                    businessNameAlternative2: "Acme LLC",
                  },
                ],
              },
            ],
          },
        ],
      };

      expect(extractFlatFormData(input)).toEqual({
        companyName: "Acme Corporation",
        companyType: "LLC",
        llcTaxOption: "S-Corp",
        directors: [
          { name: "John Director", position: "CEO" },
          { name: "Jane Director", position: "CFO" },
        ],
        businessName: "Acme",
        businessNameAlternative1: "Acme Corp",
        businessNameAlternative2: "Acme LLC",
      });
    });

    test("should handle missing sub-properties gracefully", () => {
      const input = {
        steps: [
          {
            // Missing screens property
          },
          {
            screens: [
              {
                // Missing formFields property
              },
              {
                formFields: [
                  // Field without id
                  { value: "Test" },
                  // Field without value
                  { id: "emptyField" },
                ],
              },
            ],
          },
        ],
      };
      expect(extractFlatFormData(input)).toEqual({});
    });
  });
});
