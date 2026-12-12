namespace LINGYUN.Abp.EnglishCenter.Learning;

/// <summary>
/// Trạng thái duyệt nội dung câu hỏi (B16). Lưu dạng string theo pattern
/// Status của codebase. Câu tạo mới qua CRUD/import = Draft; seed và dữ
/// liệu cũ (migration) = Approved. Học viên chỉ thấy Approved + IsActive.
/// </summary>
public static class QuestionReviewStatuses
{
    public const string Draft = "Draft";
    public const string PendingReview = "PendingReview";
    public const string Approved = "Approved";
    public const string Rejected = "Rejected";

    public static readonly string[] All = [Draft, PendingReview, Approved, Rejected];

    /// <summary>Chuẩn hoá không phân biệt hoa thường; null nếu không hợp lệ.</summary>
    public static string? Normalize(string? status)
    {
        if (string.IsNullOrWhiteSpace(status)) return null;
        return All.FirstOrDefault(x =>
            string.Equals(x, status.Trim(), StringComparison.OrdinalIgnoreCase));
    }
}
