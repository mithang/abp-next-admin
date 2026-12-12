namespace LINGYUN.Abp.EnglishCenter.Dtos;

/// <summary>
/// Báo cáo định kỳ gửi phụ huynh (B7), tính on-the-fly theo kỳ week/month.
/// JSON camelCase đúng contract GET /api/english-center/parent/reports/periodic.
/// </summary>
public class PeriodicParentReportDto
{
    /// <summary>"week" | "month".</summary>
    public string Period { get; set; } = "week";

    /// <summary>Đầu kỳ 00:00 giờ Việt Nam (ngày đầu của kỳ).</summary>
    public DateTime PeriodStart { get; set; }

    /// <summary>Cuối kỳ 23:59:59 giờ Việt Nam (ngày cuối của kỳ, thường là hôm nay).</summary>
    public DateTime PeriodEnd { get; set; }

    public DateTime GeneratedAt { get; set; }
    public StudentProfileDto Student { get; set; } = new();
    public PeriodicAttendanceDto Attendance { get; set; } = new();
    public PeriodicHomeworkDto Homework { get; set; } = new();
    public PeriodicLearningDto Learning { get; set; } = new();
    public List<MasteryDto> Mastery { get; set; } = [];
    public List<string> Strengths { get; set; } = [];
    public List<string> Weaknesses { get; set; } = [];
    public List<PeriodicTeacherCommentDto> TeacherComments { get; set; } = [];
    public decimal OutstandingAmount { get; set; }
    public int RemainingSessions { get; set; }
    public List<SessionDto> UpcomingSessions { get; set; } = [];
    public List<string> HighlightsVi { get; set; } = [];
    public List<string> ConcernsVi { get; set; } = [];
    public List<string> RecommendationsVi { get; set; } = [];
    public string SummaryVi { get; set; } = string.Empty;
    public string SummaryEn { get; set; } = string.Empty;

    /// <summary>Text ngắn copy gửi Zalo (chỉ số liệu học tập, không kèm nợ học phí).</summary>
    public string ShareTextVi { get; set; } = string.Empty;
}

public class PeriodicAttendanceDto
{
    public int Present { get; set; }
    public int Late { get; set; }
    public int Online { get; set; }
    public int AbsentExcused { get; set; }
    public int AbsentUnexcused { get; set; }
    public int Total { get; set; }

    /// <summary>(Present+Late+Online)/Total * 100, làm tròn 2 chữ số; Total=0 thì 0.</summary>
    public double Rate { get; set; }
}

public class PeriodicHomeworkDto
{
    /// <summary>Số bài trong kỳ đã có bài nộp (distinct homework).</summary>
    public int Submitted { get; set; }

    /// <summary>Bài giao cho lớp đang học của học viên, hạn nộp (DueAt) trong kỳ.</summary>
    public int Total { get; set; }
    public double Rate { get; set; }

    /// <summary>Điểm trung bình các bài đã chấm trong kỳ; null nếu chưa có bài nào được chấm.</summary>
    public double? AverageScore { get; set; }
}

public class PeriodicLearningDto
{
    public int AttemptsCompleted { get; set; }
    public int QuestionsAnswered { get; set; }
    public int CorrectCount { get; set; }
    public double CorrectRate { get; set; }

    /// <summary>CorrectCount * 10 — cùng công thức cộng XP của LearnerEngine.</summary>
    public int XpEarned { get; set; }
    public int StarsEarned { get; set; }
}

public class PeriodicTeacherCommentDto
{
    public DateTime Date { get; set; }

    /// <summary>"homework" | "attendance".</summary>
    public string Source { get; set; } = string.Empty;
    public string Text { get; set; } = string.Empty;
}
