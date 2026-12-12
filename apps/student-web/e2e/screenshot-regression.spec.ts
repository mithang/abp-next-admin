import { expect, test, type Page } from '@playwright/test';

/**
 * Screenshot regression cho các trang công khai / chưa đăng nhập của student-web.
 * Không cần backend: trang chủ/khóa học dùng fallback khi API không có,
 * /dashboard chưa đăng nhập hiện màn hình mời đăng nhập.
 * Chạy cả project desktop (chromium) lẫn mobile (mobile-chromium, Pixel 7).
 * Cập nhật baseline: npx playwright test --update-snapshots
 */

// Ký tự CJK (Hiragana/Katakana/Hán) không được xuất hiện trên UI vi/en.
const CJK_PATTERN = /[぀-ヿ㐀-䶿一-鿿豈-﫿]/;

interface PublicPage {
  /** Tên snapshot ổn định, không đổi theo thứ tự test. */
  name: string;
  path: string;
  lang: 'vi' | 'en';
  heading: RegExp;
  cta?: { role: 'link' | 'button'; name: RegExp };
}

const PUBLIC_PAGES: PublicPage[] = [
  {
    name: 'home-vi',
    path: '/',
    lang: 'vi',
    heading: /Học tiếng Anh mỗi ngày/,
    cta: { role: 'link', name: /học thử/i },
  },
  {
    name: 'home-en',
    path: '/en',
    lang: 'en',
    heading: /Learn English every day/,
    cta: { role: 'link', name: /free trial/i },
  },
  {
    name: 'login-vi',
    path: '/login',
    lang: 'vi',
    heading: /Đăng nhập học viên/,
    cta: { role: 'button', name: /Đăng nhập với English Center/ },
  },
  {
    name: 'trial-vi',
    path: '/trial',
    lang: 'vi',
    heading: /Đăng ký học thử miễn phí/,
    cta: { role: 'button', name: /Gửi đăng ký/ },
  },
  {
    name: 'courses-vi',
    path: '/courses',
    lang: 'vi',
    heading: /^Khóa học$/,
  },
  {
    name: 'placement-vi',
    path: '/placement',
    lang: 'vi',
    heading: /Kiểm tra trình độ/,
    cta: { role: 'link', name: /Đăng nhập để làm bài/ },
  },
  {
    name: 'verify-certificate-vi',
    path: '/verify-certificate',
    lang: 'vi',
    heading: /Xác thực chứng chỉ/,
    cta: { role: 'button', name: /^Xác thực$/ },
  },
  {
    name: 'dashboard-guard-vi',
    path: '/dashboard',
    lang: 'vi',
    heading: /Bạn cần đăng nhập/,
  },
];

/** Chờ trang ổn định để chụp: font xong, mạng lặng, tắt animation/transition/scrollbar. */
async function settleForScreenshot(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle').catch(() => undefined);
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await page.addStyleTag({
    content: `
      *, *::before, *::after {
        animation: none !important;
        transition: none !important;
        caret-color: transparent !important;
      }
      html { scrollbar-width: none !important; }
      ::-webkit-scrollbar { display: none !important; }
    `,
  });
}

for (const publicPage of PUBLIC_PAGES) {
  test(`screenshot ${publicPage.name} (${publicPage.path})`, async ({ page }) => {
    await page.goto(publicPage.path);

    await expect(page.locator('html')).toHaveAttribute('lang', publicPage.lang);
    await expect(
      page.getByRole('heading', { name: publicPage.heading }).first(),
    ).toBeVisible();
    if (publicPage.cta) {
      await expect(
        page.getByRole(publicPage.cta.role, { name: publicPage.cta.name }).first(),
      ).toBeVisible();
    }

    await settleForScreenshot(page);

    // Không tràn ngang ở cả desktop lẫn mobile (dung sai 1px làm tròn).
    const overflow = await page.evaluate(() => ({
      scrollWidth: Math.max(
        document.documentElement.scrollWidth,
        document.body?.scrollWidth ?? 0,
      ),
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(
      overflow.scrollWidth,
      `tràn ngang: scrollWidth=${overflow.scrollWidth} clientWidth=${overflow.clientWidth}`,
    ).toBeLessThanOrEqual(overflow.clientWidth + 1);

    // Không lọt ký tự CJK vào text hiển thị.
    const visibleText = await page.locator('body').innerText();
    expect(visibleText).not.toMatch(CJK_PATTERN);

    await expect(page).toHaveScreenshot(`${publicPage.name}.png`, {
      fullPage: true,
      animations: 'disabled',
      caret: 'hide',
    });
  });
}
