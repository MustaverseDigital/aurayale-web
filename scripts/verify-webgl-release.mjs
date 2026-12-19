#!/usr/bin/env node
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { get as httpGet } from "node:http";
import { get as httpsGet } from "node:https";
import { setTimeout as delay } from "node:timers/promises";
import { brotliDecompressSync } from "node:zlib";
import { auditUnityTextures } from "./audit-unity-textures.mjs";

const [site, waitFlag, ...extra] = process.argv.slice(2);
if (!site || (waitFlag && waitFlag !== "--wait") || extra.length) {
  throw new Error("Usage: node scripts/verify-webgl-release.mjs <site URL> [--wait]");
}
const baseUrl = new URL(site);
const localJson = async (pathname) => JSON.parse(await readFile(new URL(`../${pathname}`, import.meta.url), "utf8"));
const request = (pathname, method = "GET") => fetch(new URL(pathname, baseUrl), {
  method,
  redirect: "manual",
  signal: AbortSignal.timeout(30_000),
});

async function remoteJson(pathname) {
  const response = await request(pathname);
  assert.equal(response.status, 200, `Expected 200 at ${pathname}`);
  return { body: await response.json(), cache: response.headers.get("cache-control") || "" };
}

async function verifyPlayer(root, buildId, mobile) {
  const directory = `${root}/${buildId}`;
  const filename = "Build.data.unityweb";
  const manifestPath = `${directory}/manifest.json`;
  const local = await localJson(`public${manifestPath}`);
  const remote = await remoteJson(manifestPath);
  assert.deepEqual(remote.body, local, `Manifest mismatch at ${manifestPath}`);

  const url = new URL(`${directory}/${filename}`, baseUrl);
  if (!mobile) {
    const response = await request(url.pathname, "HEAD");
    assert.equal(response.status, 200, `Expected 200 at ${url.pathname}`);
    assert.equal(response.headers.get("content-encoding"), "br", `Expected Brotli at ${url.pathname}`);
    assert.match(response.headers.get("cache-control") || "", /\bimmutable\b/, url.pathname);
    return;
  }

  // Use the raw response so its SHA-256 can be compared to the encoded file manifest.
  const get = url.protocol === "https:" ? httpsGet : httpGet;
  const response = await new Promise((resolve, reject) => {
    get(url, { headers: { "Accept-Encoding": "br" }, signal: AbortSignal.timeout(120_000) }, resolve).on("error", reject);
  });
  const chunks = [];
  try {
    assert.equal(response.statusCode, 200, `Expected 200 at ${url.pathname}`);
    assert.equal(response.headers["content-encoding"], "br", `Expected Brotli at ${url.pathname}`);
    assert.match(response.headers["cache-control"] || "", /\bimmutable\b/, url.pathname);
    for await (const chunk of response) chunks.push(chunk);
  } finally {
    response.destroy();
  }
  const bytes = Buffer.concat(chunks);
  const expected = local.files[filename];
  assert.equal(bytes.length, expected.bytes, `Size mismatch at ${url.pathname}`);
  assert.equal(createHash("sha256").update(bytes).digest("hex"), expected.sha256, `SHA-256 mismatch at ${url.pathname}`);
  const audit = auditUnityTextures(brotliDecompressSync(bytes), { mobile: true });
  console.log(`${directory}: ${audit.astcCount} ASTC textures, no DXT/BC, ${audit.oversizedCount} over limit`);
  if (audit.allowedOversize.length > 0) {
    console.log(`Allowed above 1024: ${audit.allowedOversize.join(", ")}`);
  }
}

const { accountEnabled } = await localJson("webgl-release.json");
const roots = ["/Build", "/ExhibitionBuild"];
const versions = await Promise.all(roots.map((root) => localJson(`public${root}/version.json`)));
const deadline = Date.now() + (waitFlag ? 12 * 60_000 : 0);
for (;;) {
  try {
    for (const [index, root] of roots.entries()) {
      const pathname = `${root}/version.json`;
      const remote = await remoteJson(pathname);
      assert.deepEqual(remote.body, versions[index], `Version mismatch at ${pathname}`);
      assert.match(remote.cache, /\bno-store\b/, pathname);
    }
    const battle = await request("/battle", "HEAD");
    assert.equal(battle.status, accountEnabled ? 200 : 307, "Unexpected /battle status");
    if (!accountEnabled) assert.equal(battle.headers.get("location"), "/exhibition");
    const exhibition = await request("/exhibition", "HEAD");
    assert.equal(exhibition.status, 200, "Expected /exhibition to be available");
    break;
  } catch (error) {
    if (Date.now() >= deadline) throw error;
    console.log(`Waiting for ${baseUrl.origin}: ${error.message.split("\n")[0]}`);
    await delay(15_000);
  }
}

for (const [index, root] of roots.entries()) {
  const { desktop, mobileAstc } = versions[index].variants;
  await verifyPlayer(root, desktop.buildId, false);
  await verifyPlayer(root, mobileAstc.buildId, true);
  console.log(`${root}: desktop=${desktop.buildId}, mobileAstc=${mobileAstc.buildId}`);
}
