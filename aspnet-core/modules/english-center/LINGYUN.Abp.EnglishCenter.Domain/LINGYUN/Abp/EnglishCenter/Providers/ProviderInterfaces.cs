namespace LINGYUN.Abp.EnglishCenter.Providers;

/// <summary>Cổng thanh toán ngoài (VNPay/MoMo). Chưa cấu hình key thì IsConfigured=false, không giả lập production.</summary>
public interface IEcPaymentProvider
{
    string Name { get; }
    bool IsConfigured(IReadOnlyDictionary<string, string?> settings);
    Task<string> CreatePaymentUrlAsync(IReadOnlyDictionary<string, string?> settings, Guid paymentId, decimal amount, string description, string? returnUrl);
}

/// <summary>AI bổ sung trên AIManagement: quota quản lý ở app service, provider chỉ gọi model khi có key.</summary>
public interface IEcAiProvider
{
    bool IsConfigured(IReadOnlyDictionary<string, string?> settings);
    bool IsSpeechConfigured(IReadOnlyDictionary<string, string?> settings);
    Task<string> CompleteAsync(IReadOnlyDictionary<string, string?> settings, string systemPrompt, string userPrompt);
    Task<string> PronunciationAsync(IReadOnlyDictionary<string, string?> settings, string targetText, string? audioBase64, string? transcript);
}

/// <summary>Kênh Zalo OA/ZBS cho phụ huynh. Trống cấu hình thì tắt an toàn.</summary>
public interface IEcZaloChannel
{
    bool IsConfigured(IReadOnlyDictionary<string, string?> settings);
    Task SendAsync(IReadOnlyDictionary<string, string?> settings, string recipient, string? templateId, string content);
}
