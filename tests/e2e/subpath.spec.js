import { test, expect } from '@playwright/test';

test('works from a GitHub Pages-style project subpath with relative asset URLs', async ({ page }) => {
  const failures = [];
  page.on('response', (response) => {
    if (response.status() >= 400) failures.push(`${response.status()} ${response.url()}`);
  });

  await page.goto('http://127.0.0.1:4174/bike-repair-app/');
  await expect(page.locator('#stage')).toHaveClass(/is-ready/, { timeout: 30000 });
  await expect(page.locator('[data-select-tree]')).toHaveCount(16);
  await expect(page.locator('.stage-error')).toBeHidden();

  await page.locator('[data-select-tree="front-brake"]').click();
  await page.locator('#tab-repairs').click();
  await page.locator('#inspectorTabPanel .guide-card').click();
  await expect(page.locator('#inspectorBody .guide-title')).toContainText('hydraulic disc brake pads');

  const firstFigure = page.locator('#inspectorBody .guide-figure img').first();
  await expect(firstFigure).toHaveJSProperty('complete', true);
  const width = await firstFigure.evaluate((image) => image.naturalWidth);
  expect(width).toBeGreaterThan(0);

  const resources = await page.evaluate(() =>
    performance.getEntriesByType('resource').map((entry) => entry.name)
  );
  const remoteOrRoot = resources.filter((url) => {
    if (!url.startsWith('http')) return false;
    return !new URL(url).pathname.startsWith('/bike-repair-app/');
  });
  expect(remoteOrRoot).toEqual([]);
  expect(resources.some((url) => url.includes('/bike-repair-app/assets/') && url.endsWith('.js'))).toBe(true);
  expect(resources.some((url) => url.includes('/bike-repair-app/assets/diagrams/'))).toBe(true);

  // A lazy diagram image is fetched relative to the subpath too.
  await page.locator('#inspectorBody .guide-figure img').nth(1).scrollIntoViewIfNeeded();
  await page.waitForFunction(() => {
    const images = [...document.querySelectorAll('#inspectorBody .guide-figure img')];
    return images.length > 1 && images.every((image) => image.complete && image.naturalWidth > 0);
  });

  await page.locator('#navLibrary').click();
  await expect(page.locator('.library-hero')).toBeVisible();
  expect(failures).toEqual([]);
});
