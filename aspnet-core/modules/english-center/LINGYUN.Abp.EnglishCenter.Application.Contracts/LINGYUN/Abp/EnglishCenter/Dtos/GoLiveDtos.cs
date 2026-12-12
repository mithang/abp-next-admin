namespace LINGYUN.Abp.EnglishCenter.Dtos;

/// <summary>
/// Trạng thái go-live cho admin (B17): checklist máy đọc được, chỉ bool/số đếm,
/// KHÔNG bao giờ chứa secret/giá trị key. overallReady=true khi không còn blocker.
/// </summary>
public class GoLiveStatusDto
{
    public string Environment { get; set; } = string.Empty;
    public bool IsProduction { get; set; }
    public bool SeedDemoDataEnabled { get; set; }
    public bool AllowDemoDataInProduction { get; set; }
    /// <summary>DemoPassword còn mặc định hay không (chỉ bool).</summary>
    public bool DemoPasswordIsDefault { get; set; }
    public int DemoUserCount { get; set; }
    public bool VietQrConfigured { get; set; }
    public bool ZaloConfigured { get; set; }
    public bool AiConfigured { get; set; }
    public bool AiSpeechConfigured { get; set; }
    public bool VnPayConfigured { get; set; }
    public bool MoMoConfigured { get; set; }
    public bool PushConfigured { get; set; }
    public int BranchCount { get; set; }
    public int BranchesWithVietQrCount { get; set; }
    public int RoleCount { get; set; }
    public int ExpectedRoleCount { get; set; }
    public int StudentCount { get; set; }
    public bool OverallReady { get; set; }
    public DateTime CheckedAt { get; set; }
    public List<GoLiveCheckItemDto> Items { get; set; } = [];
}

public class GoLiveCheckItemDto
{
    public string Key { get; set; } = string.Empty;
    /// <summary>ok | warn | blocker</summary>
    public string Severity { get; set; } = string.Empty;
    public bool? Configured { get; set; }
    public string TitleVi { get; set; } = string.Empty;
    public string TitleEn { get; set; } = string.Empty;
    public string MessageVi { get; set; } = string.Empty;
    public string MessageEn { get; set; } = string.Empty;
    public string? HintVi { get; set; }
    public string? HintEn { get; set; }
}
