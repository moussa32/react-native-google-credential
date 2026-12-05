import { test, expect } from "@playwright/test";
for (const provider of ["supabase", "clerk", "firebase"])
  test(
    provider + " explicit sign-in with no prior Google session",
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.route("https://accounts.google.com/gsi/client", (route) =>
        route.fulfill({
          contentType: "application/javascript",
          body: 'window.google={accounts:{id:{initialize:function(c){window.gsiConfig=c},prompt:function(){throw new Error("Unexpected One Tap")},renderButton:function(el,b){var btn=document.createElement("button");btn.textContent="Sign in with Google";btn.onclick=function(){b.click_listener();window.gsiConfig.callback({credential:"header.e30.signature"})};el.append(btn)},cancel:function(){},disableAutoSelect:function(){}}}};',
        }),
      );
      await page.goto("/?provider=" + provider);
      await expect(
        page.getByRole("button", { name: "Sign in with Google" }),
      ).toBeVisible();
      await page.getByRole("button", { name: "Sign in with Google" }).focus();
      await page.keyboard.press("Enter");
      await expect(page.locator("#result")).toContainText(
        "header.e30.signature",
      );
      expect(errors).toEqual([]);
      expect(
        await page.evaluate(() => ({
          itp: (window as any).gsiConfig.itp_support,
          nonce: (window as any).gsiConfig.nonce?.length,
        })),
      ).toEqual({ itp: true, nonce: 64 });
      await expect(page.getByRole("dialog")).toHaveCount(0);
    },
  );
test("actual Google-rendered signed-out button", async ({ page }, testInfo) => {
  test.skip(
    !process.env.GOOGLE_TEST_WEB_CLIENT_ID,
    "Requires an authorized public OAuth web client ID; renders only, never signs in.",
  );
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(
    "/?client=" + encodeURIComponent(process.env.GOOGLE_TEST_WEB_CLIENT_ID!),
  );
  await expect(
    page.frameLocator("iframe").getByRole("button", { name: /Google/ }),
  ).toBeVisible({ timeout: 30000 });
  expect(errors).toEqual([]);
  await expect(
    page
      .frameLocator("iframe")
      .getByText(/Google/, { exact: false })
      .first(),
  ).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("google-button.png"),
    fullPage: true,
  });
});
