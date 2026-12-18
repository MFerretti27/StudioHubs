// Run with: node scripts/test-settings-auth.cjs
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "Web/configuration.html"), "utf8");
const start = html.indexOf("      async function userId()");
const end = html.indexOf("      function setStatus(", start);
assert.ok(start >= 0 && end > start, "settings authentication helpers must exist");
const context = { window: {}, encodeURIComponent };
vm.createContext(context);
vm.runInContext(html.slice(start, end), context);

async function main() {
  context.window.ApiClient = {
    accessToken: () => 'token+with"characters',
    setRequestHeaders: headers => { headers.Authorization = "client-auth"; },
    getCurrentUserId: () => "admin-id",
    getCurrentUser: () => { throw new Error("unnecessary user request"); }
  };
  let headers = await context.headers(true);
  assert.equal(headers.Authorization, "client-auth");
  assert.equal(headers["X-Emby-UserId"], "admin-id");
  assert.equal(headers["Content-Type"], "application/json");
  assert.equal(headers["X-Emby-Token"], undefined);

  context.window.ApiClient = {
    _serverInfo: { AccessToken: "server-token", UserId: "server-user" },
    accessToken() { return this._serverInfo.AccessToken; },
    setRequestHeaders(headers) { headers.Authorization = `MediaBrowser Token="${this._serverInfo.AccessToken}"`; }
  };
  headers = await context.headers();
  assert.equal(headers.Authorization, 'MediaBrowser Token="server-token"');
  assert.equal(headers["X-Emby-UserId"], "server-user");

  context.window.ApiClient = {
    accessToken: () => "token",
    setRequestHeaders: headers => { headers.Authorization = "client-auth"; },
    getCurrentUser: async () => ({ Id: "fallback-user" })
  };
  headers = await context.headers();
  assert.equal(headers["X-Emby-UserId"], "fallback-user");

  context.window.ApiClient = {};
  await assert.rejects(context.headers(), /sign in again/i);
  context.window.ApiClient = { accessToken: () => "token", setRequestHeaders() {} };
  await assert.rejects(context.headers(), /authorization header/i);
  assert.match(context.getApiFailureMessage(401, ""), /authenticate/i);
  assert.match(context.getApiFailureMessage(403, ""), /administrator/i);
  assert.equal(context.getApiFailureMessage(400, '{"error":"Invalid position"}'), "Invalid position");
  console.log("Settings authentication tests passed.");
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
