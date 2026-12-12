using LINGYUN.Abp.EnglishCenter.Learning;
using Shouldly;
using Xunit;

namespace LINGYUN.Abp.EnglishCenter.Tests;

/// <summary>B6: khóa đáp án lần check đầu tiên + đáp án khóa thắng khi submit.</summary>
public class CheckedAnswerRulesTests
{
    private static readonly Guid Q1 = Guid.Parse("11111111-1111-1111-1111-111111111111");
    private static readonly Guid Q2 = Guid.Parse("22222222-2222-2222-2222-222222222222");

    [Fact]
    public void Parse_Should_Return_Empty_For_Null_Empty_Or_Broken_Json()
    {
        CheckedAnswerRules.Parse(null).ShouldBeEmpty();
        CheckedAnswerRules.Parse("").ShouldBeEmpty();
        CheckedAnswerRules.Parse("not-json").ShouldBeEmpty();
        CheckedAnswerRules.Parse("[]").ShouldBeEmpty();
    }

    [Fact]
    public void Serialize_Parse_Should_RoundTrip()
    {
        var map = new Dictionary<Guid, CheckedAnswerEntry>
        {
            [Q1] = new() { UserAnswerJson = "{\"optionIds\":[\"a\"]}", IsCorrect = true, TimeSpentSeconds = 7 },
            [Q2] = new() { UserAnswerJson = "{\"text\":\"went\"}", IsCorrect = false, TimeSpentSeconds = 12 }
        };

        var parsed = CheckedAnswerRules.Parse(CheckedAnswerRules.Serialize(map));

        parsed.Count.ShouldBe(2);
        parsed[Q1].UserAnswerJson.ShouldBe("{\"optionIds\":[\"a\"]}");
        parsed[Q1].IsCorrect.ShouldBeTrue();
        parsed[Q1].TimeSpentSeconds.ShouldBe(7);
        parsed[Q2].IsCorrect.ShouldBeFalse();
        CheckedAnswerRules.Count(parsed).ShouldBe((2, 1));
    }

    [Fact]
    public void Lock_First_Time_Should_Store_And_Not_Be_AlreadyChecked()
    {
        var map = new Dictionary<Guid, CheckedAnswerEntry>();
        var entry = new CheckedAnswerEntry { UserAnswerJson = "{\"optionIds\":[\"b\"]}", IsCorrect = false, TimeSpentSeconds = 5 };

        var locked = CheckedAnswerRules.Lock(map, Q1, entry, out var alreadyChecked);

        alreadyChecked.ShouldBeFalse();
        locked.ShouldBeSameAs(entry);
        map[Q1].ShouldBeSameAs(entry);
    }

    [Fact]
    public void Lock_Second_Time_Should_Keep_First_Answer_Even_If_New_One_Is_Correct()
    {
        var map = new Dictionary<Guid, CheckedAnswerEntry>();
        CheckedAnswerRules.Lock(map, Q1,
            new CheckedAnswerEntry { UserAnswerJson = "{\"optionIds\":[\"b\"]}", IsCorrect = false, TimeSpentSeconds = 5 },
            out _);

        // Học viên xem đáp án đúng rồi check lại với đáp án đúng: vẫn bị khóa bản sai.
        var locked = CheckedAnswerRules.Lock(map, Q1,
            new CheckedAnswerEntry { UserAnswerJson = "{\"optionIds\":[\"a\"]}", IsCorrect = true, TimeSpentSeconds = 1 },
            out var alreadyChecked);

        alreadyChecked.ShouldBeTrue();
        locked.UserAnswerJson.ShouldBe("{\"optionIds\":[\"b\"]}");
        locked.IsCorrect.ShouldBeFalse();
        locked.TimeSpentSeconds.ShouldBe(5);
        map.Count.ShouldBe(1);
    }

    [Fact]
    public void ResolveForSubmit_Locked_Answer_Should_Win_Over_Submitted()
    {
        var locked = new CheckedAnswerEntry { UserAnswerJson = "{\"optionIds\":[\"b\"]}", IsCorrect = false, TimeSpentSeconds = 5 };

        var (answer, time) = CheckedAnswerRules.ResolveForSubmit(locked, "{\"optionIds\":[\"a\"]}", 9);

        answer.ShouldBe("{\"optionIds\":[\"b\"]}");
        time.ShouldBe(9); // submit có thời gian > 0 thì giữ thời gian submit
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-3)]
    public void ResolveForSubmit_Locked_Should_Provide_Time_When_Submit_Missing_Or_Zero(int submittedTime)
    {
        var locked = new CheckedAnswerEntry { UserAnswerJson = "{\"text\":\"went\"}", IsCorrect = true, TimeSpentSeconds = 14 };

        var (answer, time) = CheckedAnswerRules.ResolveForSubmit(locked, null, submittedTime);

        answer.ShouldBe("{\"text\":\"went\"}");
        time.ShouldBe(14);
    }

    [Fact]
    public void ResolveForSubmit_Without_Lock_Should_Keep_Submitted_Answer()
    {
        CheckedAnswerRules.ResolveForSubmit(null, "{\"optionIds\":[\"a\"]}", 3)
            .ShouldBe(("{\"optionIds\":[\"a\"]}", 3));
        CheckedAnswerRules.ResolveForSubmit(null, null, 0).ShouldBe(("{}", 0));
        CheckedAnswerRules.ResolveForSubmit(null, "", -1).ShouldBe(("{}", 0));
    }
}
