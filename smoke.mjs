import { fixture } from "./supabase/browser-fixture.mjs";
import { chromium } from "playwright";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
import { createServer } from "vite";
process.env.VITE_SUPABASE_URL = "https://omni-test.supabase.invalid";
process.env.VITE_SUPABASE_ANON_KEY = "test-public-key";
const server = await createServer({
  server: { host: "127.0.0.1", port: 5192, strictPort: true },
});
await server.listen();
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({
    viewport: { width: 1440, height: 990 },
    deviceScaleFactor: 0.6,
  });
  p.setDefaultTimeout(15000);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e);
  });
  await fixture(p);
  await p.goto("http://127.0.0.1:5192");
  if (
    !(await p.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .some((x) => x.name.includes("omni-test.supabase.invalid")),
    ))
  ) {
    await p.waitForFunction(() =>
      performance
        .getEntriesByType("resource")
        .some((x) => x.name.includes("omni-test.supabase.invalid")),
    );
  }
  const click = (t) => p.getByText(t, { exact: true }).first().click();
  const close = () => p.keyboard.press("Escape");
  await p.waitForSelector("h1");
  await p.waitForTimeout(1200);
  await p.screenshot({ path: tmpdir() + "/omni.jpg" });
  await p.keyboard.press("Control+k");
  await p.locator("dialog input").fill("tic tac");
  await p.keyboard.press("Enter");
  await p.getByLabel("Cell 1", { exact: true }).click();
  await p.getByText("O", { exact: true }).waitFor();
  await close();
  await click("Neon Snake");
  await click("Start");
  await p.waitForTimeout(1650);
  await p.getByText(/Game over/).waitFor();
  await close();
  await click("Reaction Time");
  await click("Click to start");
  await click("Wait for green…");
  await close();
  await click("Blogs");
  await click("Write a post");
  await click("Create an account");
  const credentials = async (email) => {
    await p.locator("[name=email]").fill(email);
    await p.locator("[name=password]").fill("example-only");
  };
  await credentials("member@example.invalid");
  await p.getByRole("button", { name: "Create account", exact: true }).click();
  await p.getByText(/Check your inbox/).waitFor();
  await credentials("member@example.invalid");
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.waitForSelector("dialog", { state: "detached" });
  await click("Write a post");
  for (const [name, value] of Object.entries({
    title: "Test post",
    category: "Sample",
    body: "Hello",
  }))
    await p.locator("[name=" + name + "]").fill(value);
  await click("Submit for approval");
  await p.getByText("Submitted for approval").waitFor();
  await close();
  assert.equal(await p.getByText("Test post").count(), 0);
  await p.locator("a.admin").click();
  await p.getByText(/does not have administrator/).waitFor();
  await click("Sign out");
  await credentials("admin@example.invalid");
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.getByRole("button", { name: "Pending" }).click();
  await click("Approve");
  await p.getByText("Nothing here yet.").waitFor();
  await click("Blogs");
  await p.reload();
  await click("Test post");
  await close();
  await click("Cinema");
  await click("Big Buck Bunny");
  await click("Lights off");
  await p.waitForSelector("dialog.dim iframe");
  await click("Report broken link");
  const draft = await p
    .getByRole("link", { name: "Review draft" })
    .getAttribute("href");
  assert.ok(
    draft.startsWith("https://github.com/sehansameera/OmniHub/issues/new?"),
  );
  await click("Add to watchlist");
  await p.getByText("Remove from watchlist").waitFor();
  await close();
  await p.getByRole("button", { name: /My list/ }).click();
  await p.waitForSelector("dialog.drawer .saved-row");
  await close();
  await click("Watchlist");
  assert.equal(await p.locator("article").count(), 1);
  await click("Continue Watching");
  assert.equal(await p.locator("article").count(), 1);
  await click("Tools");
  await click("QR & Prompts");
  await p.waitForSelector("dialog img");
  await close();
  await p.locator(".logo").click();
  await p.setViewportSize({ width: 390, height: 900 });
  await p.waitForTimeout(850);
  await p.screenshot({ path: tmpdir() + "/omni-m.jpg" });
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  assert.equal(await p.locator(".dust").isVisible(), false);
  await p.setViewportSize({ width: 1440, height: 990 });
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.reload();
  await p.waitForSelector(".media");
  await p.locator(".media").first().hover();
  assert.equal(await p.locator("[data-tilt=on],.shutter").count(), 0);
  assert.equal(await p.locator(".dust").isVisible(), false);
  assert.deepEqual(errors, []);
  console.log("Passed");
} finally {
  await browser.close();
  await server.close();
}
