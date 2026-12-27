import { POST } from "@/app/api/v1/bridge-log/route";

const send = (body: unknown) =>
  POST(new Request("http://localhost/", { method: "POST", body: JSON.stringify(body) }));

describe("bridge log", () => {
  const mode = process.env.APP_MODE;
  let log: jest.SpyInstance;
  beforeEach(() => {
    log = jest.spyOn(console, "log").mockImplementation(() => undefined);
  });
  afterEach(() => {
    log.mockRestore();
    if (mode === undefined) delete process.env.APP_MODE;
    else process.env.APP_MODE = mode;
  });

  it("doesn't exist outside local mode", async () => {
    delete process.env.APP_MODE;
    expect((await send({ event: "OK" })).status).toBe(404);
    expect(log).not.toHaveBeenCalled();
  });

  it("prints one line and can't be tricked into more", async () => {
    process.env.APP_MODE = "local";
    expect((await send({ event: "OK", detail: "a\nb" })).status).toBe(204);
    expect(log).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0][0]).toMatch(/\[BRIDGE .*OK.*a b$/);
  });
});
