import { expect, test } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'

const accounts = [
  { role: 'OWNER', email: process.env.E2E_OWNER_EMAIL, password: process.env.E2E_OWNER_PASSWORD, dashboardRole: 'OWNER', expectedNavigation: 'Revenue reports', forbiddenNavigation: 'Dashboard' },
  { role: 'WORKER', email: process.env.E2E_WORKER_EMAIL, password: process.env.E2E_WORKER_PASSWORD, dashboardRole: 'WORKER', expectedNavigation: 'Attendance', forbiddenNavigation: 'Revenue reports' },
  { role: 'MEMBER', email: process.env.E2E_STUDENT_EMAIL, password: process.env.E2E_STUDENT_PASSWORD, dashboardRole: 'STUDENT', expectedNavigation: 'My membership', forbiddenNavigation: 'Revenue reports' },
]

for (const account of accounts) {
  test(`${account.role} test account can sign in, retain session, and sign out`, async ({ page }) => {
    test.skip(!account.email || !account.password, `Set an isolated ${account.role} test account to run this integration test.`)
    await page.goto('/login')
    await page.getByRole('button', { name: account.role }).click()
    await page.getByLabel('Email address').fill(account.email!)
    await page.getByLabel('Password').fill(account.password!)
    await page.getByRole('button', { name: /SIGN IN/ }).click()
    await expect(page).toHaveURL(/\/dashboard$/)
    await expect(page.locator('.sidebar-account span')).toHaveText(account.dashboardRole)
    await expect(page.getByRole('button', { name: account.expectedNavigation })).toBeVisible()
    await expect(page.getByRole('button', { name: account.forbiddenNavigation })).toHaveCount(0)

    await page.reload()
    await expect(page).toHaveURL(/\/dashboard$/)
    await expect(page.locator('.sidebar-account span')).toHaveText(account.dashboardRole)
    await page.getByRole('button', { name: /Sign out/ }).click()
    await expect(page).toHaveURL('/')
  })
}

test('student account cannot enter the owner login flow', async ({ page }) => {
  test.skip(!process.env.E2E_STUDENT_EMAIL || !process.env.E2E_STUDENT_PASSWORD, 'Set an isolated student test account to run this integration test.')
  await page.goto('/login')
  await page.getByRole('button', { name: 'OWNER' }).click()
  await page.getByLabel('Email address').fill(process.env.E2E_STUDENT_EMAIL!)
  await page.getByLabel('Password').fill(process.env.E2E_STUDENT_PASSWORD!)
  await page.getByRole('button', { name: /SIGN IN/ }).click()
  await expect(page.locator('.error-message')).toContainText('registered as student')
  await expect(page).toHaveURL(/\/login$/)
})

test('student cannot read another student profile through the Supabase API', async () => {
  const { E2E_SUPABASE_URL, E2E_SUPABASE_ANON_KEY, E2E_STUDENT_EMAIL, E2E_STUDENT_PASSWORD, E2E_OTHER_STUDENT_ID } = process.env
  test.skip(!E2E_SUPABASE_URL || !E2E_SUPABASE_ANON_KEY || !E2E_STUDENT_EMAIL || !E2E_STUDENT_PASSWORD || !E2E_OTHER_STUDENT_ID, 'Set isolated student accounts and IDs to run the RLS test.')

  const client = createClient(E2E_SUPABASE_URL!, E2E_SUPABASE_ANON_KEY!)
  const { error: signInError } = await client.auth.signInWithPassword({ email: E2E_STUDENT_EMAIL!, password: E2E_STUDENT_PASSWORD! })
  expect(signInError).toBeNull()
  const { data, error } = await client.from('profiles').select('id').eq('id', E2E_OTHER_STUDENT_ID!).maybeSingle()
  expect(error).toBeNull()
  expect(data).toBeNull()
  await client.auth.signOut()
})

test('isolated student can request and cancel a pending membership booking', async ({ page }) => {
  const { E2E_SUPABASE_URL, E2E_SUPABASE_ANON_KEY, E2E_STUDENT_EMAIL, E2E_STUDENT_PASSWORD, E2E_ALLOW_TEST_DATA_MUTATIONS } = process.env
  test.skip(
    E2E_ALLOW_TEST_DATA_MUTATIONS !== 'true' || !E2E_SUPABASE_URL || !E2E_SUPABASE_ANON_KEY || !E2E_STUDENT_EMAIL || !E2E_STUDENT_PASSWORD,
    'Requires an isolated test project/account and explicit E2E_ALLOW_TEST_DATA_MUTATIONS=true.',
  )

  await page.goto('/login')
  await page.getByRole('button', { name: 'MEMBER' }).click()
  await page.getByLabel('Email address').fill(E2E_STUDENT_EMAIL!)
  await page.getByLabel('Password').fill(E2E_STUDENT_PASSWORD!)
  await page.getByRole('button', { name: /SIGN IN/ }).click()
  await expect(page).toHaveURL(/\/dashboard/)
  await page.goto('/dashboard?section=book-membership&plan=MONTHLY')
  await expect(page.getByRole('heading', { name: 'Book membership.' })).toBeVisible()
  await page.getByLabel('Contact phone').fill('+15555550199')
  await page.getByRole('button', { name: /SUBMIT MEMBERSHIP REQUEST/ }).click()
  await expect(page.locator('.success-message')).toContainText('Your booking and payment are pending')

  await page.getByRole('button', { name: 'My membership' }).click()
  await expect(page.getByText('pending', { exact: true }).first()).toBeVisible()
  await page.getByRole('button', { name: 'Cancel request' }).click()
  await expect(page.getByText('cancelled', { exact: true })).toBeVisible()
})

test('assigned worker can mark attendance for an active test member', async ({ page }) => {
  const { E2E_SUPABASE_URL, E2E_SUPABASE_ANON_KEY, E2E_WORKER_EMAIL, E2E_WORKER_PASSWORD, E2E_ATTENDANCE_STUDENT_CODE, E2E_ALLOW_TEST_DATA_MUTATIONS } = process.env
  test.skip(
    E2E_ALLOW_TEST_DATA_MUTATIONS !== 'true' || !E2E_SUPABASE_URL || !E2E_SUPABASE_ANON_KEY || !E2E_WORKER_EMAIL || !E2E_WORKER_PASSWORD || !E2E_ATTENDANCE_STUDENT_CODE,
    'Requires an isolated test project, worker, assigned active member, and E2E_ALLOW_TEST_DATA_MUTATIONS=true.',
  )

  await page.goto('/login')
  await page.getByRole('button', { name: 'WORKER' }).click()
  await page.getByLabel('Email address').fill(E2E_WORKER_EMAIL!)
  await page.getByLabel('Password').fill(E2E_WORKER_PASSWORD!)
  await page.getByRole('button', { name: /SIGN IN/ }).click()
  await expect(page).toHaveURL(/\/dashboard$/)
  await page.getByRole('button', { name: 'Attendance' }).click()
  const studentOption = page.locator('.mark-attendance-form select option').filter({ hasText: E2E_ATTENDANCE_STUDENT_CODE! }).first()
  const studentId = await studentOption.getAttribute('value')
  expect(studentId).toBeTruthy()
  await page.locator('.mark-attendance-form select').selectOption(studentId!)
  await page.getByRole('button', { name: /MARK ATTENDANCE/ }).click()
  await expect(page.locator('.success-message')).toContainText('Attendance recorded.')
})
