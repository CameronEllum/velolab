import { test, expect } from '@playwright/test';

async function openApp(page) {
  await page.goto('/');
  await expect(page.locator('#stage')).toHaveClass(/is-ready/, { timeout: 30000 });
  await expect(page.locator('#bikeCanvas')).toBeVisible();
}

test('loads the 3D bike, selects parts from the tree, switches tabs and opens a sourced guide', async ({
  page,
}) => {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await openApp(page);
  await expect(page.locator('[data-select-tree]')).toHaveCount(16);
  await expect(page.locator('#modelChipText')).toHaveText('Live 3D');

  await page.locator('[data-select-tree="frame"]').click();
  await expect(page.locator('#inspectorBody .part-title')).toHaveText('Frame');
  await expect(page.locator('.tree-item.is-active')).toHaveAttribute('data-select-tree', 'frame');
  expect(await page.title()).toContain('Frame');

  await page.locator('#tab-issues').click();
  await expect(page.locator('#inspectorTabPanel')).toContainText('Wheel rubbing or the bike feels held back');

  await page.locator('#tab-repairs').click();
  await expect(page.locator('#inspectorTabPanel')).toContainText('No illustrated guide yet');

  await page.locator('#tab-specs').click();
  await expect(page.locator('#inspectorTabPanel .spec-list')).toContainText('Carbon aero road frame');

  await page.locator('[data-select-tree="front-wheel"]').click();
  await expect(page.locator('#inspectorBody .part-title')).toHaveText('Front wheel');
  await page.locator('#tab-repairs').click();
  await expect(page.locator('#inspectorTabPanel .guide-card')).toHaveCount(1);
  await page.locator('#inspectorTabPanel .guide-card').click();

  await expect(page.locator('#inspectorBody .guide-article')).toHaveCount(1);
  await expect(page.locator('#inspectorBody .guide-title')).toContainText('thru-axle wheel');
  await expect(page.locator('#inspectorBody .guide-step')).toHaveCount(5);
  await expect(page.locator('#inspectorBody .guide-sources .source-item')).toHaveCount(2);

  const images = page.locator('#inspectorBody .guide-figure img');
  await expect(images).toHaveCount(2);
  await images.nth(1).scrollIntoViewIfNeeded();
  await page.waitForFunction(() => {
    const list = [...document.querySelectorAll('#inspectorBody .guide-figure img')];
    return list.length === 2 && list.every((img) => img.complete && img.naturalWidth > 0);
  });
  const widths = await images.evaluateAll((elements) => elements.map((img) => img.naturalWidth));
  expect(widths.every((width) => width > 0)).toBe(true);

  await page.locator('#inspectorBody .guide-figure-btn').first().click();
  await expect(page.locator('#figureDialog')).toHaveAttribute('open', '');
  await expect(page.locator('#figureImg')).toHaveJSProperty('complete', true);
  await expect(page.locator('#figureTitle')).toContainText('thru-axle');
  await page.locator('#figureCloseBtn').click();
  await expect(page.locator('#figureDialog')).not.toHaveAttribute('open', '');

  await page.locator('[data-guide-back]').click();
  await expect(page.locator('#inspectorBody .guide-article')).toHaveCount(0);
  await expect(page.locator('#inspectorTabPanel .guide-card')).toHaveCount(1);

  await page.locator('[data-select-tree="front-brake"]').click();
  await page.locator('#tab-specs').click();
  await expect(page.locator('#inspectorTabPanel .spec-list')).toContainText('0.5 mm');
  await expect(page.locator('#inspectorTabPanel .spec-list')).toContainText('1.5 mm');
  await expect(page.locator('#inspectorTabPanel .source-item')).toHaveCount(1);

  expect(pageErrors).toEqual([]);
});

test('exploded view moves parts and assembles back without drift; labels and isolation work', async ({
  page,
}) => {
  await openApp(page);

  await page.locator('#labelsBtn').click();
  await expect(page.locator('#labelsBtn')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.part-label:not([hidden])')).toHaveCount(16);

  const rearLabel = page.locator('.part-label[data-part-id="rear-wheel"]');
  const rearBefore = await rearLabel.evaluate((element) => element.style.transform);
  expect(rearBefore).toContain('translate3d');

  await page.locator('#explodeBtn').click();
  await expect(page.locator('#explodeValue')).toHaveText('100%', { timeout: 4000 });
  await page.waitForTimeout(120);
  const rearExploded = await rearLabel.evaluate((element) => element.style.transform);
  expect(rearExploded).not.toBe(rearBefore);

  await page.locator('#assembleBtn').click();
  await expect(page.locator('#explodeValue')).toHaveText('0%', { timeout: 4000 });
  await page.waitForTimeout(140);
  expect(await rearLabel.evaluate((element) => element.style.transform)).toBe(rearBefore);

  // Manual slider input (bypassing the animation buttons)
  await page.locator('#explodeRange').evaluate((element) => {
    element.value = '50';
    element.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(page.locator('#explodeValue')).toHaveText('50%');
  await page.waitForFunction(
    (before) =>
      document.querySelector('.part-label[data-part-id="rear-wheel"]').style.transform !== before,
    rearBefore
  );
  await page.locator('#assembleBtn').click();
  await expect(page.locator('#explodeValue')).toHaveText('0%', { timeout: 4000 });

  await page.locator('[data-select-tree="rear-derailleur"]').click();
  await expect(page.locator('#inspectorBody .part-title')).toHaveText('Rear derailleur');
  await page.locator('#isolateBtn').click();
  await expect(page.locator('#isolateBtn')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#isolateBtn')).toContainText('Show all');
  await expect(page.locator('.part-label:not([hidden])')).toHaveCount(1);
  await expect(page.locator('.part-label:not([hidden])')).toHaveText('Rear derailleur');

  await page.locator('#isolateBtn').click();
  await expect(page.locator('#isolateBtn')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.part-label:not([hidden])')).toHaveCount(16);

  await page.locator('#resetBtn').click();
  await expect(page.locator('#toast')).toContainText('Camera reset');

  await page.locator('#labelsBtn').click();
  await expect(page.locator('#labelsBtn')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.part-label:not([hidden])')).toHaveCount(1); // selected part label remains
});

test('Tubes mode shows readable anatomy callouts, frames the selected part, and is exclusive with Labels', async ({
  page,
}) => {
  await openApp(page);
  const detailsBtn = page.locator('#detailsBtn');
  await expect(detailsBtn).toHaveAttribute('aria-pressed', 'false');

  const visibleSubLabels = page.locator('.sub-label:not([hidden])');
  const assertNoOverlap = async () => {
    const rects = await page.locator('.sub-label:not([hidden])').evaluateAll((elements) =>
      elements.map((element) => {
        const rect = element.getBoundingClientRect();
        return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom };
      })
    );
    for (let i = 0; i < rects.length; i += 1) {
      for (let j = i + 1; j < rects.length; j += 1) {
        const a = rects[i];
        const b = rects[j];
        const overlaps = a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
        expect(overlaps, `callout ${i} overlaps callout ${j}`).toBe(false);
      }
    }
    return rects.length;
  };

  await detailsBtn.click();
  await expect(detailsBtn).toHaveAttribute('aria-pressed', 'true');
  await expect(visibleSubLabels.first()).toBeVisible();
  const overviewLabels = await visibleSubLabels.allInnerTexts();
  expect(overviewLabels).toContain('Top tube');
  expect(overviewLabels).toContain('Down tube');
  expect(await assertNoOverlap()).toBeGreaterThanOrEqual(3);

  // Labels and Tubes are mutually exclusive modes.
  await page.locator('#labelsBtn').click();
  await expect(detailsBtn).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#labelsBtn')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.sub-label:not([hidden])')).toHaveCount(0);
  await expect(page.locator('.part-label:not([hidden])')).toHaveCount(16);

  await detailsBtn.click();
  await expect(detailsBtn).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#labelsBtn')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.part-label:not([hidden])')).toHaveCount(0);

  // Selecting a part with anatomy callouts frames it and swaps the generic pill
  // for non-overlapping sub-part callouts belonging to that part.
  await page.locator('[data-select-tree="rear-derailleur"]').click();
  await expect(page.locator('#inspectorBody .part-title')).toHaveText('Rear derailleur');
  await page.waitForTimeout(900);
  const calloutPartIds = await page
    .locator('.sub-label:not([hidden])')
    .evaluateAll((elements) => elements.map((element) => element.dataset.partId));
  expect(calloutPartIds.length).toBeGreaterThanOrEqual(3);
  expect(calloutPartIds.every((id) => id === 'rear-derailleur')).toBe(true);
  expect(await assertNoOverlap()).toBeGreaterThanOrEqual(3);
  await expect(page.locator('.part-label[data-part-id="rear-derailleur"]')).toBeHidden();

  await detailsBtn.click();
  await expect(page.locator('.sub-label:not([hidden])')).toHaveCount(0);
  await expect(page.locator('.part-label[data-part-id="rear-derailleur"]')).toBeVisible();
});

test('fuzzy search opens a guided check; answers narrow causes; guide returns to the check', async ({
  page,
}) => {
  await openApp(page);

  await page.keyboard.press('Control+k');
  await expect(page.locator('#searchDialog')).toHaveAttribute('open', '');
  await expect(page.locator('#searchInput')).toBeFocused();

  await page.locator('#searchInput').fill('squeeling brakes');
  await expect(page.locator('.search-result').first()).toBeVisible();
  const titles = await page.locator('.search-result-title').allInnerTexts();
  expect(titles[0]).toBe('Brakes squeal, howl, or grind');
  expect(titles).toContain('Inspect & replace hydraulic disc brake pads');
  expect(titles).not.toContain('Clicking or creaking while pedalling');

  await page.keyboard.press('ArrowDown');
  await expect(page.locator('.search-result').first()).toHaveClass(/is-active/);
  await page.keyboard.press('Enter');

  await expect(page.locator('#searchDialog')).not.toHaveAttribute('open', '');
  await expect(page.locator('.diagnosis h2')).toHaveText('Brakes squeal, howl, or grind');
  await expect(page.locator('.diagnosis')).toContainText('not a definitive diagnosis');

  await page.locator('.answer-option', { hasText: 'High-pitched squeal or howl' }).click();
  await expect(page.locator('.question-card .question-title')).toContainText('rhythmic rub');

  await page.locator('.answer-option', { hasText: 'Yes, I can hear or see a rhythmic rub' }).click();
  await expect(page.locator('.cause-card')).toHaveCount(1);
  await expect(page.locator('.cause-card h4')).toHaveText('Rotor or caliper slightly out of alignment');

  // Change the second answer: the first answer is preserved and question 2 returns.
  await page.locator('.answer-chip').nth(1).click();
  await expect(page.locator('.question-card .question-title')).toContainText('rhythmic rub');
  await expect(page.locator('.answer-chip')).toHaveCount(1);

  await page.locator('.answer-option', { hasText: 'No, the wheel spins freely' }).click();
  await expect(page.locator('.cause-card')).toHaveCount(2);
  await expect(page.locator('.cause-card').nth(0)).toContainText('Glazed pads or a polished pad surface');
  await expect(page.locator('.cause-card').nth(1)).toContainText('Oil or cleaner on the pads or rotor');

  // Start over, finish the flow, open the linked guide from the cause and come back.
  await page.locator('.diagnosis-actions [data-reset-diagnosis]').click();
  await expect(page.locator('.question-card .question-title')).toContainText('What does the brake noise sound like?');
  await page.locator('.answer-option', { hasText: 'High-pitched squeal or howl' }).click();
  await page.locator('.answer-option', { hasText: 'Yes, I can hear or see a rhythmic rub' }).click();
  await expect(page.locator('.cause-card')).toHaveCount(1);

  await page.locator('.cause-card [data-open-guide]').click();
  await expect(page.locator('#inspectorBody .guide-article')).toHaveCount(1);
  await expect(page.locator('#inspectorBody .guide-title')).toContainText('hydraulic disc brake pads');
  await expect(page.locator('#inspectorBody .guide-step')).toHaveCount(7);
  await expect(page.locator('#inspectorBody .guide-safety .alert-danger')).toHaveCount(1);

  await page.locator('[data-guide-back]').click();
  await expect(page.locator('.diagnosis')).toHaveCount(1);
  await expect(page.locator('.cause-card h4')).toHaveText('Rotor or caliper slightly out of alignment');

  await page.locator('[data-close-issue]').click();
  await expect(page.locator('.part-inspector .part-title')).toHaveText('Front disc brake');
  await expect(page.locator('#tab-issues')).toHaveAttribute('aria-selected', 'true');
});

test('library overview, guide reader, lightbox, pager, symptom jump and about dialog work', async ({
  page,
}) => {
  await openApp(page);

  await page.locator('#navLibrary').click();
  await expect(page.locator('#libraryView')).toBeVisible();
  await expect(page.locator('#exploreView')).toBeHidden();
  await expect(page.locator('.library-view')).not.toContainText('&amp;');
  await expect(page.locator('.library-hero')).toBeVisible();
  await expect(page.locator('.guide-card')).toHaveCount(3);
  await expect(page.locator('.symptom-card')).toHaveCount(6);
  await expect(page.locator('.lib-guide-link')).toHaveCount(3);

  await page.locator('.guide-card').filter({ hasText: 'hydraulic disc brake pads' }).click();
  await expect(page.locator('.library-main .guide-title')).toContainText('hydraulic disc brake pads');
  await expect(page.locator('.library-main .guide-step')).toHaveCount(7);
  await expect(page.locator('.library-main .guide-figure img')).toHaveCount(2);
  await expect(page.locator('.library-shell')).toHaveClass(/is-reading/);
  await expect(page.locator('.guide-pager .pager-link')).toHaveCount(2);

  await page.locator('.library-main .guide-figure-btn').first().click();
  await expect(page.locator('#figureDialog')).toHaveAttribute('open', '');
  await expect(page.locator('#figureImg')).toHaveJSProperty('complete', true);
  await page.locator('#figureCloseBtn').click();
  await expect(page.locator('#figureDialog')).not.toHaveAttribute('open', '');

  await page.locator('.guide-pager .pager-next').click();
  await expect(page.locator('.library-main .guide-title')).toContainText('chain wear');

  // "Open beside the 3D bike" hands the guide to the Explore inspector.
  await page.locator('[data-open-guide-inspector]').click();
  await expect(page.locator('#exploreView')).toBeVisible();
  await expect(page.locator('#inspectorBody .guide-title')).toContainText('chain wear');
  await expect(page.locator('.tree-item.is-active')).toHaveAttribute('data-select-tree', 'chain');

  // Back to library, then test returning to overview and jumping into a symptom.
  await page.locator('#navLibrary').click();
  await expect(page.locator('.library-main .guide-title')).toContainText('chain wear');
  await page.locator('.library-crumb-row [data-library-overview]').click();
  await expect(page.locator('.library-hero')).toBeVisible();

  await page.locator('.symptom-card').filter({ hasText: 'Gears skip, jump, or shift slowly' }).click();
  await expect(page.locator('#exploreView')).toBeVisible();
  await expect(page.locator('.diagnosis h2')).toHaveText('Gears skip, jump, or shift slowly');
  await expect(page.locator('.answer-option')).toHaveCount(5);

  await page.locator('#aboutBtn').click();
  await expect(page.locator('#aboutDialog')).toHaveAttribute('open', '');
  const aboutText = await page.locator('#aboutContent').innerText();
  expect(aboutText).toContain('procedural model');
  expect(aboutText).toContain('not affiliated');
  await expect(page.locator('#aboutContent .about-source')).toHaveCount(7);
  await page.locator('#aboutCloseBtn').click();
  await expect(page.locator('#aboutDialog')).not.toHaveAttribute('open', '');
});

test('keeps parts, search and the library usable when WebGL cannot start', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function patched(type, ...args) {
      if (typeof type === 'string' && type.toLowerCase().includes('webgl')) return null;
      return original.call(this, type, ...args);
    };
  });

  await page.goto('/');
  await expect(page.locator('#stageError')).toBeVisible({ timeout: 30000 });
  await expect(page.locator('#stage')).toHaveClass(/has-error/);
  await expect(page.locator('#modelChipText')).toHaveText('3D unavailable');

  await page.locator('[data-select-tree="front-brake"]').click();
  await expect(page.locator('.part-title')).toHaveText('Front disc brake');
  await expect(page.locator('#isolateBtn')).toBeDisabled();
  await expect(page.locator('#labelsBtn')).toBeDisabled();

  await page.keyboard.press('Control+k');
  await page.locator('#searchInput').fill('worn chain');
  await expect(page.locator('.search-result').first()).toBeVisible();
  await page.keyboard.press('Escape');

  await page.locator('#navLibrary').click();
  await expect(page.locator('#libraryView')).toBeVisible();
  await page.locator('.library-main .guide-card').first().click();
  await expect(page.locator('.library-main .guide-title')).toBeVisible();
});
