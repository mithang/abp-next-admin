namespace LINGYUN.Abp.EnglishCenter.Learning;

/// <summary>
/// Luật chuyển trạng thái duyệt câu hỏi (B16), thuần để unit test:
/// - submit-review: Draft/Rejected -> PendingReview
/// - approve: PendingReview/Draft -> Approved (xoá ghi chú cũ)
/// - reject: PendingReview/Draft -> Rejected, bắt buộc lý do
/// Trả null nếu hợp lệ, ngược lại là thông điệp lỗi tiếng Việt.
/// </summary>
public static class QuestionReviewRules
{
    public static bool IsStudentVisible(string? reviewStatus, bool isActive)
        => isActive && reviewStatus == QuestionReviewStatuses.Approved;

    public static string? ValidateSubmit(string? current) => current switch
    {
        QuestionReviewStatuses.Draft or QuestionReviewStatuses.Rejected => null,
        QuestionReviewStatuses.PendingReview =>
            "Câu hỏi đang chờ duyệt rồi, không cần gửi duyệt lại.",
        QuestionReviewStatuses.Approved =>
            "Câu hỏi đã được duyệt, không thể gửi duyệt lại.",
        _ => $"Trạng thái duyệt không hợp lệ: {current}."
    };

    public static string? ValidateApprove(string? current) => current switch
    {
        QuestionReviewStatuses.PendingReview or QuestionReviewStatuses.Draft => null,
        QuestionReviewStatuses.Approved => "Câu hỏi đã được duyệt rồi.",
        QuestionReviewStatuses.Rejected =>
            "Câu hỏi đã bị từ chối; hãy gửi duyệt lại (submit-review) trước khi duyệt.",
        _ => $"Trạng thái duyệt không hợp lệ: {current}."
    };

    public static string? ValidateReject(string? current, string? note)
    {
        if (string.IsNullOrWhiteSpace(note))
            return "Vui lòng nhập lý do từ chối (note).";
        return current switch
        {
            QuestionReviewStatuses.PendingReview or QuestionReviewStatuses.Draft => null,
            QuestionReviewStatuses.Approved =>
                "Câu hỏi đã được duyệt, không thể từ chối. Hãy tắt IsActive nếu muốn gỡ khỏi học viên.",
            QuestionReviewStatuses.Rejected => "Câu hỏi đã bị từ chối rồi.",
            _ => $"Trạng thái duyệt không hợp lệ: {current}."
        };
    }

    /// <summary>bulk-approve chỉ duyệt câu Draft/PendingReview, còn lại bỏ qua (skipped).</summary>
    public static bool CanBulkApprove(string? current)
        => current is QuestionReviewStatuses.Draft or QuestionReviewStatuses.PendingReview;
}
