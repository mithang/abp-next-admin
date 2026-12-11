/**
 * Các script đang tải dở, theo src. Lời gọi đồng thời với cùng src
 * phải chờ chung một lần tải thay vì resolve ngay khi thấy thẻ script
 * (thẻ đã chèn chưa có nghĩa là đã tải xong).
 */
const pendingScripts = new Map<string, Promise<void>>();

/**
 * Tải file js
 * @param src Địa chỉ file js
 */
function loadScript(src: string) {
  const pending = pendingScripts.get(src);
  if (pending) {
    return pending;
  }
  if (document.querySelector(`script[src="${src}"]`)) {
    // Nếu đã tải rồi, resolve trực tiếp
    return Promise.resolve();
  }
  const script = document.createElement('script');
  script.src = src;
  const promise = new Promise<void>((resolve, reject) => {
    script.addEventListener('load', () => {
      pendingScripts.delete(src);
      resolve();
    });
    script.addEventListener('error', () => {
      pendingScripts.delete(src);
      // Gỡ thẻ lỗi để lần gọi sau có thể thử tải lại,
      // thay vì resolve nhầm nhờ thẻ còn sót trong DOM.
      script.remove();
      reject(new Error(`Failed to load script: ${src}`));
    });
  });
  // Đăng ký pending trước khi chèn thẻ: sự kiện load/error có thể
  // bắn đồng bộ ngay lúc append ở một số môi trường.
  pendingScripts.set(src, promise);
  document.head.append(script);
  return promise;
}

export { loadScript };
