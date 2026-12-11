namespace LINGYUN.Abp.EnglishCenter.Dtos;

/// <summary>Ghi nhận một lần liên hệ lead (B5). NextFollowUpAt null = giữ
/// nguyên lịch hẹn; ClearNextFollowUp=true = xoá lịch hẹn.</summary>
public class LogLeadContactDto
{
    public string? Channel { get; set; }
    public string? Note { get; set; }
    public DateTime? NextFollowUpAt { get; set; }
    public bool ClearNextFollowUp { get; set; }
}

/// <summary>GET leads/follow-ups?filter=overdue|today|upcoming|all&amp;mineOnly=&amp;branchId= (UTC).</summary>
public class GetLeadFollowUpsInput
{
    public string? Filter { get; set; } = "all";
    public bool MineOnly { get; set; }
    public Guid? BranchId { get; set; }
}

/// <summary>GET leads/conversion-report?fromDate&amp;toDate&amp;branchId=.</summary>
public class GetLeadConversionReportInput
{
    public DateTime? FromDate { get; set; }
    public DateTime? ToDate { get; set; }
    public Guid? BranchId { get; set; }
}

public class LeadConversionReportDto
{
    public List<LeadConversionRowDto> BySource { get; set; } = [];
    public List<LeadConversionRowDto> ByAssignee { get; set; } = [];
}

public class LeadConversionRowDto
{
    public string Key { get; set; } = string.Empty;
    public string Label { get; set; } = string.Empty;
    public int Total { get; set; }
    public int Enrolled { get; set; }
    public int Lost { get; set; }
    public double ConversionRate { get; set; }
    public double? AvgFirstResponseMinutes { get; set; }
    public int SlaBreached { get; set; }
}

/// <summary>GET leads/check-duplicate?phone=.</summary>
public class LeadDuplicateCheckDto
{
    public bool IsDuplicate { get; set; }
    public string NormalizedPhone { get; set; } = string.Empty;
    public Guid? ExistingLeadId { get; set; }
    public string? ExistingLeadName { get; set; }
    public string? ExistingStage { get; set; }
}
