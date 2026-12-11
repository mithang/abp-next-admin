using Volo.Abp.Data;
using Volo.Abp.DependencyInjection;
using Volo.Abp.Domain.Repositories;
using Volo.Abp.Guids;

namespace LINGYUN.Abp.EnglishCenter.Gamification;

/// <summary>
/// Seed idempotent Learning/Gamification: 4 học đoạn × 1 unit × 2 chương, 36 câu hỏi đủ 10 loại
/// (nội dung Anh-Việt thật), 12 cấp bậc, thú cưng, shop, thành tựu 4 loại, cấu hình tim/linh thạch.
/// Kiểm tra tồn tại theo Code (stage/unit/chapter/pet/shop/achievement) và ChapterId+Content (question)
/// nên chạy lại nhiều lần không trùng; nếu backend core đã seed học đoạn cùng tên/code thì tái sử dụng.
/// </summary>
public class LearningGamificationDataSeedContributor : IDataSeedContributor, ITransientDependency
{
    private readonly IRepository<CourseStage, Guid> _stageRepo;
    private readonly IRepository<CourseUnit, Guid> _unitRepo;
    private readonly IRepository<CourseChapter, Guid> _chapterRepo;
    private readonly IRepository<Question, Guid> _questionRepo;
    private readonly IRepository<GamificationConfig, Guid> _configRepo;
    private readonly IRepository<LevelDefinition, Guid> _levelRepo;
    private readonly IRepository<PetDefinition, Guid> _petRepo;
    private readonly IRepository<ShopItem, Guid> _shopRepo;
    private readonly IRepository<AchievementDefinition, Guid> _achievementRepo;
    private readonly IGuidGenerator _guidGenerator;

    public LearningGamificationDataSeedContributor(
        IRepository<CourseStage, Guid> stageRepo,
        IRepository<CourseUnit, Guid> unitRepo,
        IRepository<CourseChapter, Guid> chapterRepo,
        IRepository<Question, Guid> questionRepo,
        IRepository<GamificationConfig, Guid> configRepo,
        IRepository<LevelDefinition, Guid> levelRepo,
        IRepository<PetDefinition, Guid> petRepo,
        IRepository<ShopItem, Guid> shopRepo,
        IRepository<AchievementDefinition, Guid> achievementRepo,
        IGuidGenerator guidGenerator)
    {
        _stageRepo = stageRepo; _unitRepo = unitRepo; _chapterRepo = chapterRepo;
        _questionRepo = questionRepo; _configRepo = configRepo; _levelRepo = levelRepo;
        _petRepo = petRepo; _shopRepo = shopRepo; _achievementRepo = achievementRepo;
        _guidGenerator = guidGenerator;
    }

    private class SeedQuestion
    {
        public string Type { get; set; } = default!;
        public string Skill { get; set; } = default!;
        public string PromptVi { get; set; } = default!;
        public string PromptEn { get; set; } = default!;
        public string? Passage { get; set; }
        public string? AudioText { get; set; }
        public string OptionsJson { get; set; } = default!;
        public string CorrectAnswer { get; set; } = default!;
        public string ExplanationVi { get; set; } = default!;
        public string ExplanationEn { get; set; } = default!;
        public string? StoryScriptJson { get; set; }
    }

    public virtual async Task SeedAsync(DataSeedContext context)
    {
        var tenantId = context.TenantId;
        await SeedConfigAsync(tenantId);
        await SeedLevelsAsync(tenantId);
        await SeedPetsAsync(tenantId);
        await SeedShopAsync(tenantId);
        await SeedAchievementsAsync(tenantId);
        await SeedCourseContentAsync(tenantId);
    }

    private async Task SeedConfigAsync(Guid? tenantId)
    {
        if (await _configRepo.CountAsync() > 0) return;
        await _configRepo.InsertAsync(new GamificationConfig(_guidGenerator.Create())
        {
            TenantId = tenantId,
            MaxHearts = 5,
            HeartRefillMinutes = 30,
            DailyFreeHearts = 5,
            RewardedVideoEnabled = false, // tắt khi chưa cấu hình ad provider
            RewardedVideoHearts = 1,
            SpiritStonesPerCorrectAnswer = 2,
            SpiritStonesPerStar = 5,
            CheckInRewardSpiritStones = 10,
            MakeupCheckInCostSpiritStones = 50,
            PetFeedCostSpiritStones = 10,
            WrongAnswerCapacityFree = 100,
            WrongAnswerCapacityPremium = 1000,
            BattleInviteExpireMinutes = 30,
            BattleQuestionCount = 5,
            GameQuestionCount = 5
        }, autoSave: true);
    }

    private async Task SeedLevelsAsync(Guid? tenantId)
    {
        var levels = new[]
        {
            (1, "Mầm Xanh", "Green Sprout", 0, "🌱"),
            (2, "Học Viên Mới", "New Learner", 10, "📗"),
            (3, "Ong Chăm Chỉ", "Busy Bee", 25, "🐝"),
            (4, "Ngôi Sao Nhỏ", "Little Star", 45, "⭐"),
            (5, "Chiến Binh Từ Vựng", "Vocabulary Warrior", 70, "⚔️"),
            (6, "Hiệp Sĩ Ngữ Pháp", "Grammar Knight", 100, "🛡️"),
            (7, "Pháp Sư Hội Thoại", "Dialogue Wizard", 140, "🧙"),
            (8, "Bậc Thầy Nghe Hiểu", "Listening Master", 190, "🎧"),
            (9, "Đại Sư Anh Ngữ", "English Grandmaster", 250, "🎓"),
            (10, "Huyền Thoại Lớp Học", "Classroom Legend", 320, "🏆"),
            (11, "Vua Từ Vựng", "Vocabulary King", 400, "👑"),
            (12, "Thần Thoại English Center", "English Center Myth", 500, "🐉")
        };
        foreach (var (level, nameVi, nameEn, requiredStars, icon) in levels)
        {
            if (await _levelRepo.CountAsync(x => x.Level == level) > 0) continue;
            await _levelRepo.InsertAsync(new LevelDefinition(
                _guidGenerator.Create(), level, nameVi, nameEn, requiredStars)
            {
                TenantId = tenantId,
                Icon = icon
            }, autoSave: true);
        }
    }

    private async Task SeedPetsAsync(Guid? tenantId)
    {
        var pets = new[]
        {
            ("cat-mimi", "Mèo Mimi", "Mimi the Cat", "Chú mèo Anh lông ngắn ngoan ngoãn, thích học từ vựng cùng bạn.", "🐱", 50),
            ("corgi-banh", "Corgi Bánh", "Banh the Corgi", "Cún corgi chân ngắn vui vẻ, luôn cổ vũ bạn điểm danh mỗi ngày.", "🐶", 150),
            ("owl-professor", "Cú Giáo Sư", "Professor Owl", "Cú mèo thông thái, giỏi ngữ pháp và thích kể chuyện tương tác.", "🦉", 300),
            ("dragon-lua", "Rồng Lửa Nhỏ", "Little Fire Dragon", "Rồng con huyền thoại dành cho học viên cấp cao.", "🐲", 600)
        };
        foreach (var (code, nameVi, nameEn, descriptionVi, icon, price) in pets)
        {
            if (await _petRepo.CountAsync(x => x.Code == code) > 0) continue;
            await _petRepo.InsertAsync(new PetDefinition(
                _guidGenerator.Create(), code, nameVi, nameEn, price)
            {
                TenantId = tenantId,
                DescriptionVi = descriptionVi,
                Icon = icon
            }, autoSave: true);
        }
    }

    private async Task SeedShopAsync(Guid? tenantId)
    {
        var items = new[]
        {
            ("frame-green", ShopItemType.AvatarFrame, "Khung Mầm Xanh", "Green Sprout Frame", "Khung avatar xanh lá tươi mát.", "🟢", "linear-gradient(135deg,#22c55e,#86efac)", 100, 1, 1),
            ("frame-gold", ShopItemType.AvatarFrame, "Khung Vàng Kim", "Golden Frame", "Khung avatar vàng sang trọng.", "🟡", "linear-gradient(135deg,#f59e0b,#fde68a)", 300, 1, 2),
            ("frame-rainbow", ShopItemType.AvatarFrame, "Khung Cầu Vồng", "Rainbow Frame", "Khung avatar cầu vồng rực rỡ.", "🌈", "linear-gradient(135deg,#ef4444,#f59e0b,#22c55e,#3b82f6,#a855f7)", 500, 1, 3),
            ("title-hardworking", ShopItemType.Title, "Ong Chăm Chỉ", "Hardworking Bee", "Danh hiệu cho học viên chăm học.", "🐝", null, 80, 1, 4),
            ("title-vocab-master", ShopItemType.Title, "Bậc Thầy Từ Vựng", "Vocabulary Master", "Danh hiệu cho cao thủ từ vựng.", "📚", null, 250, 1, 5),
            ("title-legend", ShopItemType.Title, "Huyền Thoại", "The Legend", "Danh hiệu huyền thoại của trung tâm.", "🏆", null, 600, 1, 6),
            ("heart-refill-1", ShopItemType.HeartRefill, "Hồi 1 tim", "Refill 1 Heart", "Hồi ngay 1 tim để học tiếp.", "❤️", null, 30, 1, 7),
            ("heart-refill-full", ShopItemType.HeartRefill, "Hồi đầy tim", "Full Heart Refill", "Hồi đầy 5 tim ngay lập tức.", "💖", null, 120, 5, 8),
            ("pet-food", ShopItemType.PetFood, "Thức ăn thú cưng", "Pet Food", "Cho thú cưng ăn, tăng thân mật.", "🍖", null, 20, 1, 9),
            ("pet-food-pack", ShopItemType.PetFood, "Gói 5 thức ăn thú cưng", "5x Pet Food Pack", "Gói tiết kiệm 5 phần thức ăn.", "🎒", null, 80, 5, 10),
            ("streak-freeze", ShopItemType.StreakFreeze, "Đóng băng chuỗi học", "Streak Freeze", "Dùng để điểm danh bù 1 ngày mà không tốn linh thạch.", "🧊", null, 100, 1, 11)
        };
        foreach (var (code, type, nameVi, nameEn, descriptionVi, icon, style, price, effect, order) in items)
        {
            if (await _shopRepo.CountAsync(x => x.Code == code) > 0) continue;
            await _shopRepo.InsertAsync(new ShopItem(
                _guidGenerator.Create(), code, type, nameVi, nameEn, price)
            {
                TenantId = tenantId,
                DescriptionVi = descriptionVi,
                Icon = icon,
                StyleValue = style,
                EffectValue = effect,
                IsActive = true,
                SortOrder = order
            }, autoSave: true);
        }
    }

    private async Task SeedAchievementsAsync(Guid? tenantId)
    {
        var achievements = new[]
        {
            ("learning-correct-10", AchievementType.Learning, "Khởi đầu tốt", "Good Start", "Trả lời đúng 10 câu.", "🎯", 10, 20, 1),
            ("learning-correct-50", AchievementType.Learning, "Tay súng từ vựng", "Vocabulary Sharpshooter", "Trả lời đúng 50 câu.", "🔥", 50, 50, 2),
            ("learning-correct-200", AchievementType.Learning, "Cao thủ trả lời", "Answer Master", "Trả lời đúng 200 câu.", "💎", 200, 150, 3),
            ("learning-chapter-1", AchievementType.Learning, "Chương đầu tiên", "First Chapter", "Hoàn thành chương đầu tiên.", "📖", 1, 20, 4),
            ("learning-chapter-8", AchievementType.Learning, "Chinh phục lộ trình", "Path Conqueror", "Hoàn thành 8 chương.", "🗺️", 8, 100, 5),
            ("streak-3", AchievementType.Streak, "Ba ngày liên tiếp", "3-Day Streak", "Điểm danh 3 ngày liên tiếp.", "📅", 3, 30, 6),
            ("streak-7", AchievementType.Streak, "Tuần lễ chăm chỉ", "7-Day Streak", "Điểm danh 7 ngày liên tiếp.", "🗓️", 7, 70, 7),
            ("streak-30", AchievementType.Streak, "Tháng vàng học tập", "30-Day Streak", "Điểm danh 30 ngày liên tiếp.", "🌟", 30, 300, 8),
            ("collection-1", AchievementType.Collection, "Người bạn đầu tiên", "First Friend", "Sở hữu thú cưng hoặc vật phẩm đầu tiên.", "🎁", 1, 20, 9),
            ("collection-5", AchievementType.Collection, "Nhà sưu tầm", "Collector", "Sở hữu 5 thú cưng/vật phẩm.", "🧸", 5, 80, 10),
            ("collection-15", AchievementType.Collection, "Đại gia sưu tầm", "Grand Collector", "Sở hữu 15 thú cưng/vật phẩm.", "👑", 15, 200, 11),
            ("social-1", AchievementType.Social, "Trận thắng đầu tiên", "First Victory", "Thắng trận đấu bạn bè hoặc tham gia nhóm gia đình.", "⚔️", 1, 30, 12),
            ("social-5", AchievementType.Social, "Chiến binh xã hội", "Social Warrior", "Đạt 5 điểm xã hội (thắng battle/nhóm gia đình).", "🤝", 5, 100, 13),
            ("social-15", AchievementType.Social, "Huyền thoại đấu trường", "Arena Legend", "Đạt 15 điểm xã hội.", "🏟️", 15, 250, 14)
        };
        foreach (var (code, type, nameVi, nameEn, descriptionVi, icon, target, reward, order) in achievements)
        {
            if (await _achievementRepo.CountAsync(x => x.Code == code) > 0) continue;
            await _achievementRepo.InsertAsync(new AchievementDefinition(
                _guidGenerator.Create(), code, type, nameVi, nameEn, target)
            {
                TenantId = tenantId,
                DescriptionVi = descriptionVi,
                Icon = icon,
                RewardSpiritStones = reward,
                SortOrder = order
            }, autoSave: true);
        }
    }

    private async Task SeedCourseContentAsync(Guid? tenantId)
    {
        var stages = new[]
        {
            (Code: "beginner", NameVi: "Nhập môn", NameEn: "Beginner", Cefr: "A1", Icon: "🌱", Color: "#22c55e", Order: 1),
            (Code: "elementary", NameVi: "Sơ cấp", NameEn: "Elementary", Cefr: "A2", Icon: "🌿", Color: "#3b82f6", Order: 2),
            (Code: "advanced", NameVi: "Nâng cao", NameEn: "Advanced", Cefr: "B1", Icon: "🌳", Color: "#f59e0b", Order: 3),
            (Code: "expert", NameVi: "Cao cấp", NameEn: "Expert", Cefr: "B2", Icon: "🏔️", Color: "#a855f7", Order: 4),
        };
        var unitTitles = new[]
        {
            (Vi: "Làm quen tiếng Anh", En: "Getting Started"),
            (Vi: "Đời sống hằng ngày", En: "Daily Life"),
            (Vi: "Giao tiếp tự tin", En: "Confident Communication"),
            (Vi: "Học thuật & công việc", En: "Academic & Work"),
        };
        var chapterTitles = new[]
        {
            (Vi: "Chào hỏi & từ vựng cơ bản", En: "Greetings & Basic Words"),
            (Vi: "Câu đơn giản mỗi ngày", En: "Simple Daily Sentences"),
            (Vi: "Hội thoại & nghe hiểu", En: "Dialogues & Listening"),
            (Vi: "Ngữ pháp nền tảng", En: "Grammar Foundations"),
            (Vi: "Đọc hiểu & tình huống", En: "Reading & Situations"),
            (Vi: "Kể chuyện & ghép câu", En: "Stories & Sentence Building"),
            (Vi: "Nâng cao kỹ năng tổng hợp", En: "Integrated Skills"),
            (Vi: "Thử thách cao cấp", En: "Expert Challenge"),
        };
        var chapterQuestionCounts = new[] { 5, 5, 4, 4, 5, 4, 5, 4 };
        var questions = new List<SeedQuestion>
        {
            new SeedQuestion { Type = "VocabularyMeaningMatch", Skill = "vocabulary", PromptVi = "Ghép mỗi từ tiếng Anh với nghĩa tiếng Việt đúng.", PromptEn = "Match each English word with its Vietnamese meaning.", Passage = null, AudioText = null, OptionsJson = "[{\"id\": \"l1\", \"textVi\": null, \"textEn\": \"apple\"}, {\"id\": \"l2\", \"textVi\": null, \"textEn\": \"book\"}, {\"id\": \"l3\", \"textVi\": null, \"textEn\": \"water\"}, {\"id\": \"r1\", \"textVi\": \"quả táo\", \"textEn\": null}, {\"id\": \"r2\", \"textVi\": \"cuốn sách\", \"textEn\": null}, {\"id\": \"r3\", \"textVi\": \"nước\", \"textEn\": null}]", CorrectAnswer = "{\"pairs\": [[\"l1\", \"r1\"], [\"l2\", \"r2\"], [\"l3\", \"r3\"]]}", ExplanationVi = "apple = quả táo, book = cuốn sách, water = nước.", ExplanationEn = "apple, book and water are basic nouns.", StoryScriptJson = null },
            new SeedQuestion { Type = "VocabularyMeaningMatch", Skill = "vocabulary", PromptVi = "Ghép từ với nghĩa đúng.", PromptEn = "Match the words with their meanings.", Passage = null, AudioText = null, OptionsJson = "[{\"id\": \"l1\", \"textVi\": null, \"textEn\": \"happy\"}, {\"id\": \"l2\", \"textVi\": null, \"textEn\": \"quickly\"}, {\"id\": \"l3\", \"textVi\": null, \"textEn\": \"beautiful\"}, {\"id\": \"r1\", \"textVi\": \"hạnh phúc\", \"textEn\": null}, {\"id\": \"r2\", \"textVi\": \"nhanh chóng\", \"textEn\": null}, {\"id\": \"r3\", \"textVi\": \"xinh đẹp\", \"textEn\": null}]", CorrectAnswer = "{\"pairs\": [[\"l1\", \"r1\"], [\"l2\", \"r2\"], [\"l3\", \"r3\"]]}", ExplanationVi = "happy = hạnh phúc, quickly = nhanh chóng, beautiful = xinh đẹp.", ExplanationEn = "Adjectives and an adverb.", StoryScriptJson = null },
            new SeedQuestion { Type = "VocabularyMeaningMatch", Skill = "vocabulary", PromptVi = "Ghép từ với nghĩa đúng.", PromptEn = "Match the words with their meanings.", Passage = null, AudioText = null, OptionsJson = "[{\"id\": \"l1\", \"textVi\": null, \"textEn\": \"journey\"}, {\"id\": \"l2\", \"textVi\": null, \"textEn\": \"borrow\"}, {\"id\": \"l3\", \"textVi\": null, \"textEn\": \"decide\"}, {\"id\": \"r1\", \"textVi\": \"hành trình\", \"textEn\": null}, {\"id\": \"r2\", \"textVi\": \"mượn\", \"textEn\": null}, {\"id\": \"r3\", \"textVi\": \"quyết định\", \"textEn\": null}]", CorrectAnswer = "{\"pairs\": [[\"l1\", \"r1\"], [\"l2\", \"r2\"], [\"l3\", \"r3\"]]}", ExplanationVi = "journey = hành trình, borrow = mượn, decide = quyết định.", ExplanationEn = "Common intermediate words.", StoryScriptJson = null },
            new SeedQuestion { Type = "VocabularyMeaningMatch", Skill = "vocabulary", PromptVi = "Ghép từ học thuật với nghĩa đúng.", PromptEn = "Match the academic words with their meanings.", Passage = null, AudioText = null, OptionsJson = "[{\"id\": \"l1\", \"textVi\": null, \"textEn\": \"consequence\"}, {\"id\": \"l2\", \"textVi\": null, \"textEn\": \"inevitable\"}, {\"id\": \"l3\", \"textVi\": null, \"textEn\": \"comprehensive\"}, {\"id\": \"r1\", \"textVi\": \"hậu quả\", \"textEn\": null}, {\"id\": \"r2\", \"textVi\": \"không tránh khỏi\", \"textEn\": null}, {\"id\": \"r3\", \"textVi\": \"toàn diện\", \"textEn\": null}]", CorrectAnswer = "{\"pairs\": [[\"l1\", \"r1\"], [\"l2\", \"r2\"], [\"l3\", \"r3\"]]}", ExplanationVi = "consequence = hậu quả, inevitable = không tránh khỏi, comprehensive = toàn diện.", ExplanationEn = "Academic vocabulary.", StoryScriptJson = null },
            new SeedQuestion { Type = "VocabularyChoice", Skill = "vocabulary", PromptVi = "Chọn từ đúng: 'I ___ a student.'", PromptEn = "Choose the correct word: 'I ___ a student.'", Passage = null, AudioText = null, OptionsJson = "[{\"id\": \"a\", \"textVi\": \"là\", \"textEn\": \"am\"}, {\"id\": \"b\", \"textVi\": \"là (ngôi thứ 3)\", \"textEn\": \"is\"}, {\"id\": \"c\", \"textVi\": \"là (số nhiều)\", \"textEn\": \"are\"}, {\"id\": \"d\", \"textVi\": \"thì, là\", \"textEn\": \"be\"}]", CorrectAnswer = "{\"optionIds\": [\"a\"]}", ExplanationVi = "Với chủ ngữ I dùng động từ to be là 'am'.", ExplanationEn = "Use 'am' with 'I'.", StoryScriptJson = null },
            new SeedQuestion { Type = "VocabularyChoice", Skill = "vocabulary", PromptVi = "Từ nào chỉ 'bữa sáng'?", PromptEn = "Which word means 'bữa sáng'?", Passage = null, AudioText = null, OptionsJson = "[{\"id\": \"a\", \"textVi\": \"bữa tối\", \"textEn\": \"dinner\"}, {\"id\": \"b\", \"textVi\": \"bữa sáng\", \"textEn\": \"breakfast\"}, {\"id\": \"c\", \"textVi\": \"bữa trưa\", \"textEn\": \"lunch\"}, {\"id\": \"d\", \"textVi\": \"bữa nhẹ\", \"textEn\": \"snack\"}]", CorrectAnswer = "{\"optionIds\": [\"b\"]}", ExplanationVi = "breakfast = bữa sáng, lunch = bữa trưa, dinner = bữa tối.", ExplanationEn = "breakfast is the morning meal.", StoryScriptJson = null },
            new SeedQuestion { Type = "VocabularyChoice", Skill = "vocabulary", PromptVi = "Chọn từ phù hợp: 'The report was ___ detailed that everyone understood it.'", PromptEn = "Choose the best word.", Passage = null, AudioText = null, OptionsJson = "[{\"id\": \"a\", \"textVi\": \"rất... đến nỗi\", \"textEn\": \"so\"}, {\"id\": \"b\", \"textVi\": \"như vậy\", \"textEn\": \"such\"}, {\"id\": \"c\", \"textVi\": \"quá\", \"textEn\": \"too\"}, {\"id\": \"d\", \"textVi\": \"đủ\", \"textEn\": \"enough\"}]", CorrectAnswer = "{\"optionIds\": [\"a\"]}", ExplanationVi = "Cấu trúc so + tính từ + that: quá... đến nỗi.", ExplanationEn = "so + adjective + that.", StoryScriptJson = null },
            new SeedQuestion { Type = "VocabularyChoice", Skill = "vocabulary", PromptVi = "Từ trái nghĩa của 'scarce' là gì?", PromptEn = "What is the opposite of 'scarce'?", Passage = null, AudioText = null, OptionsJson = "[{\"id\": \"a\", \"textVi\": \"hiếm\", \"textEn\": \"rare\"}, {\"id\": \"b\", \"textVi\": \"dồi dào\", \"textEn\": \"abundant\"}, {\"id\": \"c\", \"textVi\": \"đắt\", \"textEn\": \"expensive\"}, {\"id\": \"d\", \"textVi\": \"yếu\", \"textEn\": \"weak\"}]", CorrectAnswer = "{\"optionIds\": [\"b\"]}", ExplanationVi = "scarce = khan hiếm, trái nghĩa là abundant = dồi dào.", ExplanationEn = "scarce vs abundant.", StoryScriptJson = null },
            new SeedQuestion { Type = "MeaningChoice", Skill = "vocabulary", PromptVi = "Câu 'She is reading a book.' có nghĩa là gì?", PromptEn = "What does 'She is reading a book.' mean?", Passage = null, AudioText = null, OptionsJson = "[{\"id\": \"a\", \"textVi\": \"Cô ấy đang đọc sách.\", \"textEn\": null}, {\"id\": \"b\", \"textVi\": \"Cô ấy đã đọc sách.\", \"textEn\": null}, {\"id\": \"c\", \"textVi\": \"Cô ấy sẽ đọc sách.\", \"textEn\": null}, {\"id\": \"d\", \"textVi\": \"Cô ấy thích sách.\", \"textEn\": null}]", CorrectAnswer = "{\"optionIds\": [\"a\"]}", ExplanationVi = "Hiện tại tiếp diễn: is reading = đang đọc.", ExplanationEn = "Present continuous: is reading.", StoryScriptJson = null },
            new SeedQuestion { Type = "MeaningChoice", Skill = "vocabulary", PromptVi = "'Thank you very much' có nghĩa là gì?", PromptEn = "What does 'Thank you very much' mean?", Passage = null, AudioText = null, OptionsJson = "[{\"id\": \"a\", \"textVi\": \"Xin lỗi nhiều\", \"textEn\": null}, {\"id\": \"b\", \"textVi\": \"Cảm ơn rất nhiều\", \"textEn\": null}, {\"id\": \"c\", \"textVi\": \"Tạm biệt\", \"textEn\": null}, {\"id\": \"d\", \"textVi\": \"Chào buổi sáng\", \"textEn\": null}]", CorrectAnswer = "{\"optionIds\": [\"b\"]}", ExplanationVi = "Thank you very much = Cảm ơn rất nhiều.", ExplanationEn = "A polite thank-you.", StoryScriptJson = null },
            new SeedQuestion { Type = "MeaningChoice", Skill = "vocabulary", PromptVi = "Câu 'He barely passed the exam.' có nghĩa gần nhất là gì?", PromptEn = "What is the closest meaning?", Passage = null, AudioText = null, OptionsJson = "[{\"id\": \"a\", \"textVi\": \"Anh ấy trượt kỳ thi.\", \"textEn\": null}, {\"id\": \"b\", \"textVi\": \"Anh ấy suýt trượt, chỉ vừa đủ đỗ.\", \"textEn\": null}, {\"id\": \"c\", \"textVi\": \"Anh ấy đỗ xuất sắc.\", \"textEn\": null}, {\"id\": \"d\", \"textVi\": \"Anh ấy không đi thi.\", \"textEn\": null}]", CorrectAnswer = "{\"optionIds\": [\"b\"]}", ExplanationVi = "barely = chỉ vừa đủ, suýt không.", ExplanationEn = "barely = only just.", StoryScriptJson = null },
            new SeedQuestion { Type = "DialogueCompletion", Skill = "speaking", PromptVi = "A: 'How are you?'  B: '___'", PromptEn = "Complete the dialogue.", Passage = null, AudioText = null, OptionsJson = "[{\"id\": \"a\", \"textVi\": \"Tôi khỏe, cảm ơn.\", \"textEn\": \"I'm fine, thank you.\"}, {\"id\": \"b\", \"textVi\": \"Tôi là học sinh.\", \"textEn\": \"I am a student.\"}, {\"id\": \"c\", \"textVi\": \"Tạm biệt.\", \"textEn\": \"Goodbye.\"}, {\"id\": \"d\", \"textVi\": \"Mấy giờ rồi?\", \"textEn\": \"What time is it?\"}]", CorrectAnswer = "{\"optionIds\": [\"a\"]}", ExplanationVi = "Câu trả lời phù hợp cho 'How are you?' là 'I'm fine, thank you.'", ExplanationEn = "Answer a greeting politely.", StoryScriptJson = null },
            new SeedQuestion { Type = "DialogueCompletion", Skill = "speaking", PromptVi = "A: 'Would you like some tea?'  B: '___'", PromptEn = "Complete the dialogue.", Passage = null, AudioText = null, OptionsJson = "[{\"id\": \"a\", \"textVi\": \"Vâng, cho tôi xin.\", \"textEn\": \"Yes, please.\"}, {\"id\": \"b\", \"textVi\": \"Tôi đến từ Việt Nam.\", \"textEn\": \"I am from Vietnam.\"}, {\"id\": \"c\", \"textVi\": \"Trời đang mưa.\", \"textEn\": \"It is raining.\"}, {\"id\": \"d\", \"textVi\": \"Hẹn gặp lại.\", \"textEn\": \"See you later.\"}]", CorrectAnswer = "{\"optionIds\": [\"a\"]}", ExplanationVi = "Nhận lời mời lịch sự: Yes, please.", ExplanationEn = "Accept an offer politely.", StoryScriptJson = null },
            new SeedQuestion { Type = "DialogueCompletion", Skill = "speaking", PromptVi = "A: 'I'm afraid I can't make it to the meeting.'  B: '___'", PromptEn = "Complete the dialogue.", Passage = null, AudioText = null, OptionsJson = "[{\"id\": \"a\", \"textVi\": \"Không sao, ta dời sang mai nhé.\", \"textEn\": \"No problem, let's move it to tomorrow.\"}, {\"id\": \"b\", \"textVi\": \"Chúc mừng sinh nhật!\", \"textEn\": \"Happy birthday!\"}, {\"id\": \"c\", \"textVi\": \"Tôi thích màu xanh.\", \"textEn\": \"I like blue.\"}, {\"id\": \"d\", \"textVi\": \"Bao nhiêu tiền?\", \"textEn\": \"How much is it?\"}]", CorrectAnswer = "{\"optionIds\": [\"a\"]}", ExplanationVi = "Phản hồi thông cảm và đề xuất dời lịch.", ExplanationEn = "Respond and reschedule.", StoryScriptJson = null },
            new SeedQuestion { Type = "ReadingComprehension", Skill = "reading", PromptVi = "Minh thức dậy lúc mấy giờ?", PromptEn = "What time does Minh wake up?", Passage = "Minh wakes up at 6 o'clock every day. He brushes his teeth, eats breakfast and goes to school by bike.", AudioText = null, OptionsJson = "[{\"id\": \"a\", \"textVi\": \"5 giờ\", \"textEn\": \"At 5 o'clock\"}, {\"id\": \"b\", \"textVi\": \"6 giờ\", \"textEn\": \"At 6 o'clock\"}, {\"id\": \"c\", \"textVi\": \"7 giờ\", \"textEn\": \"At 7 o'clock\"}, {\"id\": \"d\", \"textVi\": \"8 giờ\", \"textEn\": \"At 8 o'clock\"}]", CorrectAnswer = "{\"optionIds\": [\"b\"]}", ExplanationVi = "Đoạn văn: 'Minh wakes up at 6 o'clock every day.'", ExplanationEn = "Minh wakes up at 6.", StoryScriptJson = null },
            new SeedQuestion { Type = "ReadingComprehension", Skill = "reading", PromptVi = "Lan đi học bằng phương tiện gì?", PromptEn = "How does Lan go to school?", Passage = "Lan lives near her school, so she walks to school with her friends every morning. Her brother rides a motorbike to work.", AudioText = null, OptionsJson = "[{\"id\": \"a\", \"textVi\": \"Đi bộ\", \"textEn\": \"On foot\"}, {\"id\": \"b\", \"textVi\": \"Xe máy\", \"textEn\": \"By motorbike\"}, {\"id\": \"c\", \"textVi\": \"Xe buýt\", \"textEn\": \"By bus\"}, {\"id\": \"d\", \"textVi\": \"Ô tô\", \"textEn\": \"By car\"}]", CorrectAnswer = "{\"optionIds\": [\"a\"]}", ExplanationVi = "'she walks to school' = cô ấy đi bộ đến trường.", ExplanationEn = "She walks to school.", StoryScriptJson = null },
            new SeedQuestion { Type = "ReadingComprehension", Skill = "reading", PromptVi = "Ý chính của đoạn văn là gì?", PromptEn = "What is the main idea?", Passage = "Regular exercise improves both physical and mental health. People who exercise daily sleep better, feel less stressed and have more energy for work and study.", AudioText = null, OptionsJson = "[{\"id\": \"a\", \"textVi\": \"Tập thể dục đều đặn tốt cho sức khỏe thể chất và tinh thần.\", \"textEn\": \"Regular exercise benefits physical and mental health.\"}, {\"id\": \"b\", \"textVi\": \"Ngủ nhiều quan trọng hơn tập thể dục.\", \"textEn\": \"Sleep is more important than exercise.\"}, {\"id\": \"c\", \"textVi\": \"Chỉ người trẻ mới nên tập thể dục.\", \"textEn\": \"Only young people should exercise.\"}, {\"id\": \"d\", \"textVi\": \"Tập thể dục gây căng thẳng.\", \"textEn\": \"Exercise causes stress.\"}]", CorrectAnswer = "{\"optionIds\": [\"a\"]}", ExplanationVi = "Câu chủ đề là câu đầu tiên của đoạn.", ExplanationEn = "The first sentence is the topic sentence.", StoryScriptJson = null },
            new SeedQuestion { Type = "GrammarTense", Skill = "grammar-present-simple", PromptVi = "Chọn đáp án đúng: 'She ___ to school every day.'", PromptEn = "Choose the correct answer.", Passage = null, AudioText = null, OptionsJson = "[{\"id\": \"a\", \"textVi\": \"đi (nguyên thể)\", \"textEn\": \"go\"}, {\"id\": \"b\", \"textVi\": \"đi (ngôi thứ 3 số ít)\", \"textEn\": \"goes\"}, {\"id\": \"c\", \"textVi\": \"đang đi\", \"textEn\": \"going\"}, {\"id\": \"d\", \"textVi\": \"đã đi\", \"textEn\": \"gone\"}]", CorrectAnswer = "{\"optionIds\": [\"b\"]}", ExplanationVi = "Hiện tại đơn, chủ ngữ ngôi thứ 3 số ít: động từ thêm -es.", ExplanationEn = "Third person singular adds -es.", StoryScriptJson = null },
            new SeedQuestion { Type = "GrammarTense", Skill = "grammar-past-simple", PromptVi = "Chọn đáp án đúng: 'Yesterday, we ___ football in the park.'", PromptEn = "Choose the correct answer.", Passage = null, AudioText = null, OptionsJson = "[{\"id\": \"a\", \"textVi\": \"chơi (hiện tại)\", \"textEn\": \"play\"}, {\"id\": \"b\", \"textVi\": \"đã chơi\", \"textEn\": \"played\"}, {\"id\": \"c\", \"textVi\": \"đang chơi\", \"textEn\": \"are playing\"}, {\"id\": \"d\", \"textVi\": \"sẽ chơi\", \"textEn\": \"will play\"}]", CorrectAnswer = "{\"optionIds\": [\"b\"]}", ExplanationVi = "'Yesterday' là dấu hiệu quá khứ đơn: played.", ExplanationEn = "Yesterday signals past simple.", StoryScriptJson = null },
            new SeedQuestion { Type = "GrammarTense", Skill = "grammar-present-perfect", PromptVi = "Chọn đáp án đúng: 'I ___ English for three years.'", PromptEn = "Choose the correct answer.", Passage = null, AudioText = null, OptionsJson = "[{\"id\": \"a\", \"textVi\": \"học (quá khứ đơn)\", \"textEn\": \"studied\"}, {\"id\": \"b\", \"textVi\": \"đã/đang học (hiện tại hoàn thành)\", \"textEn\": \"have studied\"}, {\"id\": \"c\", \"textVi\": \"học (hiện tại đơn)\", \"textEn\": \"study\"}, {\"id\": \"d\", \"textVi\": \"sẽ học\", \"textEn\": \"will study\"}]", CorrectAnswer = "{\"optionIds\": [\"b\"]}", ExplanationVi = "'for three years' dùng hiện tại hoàn thành: have studied.", ExplanationEn = "Present perfect with 'for'.", StoryScriptJson = null },
            new SeedQuestion { Type = "GrammarTense", Skill = "grammar-conditional", PromptVi = "Chọn đáp án đúng: 'If I ___ rich, I would travel around the world.'", PromptEn = "Choose the correct answer.", Passage = null, AudioText = null, OptionsJson = "[{\"id\": \"a\", \"textVi\": \"là (hiện tại)\", \"textEn\": \"am\"}, {\"id\": \"b\", \"textVi\": \"là (giả định)\", \"textEn\": \"were\"}, {\"id\": \"c\", \"textVi\": \"sẽ là\", \"textEn\": \"will be\"}, {\"id\": \"d\", \"textVi\": \"đã là\", \"textEn\": \"have been\"}]", CorrectAnswer = "{\"optionIds\": [\"b\"]}", ExplanationVi = "Câu điều kiện loại 2: If + quá khứ đơn, would + V. Với be dùng 'were' cho mọi ngôi.", ExplanationEn = "Second conditional uses 'were'.", StoryScriptJson = null },
            new SeedQuestion { Type = "SentenceBuilder", Skill = "sentence", PromptVi = "Sắp xếp các từ thành câu đúng.", PromptEn = "Put the words in the correct order.", Passage = null, AudioText = null, OptionsJson = "[{\"id\": \"a\", \"textVi\": null, \"textEn\": \"I\"}, {\"id\": \"b\", \"textVi\": null, \"textEn\": \"love\"}, {\"id\": \"c\", \"textVi\": null, \"textEn\": \"English\"}, {\"id\": \"d\", \"textVi\": null, \"textEn\": \"very much\"}]", CorrectAnswer = "{\"sequence\": [\"a\", \"b\", \"c\", \"d\"]}", ExplanationVi = "I love English very much. = Tôi rất thích tiếng Anh.", ExplanationEn = "Subject + verb + object.", StoryScriptJson = null },
            new SeedQuestion { Type = "SentenceBuilder", Skill = "sentence", PromptVi = "Sắp xếp thành câu đúng.", PromptEn = "Put the words in the correct order.", Passage = null, AudioText = null, OptionsJson = "[{\"id\": \"a\", \"textVi\": null, \"textEn\": \"She\"}, {\"id\": \"b\", \"textVi\": null, \"textEn\": \"goes\"}, {\"id\": \"c\", \"textVi\": null, \"textEn\": \"to school\"}, {\"id\": \"d\", \"textVi\": null, \"textEn\": \"by bus\"}]", CorrectAnswer = "{\"sequence\": [\"a\", \"b\", \"c\", \"d\"]}", ExplanationVi = "She goes to school by bus.", ExplanationEn = "She goes to school by bus.", StoryScriptJson = null },
            new SeedQuestion { Type = "SentenceBuilder", Skill = "sentence", PromptVi = "Sắp xếp thành câu đúng.", PromptEn = "Put the words in the correct order.", Passage = null, AudioText = null, OptionsJson = "[{\"id\": \"a\", \"textVi\": null, \"textEn\": \"Have you\"}, {\"id\": \"b\", \"textVi\": null, \"textEn\": \"ever\"}, {\"id\": \"c\", \"textVi\": null, \"textEn\": \"visited\"}, {\"id\": \"d\", \"textVi\": null, \"textEn\": \"Ha Long Bay?\"}]", CorrectAnswer = "{\"sequence\": [\"a\", \"b\", \"c\", \"d\"]}", ExplanationVi = "Have you ever visited Ha Long Bay? = Bạn đã từng đến Vịnh Hạ Long chưa?", ExplanationEn = "Present perfect question.", StoryScriptJson = null },
            new SeedQuestion { Type = "SentenceBuilder", Skill = "sentence", PromptVi = "Sắp xếp thành câu đúng.", PromptEn = "Put the words in the correct order.", Passage = null, AudioText = null, OptionsJson = "[{\"id\": \"a\", \"textVi\": null, \"textEn\": \"The book\"}, {\"id\": \"b\", \"textVi\": null, \"textEn\": \"which\"}, {\"id\": \"c\", \"textVi\": null, \"textEn\": \"you lent me\"}, {\"id\": \"d\", \"textVi\": null, \"textEn\": \"was fascinating\"}]", CorrectAnswer = "{\"sequence\": [\"a\", \"b\", \"c\", \"d\"]}", ExplanationVi = "The book which you lent me was fascinating. (mệnh đề quan hệ)", ExplanationEn = "Relative clause word order.", StoryScriptJson = null },
            new SeedQuestion { Type = "ListeningComprehension", Skill = "listening", PromptVi = "Nghe và chọn: Người nói muốn uống gì?", PromptEn = "Listen: What does the speaker want to drink?", Passage = null, AudioText = "Excuse me, could I have a cup of coffee, please?", OptionsJson = "[{\"id\": \"a\", \"textVi\": \"Trà\", \"textEn\": \"Tea\"}, {\"id\": \"b\", \"textVi\": \"Cà phê\", \"textEn\": \"Coffee\"}, {\"id\": \"c\", \"textVi\": \"Nước cam\", \"textEn\": \"Orange juice\"}, {\"id\": \"d\", \"textVi\": \"Sữa\", \"textEn\": \"Milk\"}]", CorrectAnswer = "{\"optionIds\": [\"b\"]}", ExplanationVi = "Người nói: 'could I have a cup of coffee' = cho tôi một tách cà phê.", ExplanationEn = "A cup of coffee.", StoryScriptJson = null },
            new SeedQuestion { Type = "ListeningComprehension", Skill = "listening", PromptVi = "Nghe và chọn: Chuyến tàu khởi hành lúc mấy giờ?", PromptEn = "Listen: What time does the train leave?", Passage = null, AudioText = "Attention please. The train to Da Nang will leave at nine thirty.", OptionsJson = "[{\"id\": \"a\", \"textVi\": \"8:30\", \"textEn\": \"8:30\"}, {\"id\": \"b\", \"textVi\": \"9:00\", \"textEn\": \"9:00\"}, {\"id\": \"c\", \"textVi\": \"9:30\", \"textEn\": \"9:30\"}, {\"id\": \"d\", \"textVi\": \"10:30\", \"textEn\": \"10:30\"}]", CorrectAnswer = "{\"optionIds\": [\"c\"]}", ExplanationVi = "'leave at nine thirty' = khởi hành lúc 9 giờ 30.", ExplanationEn = "Nine thirty.", StoryScriptJson = null },
            new SeedQuestion { Type = "ListeningComprehension", Skill = "listening", PromptVi = "Nghe và chọn: Hôm nay thời tiết thế nào?", PromptEn = "Listen: How is the weather today?", Passage = null, AudioText = "It is sunny and warm today, perfect for a picnic in the park.", OptionsJson = "[{\"id\": \"a\", \"textVi\": \"Mưa\", \"textEn\": \"Rainy\"}, {\"id\": \"b\", \"textVi\": \"Nắng ấm\", \"textEn\": \"Sunny and warm\"}, {\"id\": \"c\", \"textVi\": \"Lạnh\", \"textEn\": \"Cold\"}, {\"id\": \"d\", \"textVi\": \"Nhiều mây\", \"textEn\": \"Cloudy\"}]", CorrectAnswer = "{\"optionIds\": [\"b\"]}", ExplanationVi = "'sunny and warm' = nắng và ấm.", ExplanationEn = "Sunny and warm.", StoryScriptJson = null },
            new SeedQuestion { Type = "ListeningComprehension", Skill = "listening", PromptVi = "Nghe và chọn: Người phụ nữ làm nghề gì?", PromptEn = "Listen: What is the woman's job?", Passage = null, AudioText = "I work at a hospital. I help doctors and take care of patients every day. I am a nurse.", OptionsJson = "[{\"id\": \"a\", \"textVi\": \"Bác sĩ\", \"textEn\": \"Doctor\"}, {\"id\": \"b\", \"textVi\": \"Y tá\", \"textEn\": \"Nurse\"}, {\"id\": \"c\", \"textVi\": \"Giáo viên\", \"textEn\": \"Teacher\"}, {\"id\": \"d\", \"textVi\": \"Kỹ sư\", \"textEn\": \"Engineer\"}]", CorrectAnswer = "{\"optionIds\": [\"b\"]}", ExplanationVi = "'I am a nurse' = Tôi là y tá.", ExplanationEn = "She is a nurse.", StoryScriptJson = null },
            new SeedQuestion { Type = "ListeningComprehension", Skill = "listening", PromptVi = "Nghe và chọn: Họ sẽ gặp nhau ở đâu?", PromptEn = "Listen: Where will they meet?", Passage = null, AudioText = "Let's meet at the library at seven in the evening to study together.", OptionsJson = "[{\"id\": \"a\", \"textVi\": \"Quán cà phê\", \"textEn\": \"At the cafe\"}, {\"id\": \"b\", \"textVi\": \"Thư viện\", \"textEn\": \"At the library\"}, {\"id\": \"c\", \"textVi\": \"Trường học\", \"textEn\": \"At school\"}, {\"id\": \"d\", \"textVi\": \"Công viên\", \"textEn\": \"At the park\"}]", CorrectAnswer = "{\"optionIds\": [\"b\"]}", ExplanationVi = "'meet at the library' = gặp nhau ở thư viện.", ExplanationEn = "At the library.", StoryScriptJson = null },
            new SeedQuestion { Type = "SituationResponse", Skill = "speaking", PromptVi = "Bạn đến muộn buổi học. Bạn nói gì với giáo viên?", PromptEn = "You are late for class. What do you say?", Passage = null, AudioText = null, OptionsJson = "[{\"id\": \"a\", \"textVi\": \"Xin lỗi cô, em đến muộn.\", \"textEn\": \"Sorry I'm late, teacher.\"}, {\"id\": \"b\", \"textVi\": \"Tạm biệt cô.\", \"textEn\": \"Goodbye, teacher.\"}, {\"id\": \"c\", \"textVi\": \"Em thích bài học này.\", \"textEn\": \"I like this lesson.\"}, {\"id\": \"d\", \"textVi\": \"Mấy giờ rồi ạ?\", \"textEn\": \"What time is it?\"}]", CorrectAnswer = "{\"optionIds\": [\"a\"]}", ExplanationVi = "Xin lỗi khi đến muộn: Sorry I'm late.", ExplanationEn = "Apologize for being late.", StoryScriptJson = null },
            new SeedQuestion { Type = "SituationResponse", Skill = "speaking", PromptVi = "Bạn muốn hỏi đường đến bưu điện. Bạn nói gì?", PromptEn = "You want to ask the way to the post office.", Passage = null, AudioText = null, OptionsJson = "[{\"id\": \"a\", \"textVi\": \"Xin lỗi, bưu điện ở đâu ạ?\", \"textEn\": \"Excuse me, where is the post office?\"}, {\"id\": \"b\", \"textVi\": \"Bưu điện rất đẹp.\", \"textEn\": \"The post office is beautiful.\"}, {\"id\": \"c\", \"textVi\": \"Tôi gửi thư hôm qua.\", \"textEn\": \"I sent a letter yesterday.\"}, {\"id\": \"d\", \"textVi\": \"Cảm ơn bạn nhiều.\", \"textEn\": \"Thank you very much.\"}]", CorrectAnswer = "{\"optionIds\": [\"a\"]}", ExplanationVi = "Hỏi đường lịch sự bắt đầu bằng 'Excuse me, where is...?'", ExplanationEn = "Ask for directions politely.", StoryScriptJson = null },
            new SeedQuestion { Type = "SituationResponse", Skill = "speaking", PromptVi = "Đồng nghiệp giúp bạn hoàn thành báo cáo. Bạn nói gì?", PromptEn = "A colleague helped you finish a report. What do you say?", Passage = null, AudioText = null, OptionsJson = "[{\"id\": \"a\", \"textVi\": \"Cảm ơn bạn đã giúp đỡ, mình rất biết ơn.\", \"textEn\": \"Thanks for your help, I really appreciate it.\"}, {\"id\": \"b\", \"textVi\": \"Báo cáo này tệ quá.\", \"textEn\": \"This report is terrible.\"}, {\"id\": \"c\", \"textVi\": \"Bạn đến từ đâu?\", \"textEn\": \"Where are you from?\"}, {\"id\": \"d\", \"textVi\": \"Hẹn gặp bạn vào ngày mai.\", \"textEn\": \"See you tomorrow.\"}]", CorrectAnswer = "{\"optionIds\": [\"a\"]}", ExplanationVi = "Cảm ơn chân thành: Thanks for your help, I really appreciate it.", ExplanationEn = "Thank someone sincerely.", StoryScriptJson = null },
            new SeedQuestion { Type = "InteractiveStory", Skill = "reading", PromptVi = "Đọc truyện và trả lời: Mia tìm thấy gì trong vườn?", PromptEn = "Read the story: What did Mia find in the garden?", Passage = null, AudioText = null, OptionsJson = "[{\"id\": \"a\", \"textVi\": \"Một chú mèo con\", \"textEn\": \"A little kitten\"}, {\"id\": \"b\", \"textVi\": \"Một con chó\", \"textEn\": \"A dog\"}, {\"id\": \"c\", \"textVi\": \"Một quyển sách\", \"textEn\": \"A book\"}, {\"id\": \"d\", \"textVi\": \"Một chiếc chìa khóa\", \"textEn\": \"A key\"}]", CorrectAnswer = "{\"optionIds\": [\"a\"]}", ExplanationVi = "Mia nói: 'Look! A little kitten!' = Nhìn kìa! Một chú mèo con!", ExplanationEn = "Mia found a kitten.", StoryScriptJson = "[{\"role\": \"Mia\", \"textEn\": \"Mom, come here! Look! A little kitten in our garden!\", \"textVi\": \"Mẹ ơi, lại đây! Nhìn kìa! Một chú mèo con trong vườn nhà mình!\", \"ttsText\": \"Mom, come here! Look! A little kitten in our garden!\"}, {\"role\": \"Mom\", \"textEn\": \"Oh, it looks hungry. Let's give it some milk.\", \"textVi\": \"Ôi, nó trông đói quá. Cho nó uống sữa nhé.\", \"ttsText\": \"Oh, it looks hungry. Let's give it some milk.\"}]" },
            new SeedQuestion { Type = "InteractiveStory", Skill = "reading", PromptVi = "Đọc truyện: Tom và Ben quyết định làm gì vào cuối tuần?", PromptEn = "Read the story: What will Tom and Ben do this weekend?", Passage = null, AudioText = null, OptionsJson = "[{\"id\": \"a\", \"textVi\": \"Đi câu cá\", \"textEn\": \"Go fishing\"}, {\"id\": \"b\", \"textVi\": \"Đi xem phim\", \"textEn\": \"Watch a movie\"}, {\"id\": \"c\", \"textVi\": \"Chơi bóng đá\", \"textEn\": \"Play football\"}, {\"id\": \"d\", \"textVi\": \"Ở nhà học bài\", \"textEn\": \"Study at home\"}]", CorrectAnswer = "{\"optionIds\": [\"a\"]}", ExplanationVi = "Ben: 'Great idea! Let's go fishing on Sunday.'", ExplanationEn = "They will go fishing.", StoryScriptJson = "[{\"role\": \"Tom\", \"textEn\": \"Ben, the weather will be sunny this weekend. Shall we go fishing?\", \"textVi\": \"Ben, cuối tuần này trời nắng đấy. Mình đi câu cá nhé?\", \"ttsText\": \"Ben, the weather will be sunny this weekend. Shall we go fishing?\"}, {\"role\": \"Ben\", \"textEn\": \"Great idea! Let's go fishing on Sunday morning.\", \"textVi\": \"Ý hay đấy! Sáng Chủ nhật mình đi câu cá nhé.\", \"ttsText\": \"Great idea! Let's go fishing on Sunday morning.\"}]" },
            new SeedQuestion { Type = "InteractiveStory", Skill = "reading", PromptVi = "Đọc truyện: Vì sao Sara buồn?", PromptEn = "Read the story: Why is Sara sad?", Passage = null, AudioText = null, OptionsJson = "[{\"id\": \"a\", \"textVi\": \"Cô ấy làm mất chiếc ô yêu thích.\", \"textEn\": \"She lost her favourite umbrella.\"}, {\"id\": \"b\", \"textVi\": \"Cô ấy bị ốm.\", \"textEn\": \"She is sick.\"}, {\"id\": \"c\", \"textVi\": \"Cô ấy trượt kỳ thi.\", \"textEn\": \"She failed the exam.\"}, {\"id\": \"d\", \"textVi\": \"Trời đang mưa.\", \"textEn\": \"It is raining.\"}]", CorrectAnswer = "{\"optionIds\": [\"a\"]}", ExplanationVi = "Sara: 'I lost my favourite umbrella on the bus.'", ExplanationEn = "She lost her umbrella.", StoryScriptJson = "[{\"role\": \"Sara\", \"textEn\": \"I feel sad today. I lost my favourite umbrella on the bus.\", \"textVi\": \"Hôm nay mình buồn quá. Mình làm mất chiếc ô yêu thích trên xe buýt.\", \"ttsText\": \"I feel sad today. I lost my favourite umbrella on the bus.\"}, {\"role\": \"Linh\", \"textEn\": \"Don't worry. Maybe the driver found it. Let's ask at the station.\", \"textVi\": \"Đừng lo. Có thể bác tài đã nhặt được. Mình hỏi ở bến xe nhé.\", \"ttsText\": \"Don't worry. Maybe the driver found it. Let's ask at the station.\"}]" },
        };

        var questionIndex = 0;
        for (var stageIndex = 0; stageIndex < stages.Length; stageIndex++)
        {
            var stageDef = stages[stageIndex];
            var stage = await _stageRepo.FirstOrDefaultAsync(
                x => x.Code == stageDef.Code || x.Name == stageDef.NameVi);
            if (stage == null)
            {
                stage = new CourseStage(_guidGenerator.Create(), tenantId)
                {
                    Code = stageDef.Code,
                    Name = stageDef.NameVi,
                    CefrLevel = stageDef.Cefr,
                    Order = stageDef.Order,
                    Description = $"Học đoạn {stageDef.NameVi} ({stageDef.NameEn})",
                    IsActive = true
                };
                stage.SetProperty("NameEn", stageDef.NameEn);
                stage.SetProperty("Icon", stageDef.Icon);
                stage.SetProperty("Color", stageDef.Color);
                await _stageRepo.InsertAsync(stage, autoSave: true);
            }

            var unitCode = $"{stageDef.Code}-unit-1";
            var unit = await _unitRepo.FirstOrDefaultAsync(x => x.Code == unitCode);
            if (unit == null)
            {
                unit = new CourseUnit(_guidGenerator.Create(), tenantId)
                {
                    StageId = stage.Id,
                    Code = unitCode,
                    Name = unitTitles[stageIndex].Vi,
                    Order = 1,
                    Description = unitTitles[stageIndex].En,
                    IsActive = true
                };
                unit.SetProperty("NameEn", unitTitles[stageIndex].En);
                await _unitRepo.InsertAsync(unit, autoSave: true);
            }

            for (var chapterOffset = 0; chapterOffset < 2; chapterOffset++)
            {
                var chapterIndex = stageIndex * 2 + chapterOffset;
                var chapterCode = $"{stageDef.Code}-unit-1-chapter-{chapterOffset + 1}";
                var chapter = await _chapterRepo.FirstOrDefaultAsync(x => x.Code == chapterCode);
                if (chapter == null)
                {
                    chapter = new CourseChapter(_guidGenerator.Create(), tenantId)
                    {
                        UnitId = unit.Id,
                        Code = chapterCode,
                        Name = chapterTitles[chapterIndex].Vi,
                        Order = chapterOffset + 1,
                        Description = chapterTitles[chapterIndex].En,
                        IsActive = true
                    };
                    chapter.SetProperty("NameEn", chapterTitles[chapterIndex].En);
                    chapter.SetProperty("RewardSpiritStones", 20 + stageIndex * 10);
                    await _chapterRepo.InsertAsync(chapter, autoSave: true);
                }

                var count = chapterQuestionCounts[chapterIndex];
                for (var i = 0; i < count && questionIndex < questions.Count; i++, questionIndex++)
                {
                    var seed = questions[questionIndex];
                    var exists = await _questionRepo.CountAsync(
                        x => x.ChapterId == chapter.Id && x.Content == seed.PromptVi) > 0;
                    if (exists) continue;
                    var question = new Question(_guidGenerator.Create(), tenantId)
                    {
                        ChapterId = chapter.Id,
                        Type = seed.Type,
                        CefrLevel = stageDef.Cefr,
                        Skill = seed.Skill,
                        Content = seed.PromptVi,
                        OptionsJson = seed.OptionsJson,
                        CorrectAnswer = seed.CorrectAnswer,
                        Explanation = seed.ExplanationVi,
                        Score = 1,
                        IsActive = true
                    };
                    question.SetProperty("PromptEn", seed.PromptEn);
                    if (seed.Passage != null) question.SetProperty("Passage", seed.Passage);
                    if (seed.AudioText != null) question.SetProperty("AudioText", seed.AudioText);
                    if (seed.StoryScriptJson != null) question.SetProperty("StoryScriptJson", seed.StoryScriptJson);
                    question.SetProperty("ExplanationEn", seed.ExplanationEn);
                    question.SetProperty("Difficulty", stageIndex + 1);
                    await _questionRepo.InsertAsync(question, autoSave: true);
                }
            }
        }
    }
}
