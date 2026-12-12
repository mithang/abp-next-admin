using Volo.Abp.Application.Dtos;

namespace LINGYUN.Abp.EnglishCenter.Dtos;

/// <summary>
/// Nghỉ phép + học bù (B9). LeaveRequestDto/MakeupCreditDto (Dtos.cs) đã bổ
/// sung trường enrich (studentName/sessionDate/className...); các DTO ở đây
/// là input/output riêng của luồng parent/leave-requests + makeup/*.
/// </summary>
public class LeaveRequestListInput : PagedResultRequestDto
{
    /// <summary>Pending | Approved | Rejected | Cancelled; rỗng = tất cả.</summary>
    public string? Status { get; set; }
    public Guid? StudentId { get; set; }
}

public class CreateLeaveRequestDto
{
    public Guid StudentId { get; set; }
    public Guid? ParentId { get; set; }
    public Guid? SessionId { get; set; }
    /// <summary>Bỏ trống khi có sessionId thì lấy ngày của buổi học.</summary>
    public DateTime? FromDate { get; set; }
    public DateTime? ToDate { get; set; }
    public string Reason { get; set; } = string.Empty;
}

public class ReviewLeaveRequestDto
{
    /// <summary>Approved | Rejected.</summary>
    public string? Status { get; set; }
    public string? ReviewNote { get; set; }
    /// <summary>Tương thích payload cũ { approved, note }.</summary>
    public bool? Approved { get; set; }
    public string? Note { get; set; }
}

/// <summary>Một buổi học còn ghế để đặt học bù.</summary>
public class MakeupSlotDto
{
    public Guid SessionId { get; set; }
    public Guid ClassId { get; set; }
    public string? ClassName { get; set; }
    public string? CourseName { get; set; }
    public DateTime Date { get; set; }
    public int StartMinutes { get; set; }
    public int EndMinutes { get; set; }
    public string? TeacherName { get; set; }
    public string? RoomName { get; set; }
    public string? Topic { get; set; }
    public int RemainingSeats { get; set; }
    public int MaxStudents { get; set; }
}

public class BookMakeupDto
{
    public Guid CreditId { get; set; }
    public Guid SessionId { get; set; }
}
