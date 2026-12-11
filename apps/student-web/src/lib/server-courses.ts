import { env } from './env';
import { asList, type ApiRecord } from './api/types';

/**
 * Lấy khóa học công khai phía server cho trang SEO (ISR 1 giờ).
 * Backend chưa chạy/chưa có dữ liệu → trả [] để trang vẫn render đầy đủ
 * nội dung giới thiệu + empty state, không lỗi build, không dữ liệu giả.
 */
export async function fetchPublicCourses(locale: string): Promise<ApiRecord[]> {
  try {
    const response = await fetch(`${env.apiBaseUrl}/courses?maxResultCount=50`, {
      headers: { Accept: 'application/json', 'Accept-Language': locale },
      next: { revalidate: 3600 },
    });
    if (!response.ok) return [];
    return asList(await response.json());
  } catch {
    return [];
  }
}
