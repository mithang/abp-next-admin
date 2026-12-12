using LINGYUN.Abp.EnglishCenter.Stories;
using Shouldly;
using Xunit;

namespace LINGYUN.Abp.EnglishCenter.Tests;

public class StoryRulesTests
{
    private const string ValidScript = """
        [
          {"role":"Linh","textEn":"Hello!","textVi":"Xin chào!","voicePitch":1.2,"voiceRate":0.9},
          {"role":"Nam","textEn":"Hi, Linh.","textVi":"Chào Linh."}
        ]
        """;

    private const string ValidQuestions = """
        [
          {"questionVi":"Câu 1?","questionEn":"Question 1?","options":["A","B","C","D"],"correctIndex":1},
          {"questionVi":"Câu 2?","questionEn":"Question 2?","options":["A","B","C","D"],"correctIndex":0},
          {"questionVi":"Câu 3?","questionEn":"Question 3?","options":["A","B","C","D"],"correctIndex":3}
        ]
        """;

    [Fact]
    public void TryParseScript_Valid_Fills_TtsText_And_Default_Voice()
    {
        StoryRules.TryParseScript(ValidScript, out var bubbles, out var error).ShouldBeTrue();
        error.ShouldBeNull();
        bubbles.Count.ShouldBe(2);
        bubbles[1].TtsText.ShouldBe("Hi, Linh.");
        bubbles[1].VoicePitch.ShouldBe(1);
        bubbles[1].VoiceRate.ShouldBe(1);
    }

    [Theory]
    [InlineData("")]
    [InlineData("[]")]
    [InlineData("not json")]
    [InlineData("""[{"role":"","textEn":"Hello","textVi":"Xin chào"}]""")]
    [InlineData("""[{"role":"Linh","textEn":"","textVi":"Xin chào"}]""")]
    [InlineData("""[{"role":"Linh","textEn":"Hello","textVi":"Xin chào","voicePitch":3}]""")]
    [InlineData("""[{"role":"Linh","textEn":"Hello","textVi":"Xin chào","voiceRate":0.1}]""")]
    public void TryParseScript_Invalid_Returns_Vietnamese_Error(string json)
    {
        StoryRules.TryParseScript(json, out _, out var error).ShouldBeFalse();
        error.ShouldNotBeNullOrWhiteSpace();
    }

    [Fact]
    public void TryParseVocabulary_Empty_Is_Allowed_But_Bad_Item_Is_Not()
    {
        StoryRules.TryParseVocabulary(null, out var empty, out _).ShouldBeTrue();
        empty.ShouldBeEmpty();
        StoryRules.TryParseVocabulary(
            """[{"word":"apple","meaningVi":"quả táo"}]""", out var vocab, out _).ShouldBeTrue();
        vocab[0].Word.ShouldBe("apple");
        StoryRules.TryParseVocabulary(
            """[{"word":"","meaningVi":"quả táo"}]""", out _, out var error).ShouldBeFalse();
        error.ShouldNotBeNullOrWhiteSpace();
    }

    [Theory]
    [InlineData("""[{"questionVi":"Q?","options":["A"],"correctIndex":0}]""")]
    [InlineData("""[{"questionVi":"Q?","options":["A","B"],"correctIndex":2}]""")]
    [InlineData("""[{"questionVi":"Q?","options":["A","B"],"correctIndex":-1}]""")]
    [InlineData("""[{"questionVi":"","questionEn":"","options":["A","B"],"correctIndex":0}]""")]
    [InlineData("[]")]
    public void TryParseQuestions_Invalid_Returns_Error(string json)
    {
        StoryRules.TryParseQuestions(json, out _, out var error).ShouldBeFalse();
        error.ShouldNotBeNullOrWhiteSpace();
    }

    [Fact]
    public void TryGrade_All_Correct_Scores_100_And_Passes()
    {
        StoryRules.TryParseQuestions(ValidQuestions, out var questions, out _).ShouldBeTrue();
        StoryRules.TryGrade(questions, [1, 0, 3], out var correct, out var score, out _).ShouldBeTrue();
        correct.ShouldBe(3);
        score.ShouldBe(100);
        StoryRules.IsPassed(score).ShouldBeTrue();
    }

    [Fact]
    public void TryGrade_Two_Of_Three_Scores_67_And_Passes_One_Of_Three_Fails()
    {
        StoryRules.TryParseQuestions(ValidQuestions, out var questions, out _).ShouldBeTrue();
        StoryRules.TryGrade(questions, [1, 0, 0], out _, out var score, out _).ShouldBeTrue();
        score.ShouldBe(67);
        StoryRules.IsPassed(score).ShouldBeTrue();
        StoryRules.TryGrade(questions, [1, 1, 1], out _, out var failScore, out _).ShouldBeTrue();
        failScore.ShouldBe(33);
        StoryRules.IsPassed(failScore).ShouldBeFalse();
    }

    [Theory]
    [InlineData(new int[0])]
    [InlineData(new[] { 1, 0 })]
    [InlineData(new[] { 1, 0, 3, 2 })]
    [InlineData(new[] { 1, 0, 9 })]
    [InlineData(new[] { 1, 0, -1 })]
    public void TryGrade_Bad_Answers_Returns_Vietnamese_Error(int[] answers)
    {
        StoryRules.TryParseQuestions(ValidQuestions, out var questions, out _).ShouldBeTrue();
        StoryRules.TryGrade(questions, answers, out _, out _, out var error).ShouldBeFalse();
        error.ShouldNotBeNullOrWhiteSpace();
    }

    [Fact]
    public void DailyIndex_Is_Deterministic_And_Rotates_By_Day()
    {
        var day = new DateOnly(2026, 12, 12);
        StoryRules.DailyIndex(day, 8).ShouldBe(StoryRules.DailyIndex(day, 8));
        StoryRules.DailyIndex(day.AddDays(1), 8)
            .ShouldBe((StoryRules.DailyIndex(day, 8) + 1) % 8);
        StoryRules.DailyIndex(day, 0).ShouldBe(-1);
        StoryRules.DailyIndex(day, 1).ShouldBe(0);
    }

    [Fact]
    public void CountJsonArray_Handles_Broken_Json()
    {
        StoryRules.CountJsonArray(ValidScript).ShouldBe(2);
        StoryRules.CountJsonArray("broken").ShouldBe(0);
        StoryRules.CountJsonArray(null).ShouldBe(0);
        StoryRules.CountJsonArray("""{"a":1}""").ShouldBe(0);
    }

    [Fact]
    public void Seed_Stories_Are_Valid_And_Cover_All_Stages()
    {
        // Seed data nằm ở Domain (Seed) — kiểm chứng qua serialize/parse lại
        // bằng đúng luật server dùng khi admin tạo truyện.
        var stories = LINGYUN.Abp.EnglishCenter.Seed.StorySeedData.Stories;
        stories.Count.ShouldBe(8);
        stories.Select(x => x.TitleEn).Distinct().Count().ShouldBe(8);
        foreach (var stage in new[] { 1, 2, 3, 4 })
            stories.Count(x => (int)x.Stage == stage).ShouldBe(2);
        foreach (var story in stories)
        {
            story.Script.Count.ShouldBeInRange(8, 12);
            story.Script.Select(b => b.Role).Distinct().Count().ShouldBe(2);
            story.Vocabulary.Count.ShouldBeInRange(5, 8);
            story.Questions.Count.ShouldBe(3);
            story.Questions.ShouldAllBe(q => q.Options.Count == 4);
            story.XpReward.ShouldBeInRange(20, 50);
            story.SpiritStoneReward.ShouldBeInRange(2, 5);
            StoryRules.TryParseScript(StoryRules.Serialize(story.Script), out _, out _).ShouldBeTrue();
            StoryRules.TryParseVocabulary(StoryRules.Serialize(story.Vocabulary), out _, out _).ShouldBeTrue();
            StoryRules.TryParseQuestions(StoryRules.Serialize(story.Questions), out _, out _).ShouldBeTrue();
        }
    }
}
