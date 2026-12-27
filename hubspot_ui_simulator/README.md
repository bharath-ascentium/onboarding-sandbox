# HubSpot simulator

Opens the onboarding form on your own machine, without HubSpot, Azure or email.
Use test details only.

## Run it

1. First time only: create `.env.local` in the `onboarding-application` folder. Generate each secret with `openssl rand -hex 32`.

   ```
   APP_MODE=local
   ENCRYPT_TOKEN=<random value>
   ENCRYPT_KEY=<another random value>
   ```

2. Start the app and the simulator together (needs Node 22.13 or newer):

   ```
   npm run dev:local
   ```

3. Open http://localhost:4000, fill in the four boxes and click **Send Onboarding Form**.
4. Click **Open form**, accept the welcome page and type the client email.

## Try the form bridge

The bridge lets the future chat widget read and fill the form. `npm run dev:local` switches it on.

1. On http://localhost:4000, tick **Perform Prelim KYC**, send the form and open it.
2. Accept the welcome page and type the client email. The terminal shows `[BRIDGE ...] READY`.
3. In the browser console (F12), run `bridgeDemo()`. It fills the form with made-up values, two of them wrong on purpose.
4. Watch the `[BRIDGE ...]` lines in the terminal. They show field names and outcomes, never answers.

Run the automated checks with `npm run test:bridge`.

## Files

- `index.html`: the page you fill in
- `server.mjs`: creates the record, then the link
- `start_local.mjs`: starts the app and the simulator
- `../main/services/local/`: the local database and memory store used by the app

## Good to know

- Answers are saved in `.local_data/onboarding.sqlite`. Stop the app and delete the `.local_data` folder to start fresh.
- If you change `ENCRYPT_TOKEN` or `ENCRYPT_KEY`, old links and saved answers can't be read any more.
- File uploads, ACRA lookup and industry (SSIC) codes don't work in local mode yet.
- Local mode refuses to run in production.
