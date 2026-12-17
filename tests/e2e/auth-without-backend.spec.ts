import { expect, test } from '@playwright/test'

test('unauthenticated dashboard access redirects to sign in', async ({ page }) => {
  await page.goto('/dashboard')
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('button', { name: 'OWNER' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'WORKER' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'MEMBER' })).toBeVisible()
})

test('login reports missing Supabase setup instead of accepting credentials', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Email address').fill('qa@example.invalid')
  await page.getByLabel('Password').fill('not-a-real-password')
  await page.getByRole('button', { name: /SIGN IN/ }).click()
  await expect(page.locator('.error-message')).toContainText('Supabase is not configured')
  await expect(page).toHaveURL(/\/login$/)
})

test('public registration only offers student account creation', async ({ page }) => {
  await page.goto('/register')
  await expect(page.getByText('New registrations create student accounts only.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'OWNER' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'WORKER' })).toHaveCount(0)
})

test('registration and contact forms report missing Supabase without claiming success', async ({ page }) => {
  await page.goto('/register')
  await page.getByLabel('Full name').fill('QA Sample')
  await page.getByLabel('Email address').fill('qa@example.invalid')
  await page.getByLabel('Password').fill('not-a-real-password')
  await page.getByRole('button', { name: /CREATE ACCOUNT/ }).click()
  await expect(page.locator('.error-message')).toContainText('Supabase is not configured')
  await expect(page.locator('.success-message')).toHaveCount(0)

  await page.goto('/contact')
  await page.getByLabel('Your name').fill('QA Sample')
  await page.getByLabel('Email address').fill('qa@example.invalid')
  await page.getByLabel('How can we help?').fill('Automated configuration check')
  await page.getByRole('button', { name: /SEND MESSAGE/ }).click()
  await expect(page.locator('.error-message')).toContainText('Supabase is not configured')
  await expect(page.locator('.success-message')).toHaveCount(0)
})

test('password reset page does not allow changes without a recovery session', async ({ page }) => {
  await page.goto('/reset-password')
  await expect(page.getByText(/reset link is invalid or has expired/i)).toBeVisible()
  await expect(page.getByRole('link', { name: /REQUEST A NEW LINK/ })).toBeVisible()
})

test('password reset request reports missing Supabase setup', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Email address').fill('qa@example.invalid')
  await page.getByRole('button', { name: 'Forgot password?' }).click()
  await expect(page.locator('.error-message')).toContainText('Supabase is not configured')
  await expect(page.locator('.success-message')).toHaveCount(0)
})
