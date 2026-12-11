import { expect, test } from '@playwright/test';

test('trang chủ tiếng Việt mặc định, có CTA học thử', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
  await expect(
    page.getByRole('heading', { name: /Học tiếng Anh mỗi ngày/ }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: /học thử/i }).first()).toBeVisible();
});

test('bản tiếng Anh tại /en', async ({ page }) => {
  await page.goto('/en');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(
    page.getByRole('heading', { name: /Learn English every day/ }),
  ).toBeVisible();
});

test('trang đăng nhập hiển thị nút OpenIddict', async ({ page }) => {
  await page.goto('/login');
  await expect(
    page.getByRole('button', { name: /Đăng nhập với English Center/ }),
  ).toBeVisible();
});

test('khu học viên chưa đăng nhập hiện màn hình mời đăng nhập, không trắng trang', async ({
  page,
}) => {
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: /Bạn cần đăng nhập/ })).toBeVisible();
});
