using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace LINGYUN.Abp.EnglishCenter.Providers;

internal static class SettingHelper
{
    public static string? Get(IReadOnlyDictionary<string, string?> s, string k)
        => s.TryGetValue(k, out var v) && !string.IsNullOrWhiteSpace(v) ? v : null;
}

/// <summary>VNPay: URL thanh toán ký HMAC-SHA512 khi có TmnCode/HashSecret; trống thì tắt an toàn.</summary>
public class VnPayProvider : IEcPaymentProvider, ITransientDependency
{
    public string Name => "VNPay";
    public bool IsConfigured(IReadOnlyDictionary<string, string?> settings)
        => SettingHelper.Get(settings, "Payment:VnPay:TmnCode") != null &&
           SettingHelper.Get(settings, "Payment:VnPay:HashSecret") != null;

    public Task<string> CreatePaymentUrlAsync(IReadOnlyDictionary<string, string?> settings, Guid paymentId, decimal amount, string description, string? returnUrl)
    {
        var baseUrl = SettingHelper.Get(settings, "Payment:VnPay:BaseUrl") ?? "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html";
        var parameters = new SortedDictionary<string, string>
        {
            ["vnp_Version"] = "2.1.0", ["vnp_Command"] = "pay",
            ["vnp_TmnCode"] = SettingHelper.Get(settings, "Payment:VnPay:TmnCode")!,
            ["vnp_Amount"] = ((long)(amount * 100)).ToString(),
            ["vnp_CreateDate"] = DateTime.UtcNow.AddHours(7).ToString("yyyyMMddHHmmss"),
            ["vnp_CurrCode"] = "VND", ["vnp_IpAddr"] = "127.0.0.1", ["vnp_Locale"] = "vn",
            ["vnp_OrderInfo"] = description, ["vnp_OrderType"] = "other",
            ["vnp_ReturnUrl"] = returnUrl ?? SettingHelper.Get(settings, "Payment:VnPay:ReturnUrl") ?? "http://localhost:3200/payment/return",
            ["vnp_TxnRef"] = paymentId.ToString("N")
        };
        var query = string.Join("&", parameters.Select(p => $"{p.Key}={Uri.EscapeDataString(p.Value)}"));
        using var hmac = new HMACSHA512(Encoding.UTF8.GetBytes(SettingHelper.Get(settings, "Payment:VnPay:HashSecret")!));
        var hash = Convert.ToHexString(hmac.ComputeHash(Encoding.UTF8.GetBytes(query))).ToLowerInvariant();
        return Task.FromResult($"{baseUrl}?{query}&vnp_SecureHash={hash}");
    }
}

/// <summary>MoMo: yêu cầu thanh toán ký HMAC-SHA256, gọi API MoMo khi có PartnerCode/AccessKey/SecretKey.</summary>
public class MoMoProvider : IEcPaymentProvider, ITransientDependency
{
    private readonly IHttpClientFactory _httpClientFactory;
    public MoMoProvider(IHttpClientFactory httpClientFactory) => _httpClientFactory = httpClientFactory;
    public string Name => "MoMo";
    public bool IsConfigured(IReadOnlyDictionary<string, string?> settings)
        => SettingHelper.Get(settings, "Payment:MoMo:PartnerCode") != null &&
           SettingHelper.Get(settings, "Payment:MoMo:AccessKey") != null &&
           SettingHelper.Get(settings, "Payment:MoMo:SecretKey") != null;

    public async Task<string> CreatePaymentUrlAsync(IReadOnlyDictionary<string, string?> settings, Guid paymentId, decimal amount, string description, string? returnUrl)
    {
        var partnerCode = SettingHelper.Get(settings, "Payment:MoMo:PartnerCode")!;
        var accessKey = SettingHelper.Get(settings, "Payment:MoMo:AccessKey")!;
        var secretKey = SettingHelper.Get(settings, "Payment:MoMo:SecretKey")!;
        var endpoint = SettingHelper.Get(settings, "Payment:MoMo:Endpoint") ?? "https://test-payment.momo.vn/v2/gateway/api/create";
        var orderId = paymentId.ToString("N");
        var requestId = Guid.NewGuid().ToString("N");
        var redirectUrl = returnUrl ?? SettingHelper.Get(settings, "Payment:MoMo:ReturnUrl") ?? "http://localhost:3200/payment/return";
        var ipnUrl = SettingHelper.Get(settings, "Payment:MoMo:IpnUrl") ?? redirectUrl;
        var amountText = ((long)amount).ToString();
        var raw = $"accessKey={accessKey}&amount={amountText}&extraData=&ipnUrl={ipnUrl}&orderId={orderId}&orderInfo={description}&partnerCode={partnerCode}&redirectUrl={redirectUrl}&requestId={requestId}&requestType=captureWallet";
        using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(secretKey));
        var signature = Convert.ToHexString(hmac.ComputeHash(Encoding.UTF8.GetBytes(raw))).ToLowerInvariant();
        var body = new { partnerCode, accessKey, requestId, amount = amountText, orderId, orderInfo = description, redirectUrl, ipnUrl, extraData = "", requestType = "captureWallet", signature, lang = "vi" };
        var client = _httpClientFactory.CreateClient("EnglishCenter");
        var response = await client.PostAsync(endpoint, new StringContent(JsonSerializer.Serialize(body), Encoding.UTF8, "application/json"));
        var text = await response.Content.ReadAsStringAsync();
        if (!response.IsSuccessStatusCode)
            throw new BusinessException(EnglishCenterErrorCodes.PaymentProviderNotConfigured).WithData("Provider", "MoMo");
        using var doc = JsonDocument.Parse(text);
        return doc.RootElement.TryGetProperty("payUrl", out var payUrl) ? payUrl.GetString() ?? "" : "";
    }
}

/// <summary>
/// AI provider OpenAI-compatible (cùng chuẩn provider của AIManagement workspace):
/// Ai:ApiKey/Ai:BaseUrl/Ai:Model. Chấm phát âm cần Ai:SpeechEndpoint+Ai:SpeechApiKey riêng.
/// </summary>
public class EcAiProvider : IEcAiProvider, ITransientDependency
{
    private readonly IHttpClientFactory _httpClientFactory;
    public EcAiProvider(IHttpClientFactory httpClientFactory) => _httpClientFactory = httpClientFactory;
    public bool IsConfigured(IReadOnlyDictionary<string, string?> settings) => SettingHelper.Get(settings, "Ai:ApiKey") != null;
    public bool IsSpeechConfigured(IReadOnlyDictionary<string, string?> settings)
        => SettingHelper.Get(settings, "Ai:SpeechApiKey") != null && SettingHelper.Get(settings, "Ai:SpeechEndpoint") != null;

    public async Task<string> CompleteAsync(IReadOnlyDictionary<string, string?> settings, string systemPrompt, string userPrompt)
    {
        if (!IsConfigured(settings)) throw new BusinessException(EnglishCenterErrorCodes.AiNotConfigured);
        var baseUrl = (SettingHelper.Get(settings, "Ai:BaseUrl") ?? "https://api.openai.com/v1").TrimEnd('/');
        var model = SettingHelper.Get(settings, "Ai:Model") ?? "gpt-4o-mini";
        var client = _httpClientFactory.CreateClient("EnglishCenter");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", SettingHelper.Get(settings, "Ai:ApiKey"));
        var body = new
        {
            model,
            messages = new[] { new { role = "system", content = systemPrompt }, new { role = "user", content = userPrompt } },
            temperature = 0.4
        };
        var response = await client.PostAsync($"{baseUrl}/chat/completions",
            new StringContent(JsonSerializer.Serialize(body), Encoding.UTF8, "application/json"));
        var text = await response.Content.ReadAsStringAsync();
        if (!response.IsSuccessStatusCode)
            throw new BusinessException(EnglishCenterErrorCodes.AiNotConfigured)
                .WithData("Message", "Nhà cung cấp AI trả lỗi, kiểm tra lại cấu hình khóa/model.");
        using var doc = JsonDocument.Parse(text);
        return doc.RootElement.GetProperty("choices")[0].GetProperty("message").GetProperty("content").GetString() ?? "";
    }

    public async Task<string> PronunciationAsync(IReadOnlyDictionary<string, string?> settings, string targetText, string? audioBase64, string? transcript)
    {
        if (!IsSpeechConfigured(settings)) throw new BusinessException(EnglishCenterErrorCodes.AiNotConfigured);
        var client = _httpClientFactory.CreateClient("EnglishCenter");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", SettingHelper.Get(settings, "Ai:SpeechApiKey"));
        var body = new { targetText, audioBase64, transcript };
        var response = await client.PostAsync(SettingHelper.Get(settings, "Ai:SpeechEndpoint"),
            new StringContent(JsonSerializer.Serialize(body), Encoding.UTF8, "application/json"));
        var text = await response.Content.ReadAsStringAsync();
        if (!response.IsSuccessStatusCode)
            throw new BusinessException(EnglishCenterErrorCodes.AiNotConfigured)
                .WithData("Message", "Nhà cung cấp chấm phát âm trả lỗi, kiểm tra lại cấu hình.");
        return text;
    }
}

/// <summary>Zalo OA/ZBS: gửi qua OA API khi có Zalo:AccessToken; trống thì tắt an toàn.</summary>
public class EcZaloChannel : IEcZaloChannel, ITransientDependency
{
    private readonly IHttpClientFactory _httpClientFactory;
    public EcZaloChannel(IHttpClientFactory httpClientFactory) => _httpClientFactory = httpClientFactory;
    public bool IsConfigured(IReadOnlyDictionary<string, string?> settings)
        => SettingHelper.Get(settings, "Zalo:AccessToken") != null && SettingHelper.Get(settings, "Zalo:Enabled") != "false";

    public async Task SendAsync(IReadOnlyDictionary<string, string?> settings, string recipient, string? templateId, string content)
    {
        if (!IsConfigured(settings)) throw new BusinessException(EnglishCenterErrorCodes.ZaloNotConfigured);
        var endpoint = SettingHelper.Get(settings, "Zalo:Endpoint") ?? "https://openapi.zalo.me/v3.0/oa/message/cs";
        var client = _httpClientFactory.CreateClient("EnglishCenter");
        client.DefaultRequestHeaders.Add("access_token", SettingHelper.Get(settings, "Zalo:AccessToken"));
        object body = string.IsNullOrWhiteSpace(templateId)
            ? new { recipient = new { user_id = recipient }, message = new { text = content } }
            : new { phone = recipient, template_id = templateId, template_data = new { content } };
        var response = await client.PostAsync(endpoint,
            new StringContent(JsonSerializer.Serialize(body), Encoding.UTF8, "application/json"));
        if (!response.IsSuccessStatusCode)
        {
            var text = await response.Content.ReadAsStringAsync();
            throw new BusinessException(EnglishCenterErrorCodes.ZaloNotConfigured)
                .WithData("Message", $"Zalo trả lỗi: {text[..Math.Min(200, text.Length)]}");
        }
    }
}
