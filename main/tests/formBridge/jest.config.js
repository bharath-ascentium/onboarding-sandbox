// Runs on its own because the main Jest setup needs a package that isn't installed
module.exports = {
  rootDir: "../../..",
  testEnvironment: "node",
  testMatch: ["<rootDir>/main/tests/formBridge/**/*.test.{ts,tsx}"],
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/$1",
    // Jest can't load the package's ES module build
    "^@incorp-inc/commons-package$":
      "<rootDir>/node_modules/@incorp-inc/commons-package/dist/index.cjs",
  },
  transform: { "^.+\\.tsx?$": ["ts-jest", { tsconfig: "tsconfig.json" }] },
};
