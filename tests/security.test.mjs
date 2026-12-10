import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const source = readFileSync(new URL("../shared/security.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const security = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`);

test("produção só aceita base https", () => {
  assert.equal(
    security.resolveApiBase("http://dl-backend-je3n.onrender.com/api/v1", true),
    "https://dl-backend-je3n.onrender.com/api/v1",
  );
  assert.equal(
    security.resolveApiBase("https://staging.example.com/api/v1", true),
    "https://staging.example.com/api/v1",
  );
  assert.equal(security.resolveApiBase("http://localhost:8080/api/v1", false), "http://localhost:8080/api/v1");
  assert.equal(
    security.resolveApiBase("http://localhost:8080/api/v1", true),
    "https://dl-backend-je3n.onrender.com/api/v1",
  );
  assert.equal(
    security.resolveApiBase("https://user:secret@example.com/api", true),
    "https://dl-backend-je3n.onrender.com/api/v1",
  );
});

test("caminho da API permanece relativo", () => {
  assert.equal(security.safeApiPath("/auth/login"), "/auth/login");
  assert.equal(security.safeApiPath("/admin/media/upload?folder=home"), "/admin/media/upload?folder=home");
  assert.throws(() => security.safeApiPath("auth/login"));
  assert.throws(() => security.safeApiPath("//evil.example/me"));
  assert.throws(() => security.safeApiPath("https://evil.example/me"));
});

test("retorno depois do login não sai do site", () => {
  assert.equal(security.safeReturnPath("/cart"), "/cart");
  assert.equal(security.safeReturnPath("/checkout?step=1"), "/checkout?step=1");
  assert.equal(security.safeReturnPath("https://evil.example"), "/");
  assert.equal(security.safeReturnPath("//evil.example"), "/");
  assert.equal(security.safeReturnPath("/\\evil"), "/");
  assert.equal(security.safeReturnPath("/%2F%2Fevil.example"), "/");
  assert.equal(security.safeReturnPath("/account?next=/admin"), "/");
});

test("link externo só segue em https", () => {
  assert.equal(security.safeLink("/house"), "/house");
  assert.equal(security.safeLink("javascript:alert(1)"), "");
  assert.equal(security.safeLink("http://example.com"), "");
  assert.equal(security.safeHttps("https://example.com/boleto"), "https://example.com/boleto");
  assert.equal(security.safeHttps("javascript:alert(1)"), "");
});

test("pagamento não leva dado de cartão", () => {
  const body = security.paymentBody("card");
  assert.deepEqual(body, { method: "card" });
  assert.equal("number" in body, false);
  assert.equal("code" in body, false);
  assert.deepEqual(security.paymentBody("senha"), { method: "" });
});

test("cabeçalhos cobrem o frame e a API", () => {
  const policy = security.contentSecurityPolicy("https://dl-backend-je3n.onrender.com/api/v1");
  assert.match(policy, /frame-ancestors 'none'/);
  assert.match(policy, /https:\/\/viacep\.com\.br/);
  assert.match(policy, /https:\/\/dl-backend-je3n\.onrender\.com/);
  assert.match(policy, /https:\/\/accounts\.google\.com/);
  assert.equal(policy.includes("unsafe-eval"), false);
  const headers = Object.fromEntries(security.securityHeaders("https://dl-backend-je3n.onrender.com/api/v1").map((item) => [item.key, item.value]));
  assert.equal(headers["X-Content-Type-Options"], "nosniff");
  assert.equal(headers["X-Frame-Options"], "DENY");
  assert.match(headers["Strict-Transport-Security"], /max-age=31536000/);
  assert.match(headers["Referrer-Policy"], /strict-origin-when-cross-origin/);
});

test("texto, pasta e rede", () => {
  assert.equal(security.boundText("  abcdef  ", 3), "abc");
  assert.equal(security.safeMediaFolder("../etc"), "home");
  assert.equal(security.safeMediaFolder("home"), "home");
  assert.equal(security.networkMessage(true, "outro"), "Sem conexão. Verifique a rede.");
  assert.equal(security.networkMessage(false, "outro"), "outro");
});
