using LINGYUN.Abp.EnglishCenter.Providers;
using Shouldly;
using Xunit;

namespace LINGYUN.Abp.EnglishCenter.Tests;

public class VietQrPayloadBuilderTests
{
    [Fact]
    public void Build_Should_Create_Valid_Dynamic_Payload_With_Crc()
    {
        var payload = VietQrPayloadBuilder.Build("970436", "0123456789", "ENGLISH CENTER DEMO", 5600000, "EC PAY-001");
        payload.ShouldStartWith("000201010212");
        payload.ShouldContain("A000000727");
        payload.ShouldContain("970436");
        payload.ShouldContain("0123456789");
        payload.ShouldContain("5303704");
        payload.ShouldContain("54075600000");
        payload.ShouldContain("5802VN");
        var crcPart = payload[..^4];
        var expected = VietQrPayloadBuilder.Crc16(crcPart).ToString("X4");
        payload[^4..].ShouldBe(expected);
        crcPart.ShouldEndWith("6304");
    }

    [Fact]
    public void RemoveDiacritics_Should_Strip_Vietnamese_Marks()
    {
        VietQrPayloadBuilder.RemoveDiacritics("Trung tâm Anh ngữ").ShouldBe("Trung tam Anh ngu");
    }
}

public class FsrsSchedulerTests
{
    private static SrsCard NewCard() => new(Guid.NewGuid())
    {
        StudentId = Guid.NewGuid(), Front = "apple", Back = "quả táo", DueAt = DateTime.UtcNow, State = "New"
    };

    [Fact]
    public void Review_Good_Should_Schedule_Future_Review()
    {
        var now = DateTime.UtcNow;
        var result = FsrsScheduler.Review(NewCard(), 3, now);
        result.Stability.ShouldBeGreaterThan(0);
        result.DueAt.ShouldBeGreaterThan(now.AddHours(12));
    }

    [Fact]
    public void Review_Again_Should_Schedule_Soon_And_Reduce_Stability()
    {
        var now = DateTime.UtcNow;
        var card = NewCard();
        card.Reps = 3;
        card.Stability = 10;
        card.Difficulty = 5;
        card.LastReviewAt = now.AddDays(-10);
        var result = FsrsScheduler.Review(card, 1, now);
        result.Stability.ShouldBeLessThan(10);
        result.DueAt.ShouldBeLessThan(now.AddHours(1));
        result.State.ShouldBe("Relearning");
    }

    [Fact]
    public void Review_Easy_Should_Give_Longer_Interval_Than_Good()
    {
        var now = DateTime.UtcNow;
        var good = FsrsScheduler.Review(NewCard(), 3, now);
        var easy = FsrsScheduler.Review(NewCard(), 4, now);
        easy.DueAt.ShouldBeGreaterThan(good.DueAt);
    }
}
