import { expect, test } from '@playwright/test'

const publicRoutes = [
  ['/', 'BUILT TO BE'],
  ['/about', 'BUILT TO BESTRONGER.'],
  ['/memberships', 'COMMIT TOYOURSELF.'],
  ['/contact', 'LET’S GETYOU MOVING.'],
  ['/login', 'WELCOMEBACK.'],
  ['/register', 'CREATE YOUR'],
] as const

for (const [path, heading] of publicRoutes) {
  test(`${path} renders`, async ({ page }) => {
    const response = await page.goto(path)
    expect(response?.status()).toBe(200)
    await expect(page.locator('h1').first()).toContainText(heading)
  })
}

test('shows exactly the requested membership plans and selection links', async ({ page }) => {
  await page.goto('/memberships')
  const cards = page.locator('.plan-card')
  await expect(cards).toHaveCount(3)
  await expect(cards.nth(0)).toContainText('MONTHLY')
  await expect(cards.nth(0)).toContainText('₹2,500')
  await expect(cards.nth(1)).toContainText('SIX MONTHS')
  await expect(cards.nth(1)).toContainText('₹9,000')
  await expect(cards.nth(2)).toContainText('YEARLY')
  await expect(cards.nth(2)).toContainText('₹14,000')
  await expect(cards.nth(2).getByRole('link', { name: 'CHOOSE PLAN' })).toHaveAttribute('href', /plan=YEARLY/)
})

test('mobile menu navigates to public pages', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Open menu' }).click()
  await page.getByRole('navigation').getByRole('link', { name: 'About' }).click()
  await expect(page).toHaveURL(/\/about$/)
})

test('public pages have no horizontal overflow on small screens', async ({ page }) => {
  for (const width of [390, 360]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 800 })
    for (const [path] of publicRoutes) {
      await page.goto(path)
      const noOverflow = await page.evaluate(() =>
        document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      )
      expect(noOverflow, `${path} at ${width}px`).toBe(true)
    }
  }
})

test('home has no horizontal overflow at desktop and tablet widths', async ({ page }) => {
  for (const [width, height] of [[1920, 1080], [1366, 768], [768, 1024]]) {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    const noOverflow = await page.evaluate(() =>
      document.documentElement.scrollWidth <= document.documentElement.clientWidth,
    )
    expect(noOverflow, `home at ${width}px`).toBe(true)
  }
})

test('unknown paths return to the home page', async ({ page }) => {
  await page.goto('/not-a-muscle-freaks-page')
  await expect(page).toHaveURL('/')
  await expect(page.locator('h1').first()).toContainText('BUILT TO BE')
})
