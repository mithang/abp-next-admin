using Volo.Abp.Authorization.Permissions;
using Volo.Abp.Localization;

namespace LINGYUN.Abp.EnglishCenter.Learning;

public static class LearningPermissions
{
    public const string GroupName = "EnglishCenter";

    public static class Learning
    {
        public const string Default = GroupName + ".Learning";
        public const string Play = Default + ".Play";
    }
}

/// <summary>
/// Permission provider riêng của agent Learning/Gamification.
/// Dùng FixedLocalizableString để không phụ thuộc resource của backend core;
/// core có thể thay bằng LocalizableString.Create&lt;EnglishCenterResource&gt; khi gộp.
/// </summary>
public class LearningPermissionDefinitionProvider : PermissionDefinitionProvider
{
    public override void Define(IPermissionDefinitionContext context)
    {
        var group = context.GetGroupOrNull(LearningPermissions.GroupName)
                    ?? context.AddGroup(LearningPermissions.GroupName, new FixedLocalizableString("English Center"));

        var learning = group.AddPermission(LearningPermissions.Learning.Default,
            new FixedLocalizableString("Học tập game hoá"));
        learning.AddChild(LearningPermissions.Learning.Play,
            new FixedLocalizableString("Chơi chương/game, làm bài"));
    }
}
