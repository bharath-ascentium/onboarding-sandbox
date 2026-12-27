/**
 * HubSpot simulator, for local use only.
 * Does what hubspot-ui-extension does when staff click "Send Onboarding Form",
 * without HubSpot, Azure or email:
 *   1. creates the client's record  (create-comos-function.js)
 *   2. makes the form link          (welcome-email-function.js)
 */
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";

const PORT = 4000;
const APP_URL = "http://localhost:3000";
const PAGE_FILE = new URL("./index.html", import.meta.url);

// Same values HubSpot sends when "Perform Prelim KYC" is ticked or unticked
const PRELIM_KYC_TYPE = "prelim_kyc_welcome_email";
const ONBOARDING_TYPE = "onboarding_notstarted_welcome_email";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_BODY_BYTES = 10_000;

class UserError extends Error {}

function readForm(input) {
  const text = (key) => String(input?.[key] ?? "").trim();
  const form = {
    clientName: text("clientName"),
    clientEmail: text("clientEmail"),
    companyName: text("companyName"),
    // The app compares this with a lower-cased value
    dealOwnerEmail: text("dealOwnerEmail").toLowerCase(),
  };

  if (Object.values(form).some((value) => !value)) {
    throw new UserError("Please fill in all four boxes.");
  }
  if (
    !EMAIL_PATTERN.test(form.clientEmail) ||
    !EMAIL_PATTERN.test(form.dealOwnerEmail)
  ) {
    throw new UserError("Please enter valid email addresses.");
  }
  // The app decides who is filling in the form from the email they type
  if (form.clientEmail.toLowerCase() === form.dealOwnerEmail) {
    throw new UserError("Client and deal owner emails must be different.");
  }
  return form;
}

async function callApp(path, body) {
  let response;
  try {
    response = await fetch(`${APP_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new UserError(
      "The onboarding app isn't running on port 3000. Start both with: npm run dev:local"
    );
  }

  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    const reason = result?.message ?? result?.error ?? response.status;
    throw new UserError(`The onboarding app returned an error: ${reason}`);
  }
  return result;
}

async function startOnboarding(input) {
  const form = readForm(input);
  const onboardingType = input.prelimKyc ? PRELIM_KYC_TYPE : ONBOARDING_TYPE;
  const dealId = String(Date.now());
  const now = new Date().toISOString();

  // Record first, so the link never points to a form that doesn't exist
  await callApp("/api/v1/form-data", {
    instanceId: dealId,
    jurisdiction: "sg",
    workflowVersion: 1,
    status: onboardingType,
    onboardingType,
    emailId: form.clientEmail,
    agentEmail: form.clientEmail,
    userName: form.clientName,
    dealName: form.companyName,
    cssic: "",
  });

  const token = await callApp("/api/v1/encrypt", {
    stage: "qualifiedtobuy",
    hsDealId: dealId,
    createdAt: now,
    updatedAt: now,
    dealName: form.companyName,
    email: form.clientEmail,
    name: form.clientName,
    cssic: [],
    nomineeDirector: null,
    onboardingType,
    dealOwnerEmail: form.dealOwnerEmail,
  });

  return {
    dealId,
    formUrl: `${APP_URL}/sg/pre-deal-closing/agent-info?k=${encodeURIComponent(token)}`,
  };
}

async function readJson(request) {
  let body = "";
  for await (const chunk of request) {
    body += chunk;
    if (body.length > MAX_BODY_BYTES) throw new UserError("Request too large.");
  }
  try {
    return JSON.parse(body);
  } catch {
    throw new UserError("Invalid request.");
  }
}

function sendJson(response, status, body) {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body));
}

const server = createServer(async (request, response) => {
  try {
    if (request.method === "GET" && request.url === "/") {
      const page = await readFile(PAGE_FILE);
      response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      response.end(page);
    } else if (request.method === "POST" && request.url === "/api/start") {
      // Requiring JSON stops other websites from posting here silently
      if (!request.headers["content-type"]?.startsWith("application/json")) {
        throw new UserError("Invalid request.");
      }
      sendJson(response, 200, await startOnboarding(await readJson(request)));
    } else {
      sendJson(response, 404, { error: "Not found" });
    }
  } catch (error) {
    if (!(error instanceof UserError)) console.error(error);
    const isUserError = error instanceof UserError;
    sendJson(response, isUserError ? 400 : 500, {
      error: isUserError ? error.message : "Something went wrong.",
    });
  }
});

server.on("error", (error) => {
  console.error(
    error.code === "EADDRINUSE"
      ? `Port ${PORT} is already in use. Is the simulator already running?`
      : error
  );
  process.exit(1);
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`HubSpot simulator: http://localhost:${PORT}`);
});
