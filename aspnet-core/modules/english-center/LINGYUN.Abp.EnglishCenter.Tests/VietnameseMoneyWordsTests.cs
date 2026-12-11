using LINGYUN.Abp.EnglishCenter.Finance;
using Shouldly;
using Xunit;

namespace LINGYUN.Abp.EnglishCenter.Tests;

public class VietnameseMoneyWordsTests
{
    [Theory]
    [InlineData(0, "Không đồng")]
    [InlineData(5, "Năm đồng")]
    [InlineData(10, "Mười đồng")]
    [InlineData(11, "Mười một đồng")]
    [InlineData(14, "Mười bốn đồng")]
    [InlineData(15, "Mười lăm đồng")]
    [InlineData(20, "Hai mươi đồng")]
    [InlineData(21, "Hai mươi mốt đồng")]
    [InlineData(24, "Hai mươi tư đồng")]
    [InlineData(25, "Hai mươi lăm đồng")]
    [InlineData(55, "Năm mươi lăm đồng")]
    [InlineData(100, "Một trăm đồng")]
    [InlineData(101, "Một trăm lẻ một đồng")]
    [InlineData(105, "Một trăm lẻ năm đồng")]
    [InlineData(110, "Một trăm mười đồng")]
    [InlineData(115, "Một trăm mười lăm đồng")]
    [InlineData(121, "Một trăm hai mươi mốt đồng")]
    [InlineData(1000, "Một nghìn đồng")]
    [InlineData(1005, "Một nghìn không trăm lẻ năm đồng")]
    [InlineData(1015, "Một nghìn không trăm mười lăm đồng")]
    [InlineData(1100, "Một nghìn một trăm đồng")]
    [InlineData(1500000, "Một triệu năm trăm nghìn đồng")]
    [InlineData(5600000, "Năm triệu sáu trăm nghìn đồng")]
    [InlineData(2000000, "Hai triệu đồng")]
    [InlineData(1000005, "Một triệu không trăm lẻ năm đồng")]
    [InlineData(123456789, "Một trăm hai mươi ba triệu bốn trăm năm mươi sáu nghìn bảy trăm tám mươi chín đồng")]
    [InlineData(1000000000, "Một tỷ đồng")]
    [InlineData(2500000000, "Hai tỷ năm trăm triệu đồng")]
    public void ToWords_Should_Read_Vnd_In_Vietnamese(decimal amount, string expected)
        => VietnameseMoneyWords.ToWords(amount).ShouldBe(expected);

    [Fact]
    public void ToWords_Should_Round_To_Dong_And_Handle_Negative()
    {
        VietnameseMoneyWords.ToWords(1500000.4m).ShouldBe("Một triệu năm trăm nghìn đồng");
        VietnameseMoneyWords.ToWords(-500000m).ShouldBe("Âm năm trăm nghìn đồng");
    }
}
