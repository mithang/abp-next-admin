using Volo.Abp.Authorization.Permissions;
using Volo.Abp.Localization;

namespace LINGYUN.Abp.EnglishCenter.Gamification;

public static class GamificationPermissions
{
    public const string GroupName = "EnglishCenter";

    public static class Gamification
    {
        public const string Default = GroupName + ".Gamification";
        public const string Play = Default + ".Play";
        public const string Manage = Default + ".Manage";
    }
}

/// <summary>Permission provider riêng Gamification (xem ghi chú ở LearningPermissionDefinitionProvider).</summary>
public class GamificationPermissionDefinitionProvider : PermissionDefinitionProvider
{
    public override void Define(IPermissionDefinitionContext context)
    {
        var group = context.GetGroupOrNull(GamificationPermissions.GroupName)
                    ?? context.AddGroup(GamificationPermissions.GroupName, new FixedLocalizableString("English Center"));

        var gamification = group.AddPermission(GamificationPermissions.Gamification.Default,
            new FixedLocalizableString("Gamification"));
        gamification.AddChild(GamificationPermissions.Gamification.Play,
            new FixedLocalizableString("Điểm danh, thú cưng, shop, battle, nhóm gia đình"));
        gamification.AddChild(GamificationPermissions.Gamification.Manage,
            new FixedLocalizableString("Cấu hình tim/linh thạch, kích hoạt hội viên"));
    }
}
