using LINGYUN.Abp.Identity.Session;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;
using OpenIddict.Abstractions;
using OpenIddict.Server;
using System;
using System.Linq;
using System.Security.Claims;
using System.Security.Principal;
using System.Threading.Tasks;
using Volo.Abp.MultiTenancy;
using Volo.Abp.Security.Claims;

namespace LINGYUN.Abp.Account.Web.OpenIddict.Handlers;

/// <summary>
/// Tạo phiên người dùng cho các grant cấp token trực tiếp (password và các
/// extension grant như portal/phone_verify/link_user/impersonation...).
///
/// Trước đây session_id chỉ được tạo khi đăng nhập cookie
/// (OpenIddictSessionAuthenticationService.SignInAsync) và truyền vào token ở
/// authorize flow (AuthorizeController), nên token password grant không bao
/// giờ có session_id. Trong khi đó ValidationTokenCheckIdentitySession và
/// AbpIdentitySessionDynamicClaimsPrincipalContributor bắt buộc session hợp
/// lệ, khiến mọi API authorized trả 401 với token password grant (Vue legacy,
/// vben5/react khi login bằng password...).
///
/// Handler này chạy ở ProcessSignIn (trước khi OpenIddict gắn token): nếu
/// principal có người dùng thật mà chưa có session_id thì tạo session mới,
/// thêm claim vào access/identity token và lưu session giống đường cookie.
/// Principal đã có session (authorize flow, refresh token giữ session cũ)
/// được giữ nguyên để revoke/đổi mật khẩu còn hiệu lực. Client credentials
/// (không có user) bị bỏ qua.
/// </summary>
public class ProcessSignInIdentitySession : IOpenIddictServerHandler<OpenIddictServerEvents.ProcessSignInContext>
{
    public ILogger<ProcessSignInIdentitySession> Logger { protected get; set; }
    protected ICurrentTenant CurrentTenant { get; }
    protected IIdentitySessionManager IdentitySessionManager { get; }

    public static OpenIddictServerHandlerDescriptor Descriptor { get; }
        = OpenIddictServerHandlerDescriptor.CreateBuilder<OpenIddictServerEvents.ProcessSignInContext>()
            .UseScopedHandler<ProcessSignInIdentitySession>()
            .SetOrder(OpenIddictServerHandlers.ValidateSignInDemand.Descriptor.Order + 500)
            .SetType(OpenIddictServerHandlerType.Custom)
            .Build();

    public ProcessSignInIdentitySession(
        ICurrentTenant currentTenant,
        IIdentitySessionManager identitySessionManager)
    {
        CurrentTenant = currentTenant;
        IdentitySessionManager = identitySessionManager;
        Logger = NullLogger<ProcessSignInIdentitySession>.Instance;
    }

    public async virtual ValueTask HandleAsync(OpenIddictServerEvents.ProcessSignInContext context)
    {
        var principal = context.Principal;
        if (principal == null)
        {
            return;
        }

        var claimsIdentity = principal.Identities.FirstOrDefault();
        // Principal của token grant có thể chỉ mang "sub" (chưa map sang
        // NameIdentifier) tùy đường tạo principal, nên kiểm tra cả hai.
        var hasUser = principal.FindUserId().HasValue
            || Guid.TryParse(principal.FindFirstValue(OpenIddictConstants.Claims.Subject), out _)
            || Guid.TryParse(principal.FindFirstValue(ClaimTypes.NameIdentifier), out _);
        if (claimsIdentity == null || !hasUser)
        {
            return;
        }

        var sessionClaim = claimsIdentity.FindFirst(AbpClaimTypes.SessionId);
        if (sessionClaim == null || sessionClaim.Value.IsNullOrWhiteSpace())
        {
            Logger.LogInformation(
                "Creating identity session for token grant {GrantType} client {ClientId}",
                context.Request?.GrantType,
                context.Request?.ClientId);
            claimsIdentity.AddClaim(new Claim(AbpClaimTypes.SessionId, Guid.NewGuid().ToString())
                .SetDestinations(
                    OpenIddictConstants.Destinations.AccessToken,
                    OpenIddictConstants.Destinations.IdentityToken));
        }
        else
        {
            // Principal có thể đã mang session_id nhưng claim chưa có
            // destination (vd đường tạo principal của token grant chỉ thêm
            // claim vào principal cho refresh token, không vào access
            // token): bổ sung destination để access token mang session_id,
            // nếu không validation phía API sẽ reject 401 vì thiếu session.
            sessionClaim.SetDestinations(
                OpenIddictConstants.Destinations.AccessToken,
                OpenIddictConstants.Destinations.IdentityToken);
        }

        var tenantId = principal.FindTenantId();
        using (CurrentTenant.Change(tenantId))
        {
            await IdentitySessionManager.SaveSessionAsync(
                context.Request?.ClientId,
                principal,
                context.CancellationToken);
        }
    }
}
