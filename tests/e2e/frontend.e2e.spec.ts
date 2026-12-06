import { expect, test } from '@playwright/test'

test.describe('Frontend', () => {
  test('redirects homepage to admin panel', async ({ page }) => {
    await page.goto('http://localhost:3000')
    await expect(page).toHaveURL(/\/admin/)
  })
})
