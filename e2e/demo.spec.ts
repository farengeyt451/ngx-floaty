import { expect, test } from '@playwright/test';

import { expectNoA11yViolations } from './a11y';

test.describe('demo', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    // Floaties are created after hydration; the popover trigger's ARIA shows they're ready.
    await expect(page.getByRole('button', { name: 'Account' })).toHaveAttribute('aria-haspopup', 'dialog');
  });

  test('renders the app', async ({ page }) => {
    await expect(page).toHaveTitle('ngx-floaty demo');
    await expect(page.getByRole('heading', { level: 1, name: 'ngx-floaty' })).toBeVisible();
  });

  test('has no accessibility violations', async ({ page }) => {
    await expectNoA11yViolations(page);
  });

  test('shows a tooltip on hover and describes the trigger', async ({ page }) => {
    const trigger = page.getByRole('button', { name: 'top', exact: true });

    await trigger.hover();

    const tooltip = page.getByRole('tooltip');
    await expect(tooltip).toHaveText('Placed top');
    await expect(trigger).toHaveAccessibleDescription('Placed top');
  });

  test('opens a popover, moves focus in and returns it on Escape', async ({ page }) => {
    const trigger = page.getByRole('button', { name: 'Account' });

    await trigger.click();

    const menu = page.getByRole('dialog', { name: 'Account' });
    await expect(menu).toBeVisible();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await expect(menu.getByRole('button', { name: 'Profile' })).toBeFocused();
    await expectNoA11yViolations(page);

    await page.keyboard.press('Escape');

    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test('keeps the parent open while a nested popover is used', async ({ page }) => {
    await page.getByRole('button', { name: 'Account' }).click();
    await page.getByRole('button', { name: 'More…' }).click();

    const nested = page.getByRole('dialog', { name: 'More options' });
    await expect(nested).toBeVisible();
    await nested.click();
    await expect(page.getByRole('dialog', { name: 'Account' })).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(nested).toBeHidden();
    await expect(page.getByRole('dialog', { name: 'Account' })).toBeVisible();
  });

  test('renders component content with inputs', async ({ page }) => {
    await page.getByRole('button', { name: 'Ada Lovelace' }).click();

    await expect(page.getByRole('dialog', { name: 'Profile' })).toContainText('Analyst');
  });

  test('opens a named popover through FloatyService', async ({ page }) => {
    await page.getByRole('button', { name: 'Open help by name' }).click();

    await expect(page.getByRole('dialog', { name: 'Help' })).toBeVisible();
  });
});
