import { test, expect } from '@playwright/test';

async function openApp(page) {
  await page.goto('/');
  await expect(page.locator('#stage')).toHaveClass(/is-ready/, { timeout: 30000 });
}

test.describe('mobile layout', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('drawer, bottom-sheet inspector, search, diagnosis and library are usable on a phone', async ({
    page,
  }) => {
    await openApp(page);

    await expect(page.locator('#mobileDock')).toBeVisible();
    await expect(page.locator('#componentsBtn')).toBeVisible();
    await expect(page.locator('#searchIconBtn')).toBeVisible();

    // Component drawer opens below the top bar with its header and close button visible.
    await page.locator('#componentsBtn').click();
    await expect(page.locator('#rail')).toHaveClass(/is-open/);
    await expect(page.locator('#railCloseBtn')).toBeVisible();
    // Wait for the drawer slide transition to finish.
    await expect
      .poll(async () => {
        const box = await page.locator('#rail').boundingBox();
        return box ? box.x : -999;
      })
      .toBeGreaterThanOrEqual(0);
    const railBox = await page.locator('#rail').boundingBox();
    expect(railBox.y).toBeGreaterThanOrEqual(55);

    await page.locator('[data-select-tree="front-brake"]').click();
    await expect(page.locator('#rail')).not.toHaveClass(/is-open/);
    await expect(page.locator('#inspector')).toHaveClass(/is-open/);
    await expect(page.locator('#inspectorBody .part-title')).toHaveText('Front disc brake');

    // Sheet tabs + guide
    await page.locator('#tab-repairs').click();
    await page.locator('#inspectorBody .guide-card').click();
    await expect(page.locator('#inspectorBody .guide-article')).toBeVisible();
    await expect(page.locator('#inspectorBody .guide-title')).toContainText('hydraulic disc brake pads');

    // Collapse the sheet, reopen it from the dock, then collapse again.
    await page.locator('#sheetHandle').click();
    await expect(page.locator('#inspector')).not.toHaveClass(/is-open/);
    await expect(page.locator('#mobileDock')).toBeVisible();
    await page.locator('#mobileDock').click();
    await expect(page.locator('#inspector')).toHaveClass(/is-open/);
    await page.locator('#sheetHandle').click();
    await expect(page.locator('#inspector')).not.toHaveClass(/is-open/);

    // Search icon opens the full-screen search and first result opens a guided check.
    await page.locator('#searchIconBtn').click();
    await expect(page.locator('#searchDialog')).toHaveAttribute('open', '');
    await page.locator('#searchInput').fill('clicking while pedaling');
    await expect(page.locator('.search-result-title').first()).toHaveText(
      'Clicking or creaking while pedalling'
    );
    await page.locator('.search-result').first().click();
    await expect(page.locator('.diagnosis h2')).toHaveText('Clicking or creaking while pedalling');
    await expect(page.locator('#inspector')).toHaveClass(/is-open/);

    await page.locator('.answer-option').first().click();
    await expect(page.locator('.question-card .question-title')).toContainText('loudest');

    await page.locator('[data-close-issue]').click();
    await expect(page.locator('.part-inspector .part-title')).toBeVisible();
    await page.locator('#sheetHandle').click();
    await expect(page.locator('#inspector')).not.toHaveClass(/is-open/);

    // Library on mobile: stacked layout, reading mode hides sidebar, back returns to overview.
    await page.locator('#navLibrary').click();
    await expect(page.locator('#libraryView')).toBeVisible();
    await expect(page.locator('.library-hero')).toBeVisible();
    await expect(page.locator('.guide-card')).toHaveCount(3);
    await expect(page.locator('.library-view')).not.toContainText('&amp;');
    await page.locator('.guide-card').filter({ hasText: 'hydraulic disc brake pads' }).click();
    await expect(page.locator('.library-shell')).toHaveClass(/is-reading/);
    await expect(page.locator('.library-side')).toBeHidden();
    await expect(page.locator('.library-main .guide-title')).toContainText('hydraulic disc brake pads');
    await expect(page.locator('.library-main .guide-figure img').first()).toBeVisible();
    await page.locator('.library-crumb-row [data-library-overview]').click();
    await expect(page.locator('.library-hero')).toBeVisible();
  });
});
