namespace LINGYUN.Abp.EnglishCenter.Dtos;

/// <summary>
/// Học viên nguy cơ bỏ học (B8), JSON camelCase đúng contract
/// GET /api/english-center/reports/at-risk/students.
/// </summary>
public class AtRiskStudentDto
{
    public Guid StudentId { get; set; }
    public string StudentCode { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public Guid? BranchId { get; set; }
    public List<string> ClassNames { get; set; } = [];

    /// <summary>Điểm nguy cơ 0-100 (cộng tín hiệu, cap 100).</summary>
    public int Score { get; set; }

    /// <summary>"low" | "medium" | "high" | "critical".</summary>
    public string Level { get; set; } = "low";
    public List<AtRiskReasonDto> Reasons { get; set; } = [];
    public int Absent30 { get; set; }

    /// <summary>Tỉ lệ chuyên cần 30 ngày 0-100; null khi chưa có điểm danh trong 30 ngày.</summary>
    public double? AttendanceRate30 { get; set; }

    /// <summary>Số bài tập quá hạn chưa nộp.</summary>
    public int HomeworkMissing { get; set; }

    /// <summary>Mastery trung bình; null khi chưa có dữ liệu mastery.</summary>
    public double? MasteryAvg { get; set; }
    public decimal OutstandingAmount { get; set; }
    public decimal OverdueAmount { get; set; }
    public int RemainingSessions { get; set; }

    /// <summary>Lần luyện tập gần nhất trên app; null khi chưa từng.</summary>
    public DateTime? LastLearningAt { get; set; }
    public int OpenTaskCount { get; set; }
    public Guid? LatestOpenTaskId { get; set; }
}

public class AtRiskReasonDto
{
    public string Code { get; set; } = string.Empty;
    public string LabelVi { get; set; } = string.Empty;
    public string LabelEn { get; set; } = string.Empty;
    public int Points { get; set; }
}

/// <summary>Việc chăm sóc học viên nguy cơ (B8).</summary>
public class StudentCareTaskDto
{
    public Guid Id { get; set; }
    public Guid StudentId { get; set; }
    public string StudentName { get; set; } = string.Empty;
    public string StudentCode { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public List<string> ReasonCodes { get; set; } = [];
    public int RiskScore { get; set; }

    /// <summary>"low" | "medium" | "high" | "critical".</summary>
    public string RiskLevel { get; set; } = "low";

    /// <summary>"Low" | "Normal" | "High" | "Urgent".</summary>
    public string Priority { get; set; } = "Normal";

    /// <summary>"Open" | "InProgress" | "Done" | "Cancelled".</summary>
    public string Status { get; set; } = "Open";
    public Guid? AssigneeUserId { get; set; }
    public string? AssigneeName { get; set; }
    public DateTime? DueAt { get; set; }
    public string? Note { get; set; }
    public string? Outcome { get; set; }
    public DateTime? CompletedAt { get; set; }
    public DateTime CreationTime { get; set; }

    /// <summary>true khi POST trả về việc đang mở sẵn có thay vì tạo mới.</summary>
    public bool AlreadyExisted { get; set; }
}

public class CreateStudentCareTaskDto
{
    public Guid StudentId { get; set; }
    public string? Title { get; set; }
    public Guid? AssigneeUserId { get; set; }
    public string? AssigneeName { get; set; }
    public DateTime? DueAt { get; set; }

    /// <summary>"Low" | "Normal" | "High" | "Urgent"; trống = theo mức nguy cơ.</summary>
    public string? Priority { get; set; }
    public string? Note { get; set; }
}

public class UpdateStudentCareTaskDto
{
    /// <summary>"Open" | "InProgress" | "Done" | "Cancelled"; trống = giữ nguyên.</summary>
    public string? Status { get; set; }
    public Guid? AssigneeUserId { get; set; }
    public string? AssigneeName { get; set; }
    public DateTime? DueAt { get; set; }
    public string? Priority { get; set; }
    public string? Note { get; set; }
    public string? Outcome { get; set; }
}

public class GenerateStudentCareTasksDto
{
    /// <summary>"medium" | "high" | "critical"; trống = "high".</summary>
    public string? MinLevel { get; set; }
}

public class GenerateStudentCareTasksResultDto
{
    public int CreatedCount { get; set; }
    public int SkippedCount { get; set; }
    public List<StudentCareTaskDto> Items { get; set; } = [];
}
