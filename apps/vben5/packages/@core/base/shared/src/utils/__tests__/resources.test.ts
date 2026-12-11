import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { loadScript } from '../resources';

const testJsPath =
  'https://cdnjs.cloudflare.com/ajax/libs/jquery/3.6.0/jquery.min.js';

describe('loadScript', () => {
  beforeEach(() => {
    // Trước mỗi test, dọn sạch head để đảm bảo môi trường sạch
    document.head.innerHTML = '';

    // happy-dom 21 tắt tải file JS theo mặc định và bắn sự kiện "error"
    // đồng bộ ngay khi thẻ script được chèn vào DOM, trước cả khi test
    // kịp mô phỏng "load"/"error" thủ công. Các test dưới đây tự mô
    // phỏng kết quả tải nên phải ngăn môi trường tải thật: tạm đặt
    // type không phải JS lúc chèn (happy-dom bỏ qua việc tải, giống
    // data block ở trình duyệt thật) rồi khôi phục ngay sau khi chèn,
    // thẻ vẫn nằm trong DOM để truy vấn và dispatch sự kiện như cũ.
    const originalAppend = document.head.append.bind(document.head);
    vi.spyOn(document.head, 'append').mockImplementation((...nodes) => {
      const scripts = nodes.filter(
        (node): node is HTMLScriptElement =>
          typeof node !== 'string' && node.nodeName === 'SCRIPT',
      );
      const types = scripts.map((script) => script.getAttribute('type'));
      for (const script of scripts) {
        script.setAttribute('type', 'text/plain');
      }
      try {
        originalAppend(...nodes);
      } finally {
        scripts.forEach((script, index) => {
          const type = types[index];
          if (type === null || type === undefined) {
            script.removeAttribute('type');
          } else {
            script.setAttribute('type', type);
          }
        });
      }
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should resolve when the script loads successfully', async () => {
    const promise = loadScript(testJsPath);

    // Lúc này phần tử script đã được tạo và chèn
    const script = document.querySelector(
      `script[src="${testJsPath}"]`,
    ) as HTMLScriptElement;
    expect(script).toBeTruthy();

    // Mô phỏng tải thành công
    script.dispatchEvent(new Event('load'));

    // Chờ promise resolve
    await expect(promise).resolves.toBeUndefined();
  });

  it('should not insert duplicate script and resolve immediately if already loaded', async () => {
    // Trước tiên chèn thủ công một script có cùng src
    const existing = document.createElement('script');
    existing.src = 'bar.js';
    document.head.append(existing);

    // Gọi lại lần nữa
    const promise = loadScript('bar.js');

    // Resolve ngay lập tức
    await expect(promise).resolves.toBeUndefined();

    // Trong head chỉ giữ lại một
    const scripts = document.head.querySelectorAll('script[src="bar.js"]');
    expect(scripts).toHaveLength(1);
  });

  it('should reject when the script fails to load', async () => {
    const promise = loadScript('error.js');

    const script = document.querySelector(
      'script[src="error.js"]',
    ) as HTMLScriptElement;
    expect(script).toBeTruthy();

    // Mô phỏng tải thất bại
    script.dispatchEvent(new Event('error'));

    await expect(promise).rejects.toThrow('Failed to load script: error.js');
  });

  it('should handle multiple concurrent calls and only insert one script tag', async () => {
    const p1 = loadScript(testJsPath);
    const p2 = loadScript(testJsPath);

    const script = document.querySelector(
      `script[src="${testJsPath}"]`,
    ) as HTMLScriptElement;
    expect(script).toBeTruthy();

    // Kích hoạt một lần load, cả hai promise đều phải resolve
    script.dispatchEvent(new Event('load'));

    await expect(p1).resolves.toBeUndefined();
    await expect(p2).resolves.toBeUndefined();

    // Chỉ chèn một lần
    const scripts = document.head.querySelectorAll(
      `script[src="${testJsPath}"]`,
    );
    expect(scripts).toHaveLength(1);
  });
});
