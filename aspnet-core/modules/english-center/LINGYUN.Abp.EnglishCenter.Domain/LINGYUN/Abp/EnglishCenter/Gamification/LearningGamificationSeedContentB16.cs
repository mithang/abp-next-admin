using System.Text.Json;
using LINGYUN.Abp.EnglishCenter.Learning;
using Volo.Abp.Data;
using Volo.Abp.Domain.Repositories;

namespace LINGYUN.Abp.EnglishCenter.Gamification;

/// <summary>
/// B16 mở rộng ngân hàng câu hỏi seed: mỗi học đoạn thêm unit 2 (2 chương
/// chủ đề thật x 5 câu) và bù 1 câu cho 4 chương cũ chỉ có 4 câu, đưa tổng
/// lên 16 chương / 80 câu (20 câu/học đoạn), mọi chương >= 5 câu.
/// Idempotent theo Code (unit/chapter) và ChapterId+Content (question),
/// không sửa/xoá dữ liệu cũ; câu seed mới đều ReviewStatus=Approved.
/// Format OptionsJson/CorrectAnswer đúng schema chấm của LearnerEngine
/// (optionIds / pairs / sequence).
/// </summary>
public partial class LearningGamificationDataSeedContributor
{
    private class SeedChapterDef
    {
        public string NameVi { get; set; } = default!;
        public string NameEn { get; set; } = default!;
        public SeedQuestion[] Questions { get; set; } = default!;
    }

    private class SeedUnitDef
    {
        public string NameVi { get; set; } = default!;
        public string NameEn { get; set; } = default!;
        public SeedChapterDef[] Chapters { get; set; } = default!;
    }

    private async Task<CourseUnit> EnsureUnitAsync(CourseStage stage, string code,
        string nameVi, string nameEn, int order, Guid? tenantId)
    {
        var unit = await _unitRepo.FirstOrDefaultAsync(x => x.Code == code);
        if (unit != null)
        {
            // QA B16: seed demo tạo trước unit-1 với tên generic
            // "Unit 1 - <học đoạn>" và không có NameEn; đổi sang tên chủ đề
            // thật. Tên admin đã tự sửa (không generic) thì giữ nguyên.
            var generic = unit.Name.StartsWith("Unit ", StringComparison.Ordinal)
                          && unit.Name.Contains(" - ");
            var missingNameEn = string.IsNullOrWhiteSpace(
                unit.GetProperty<string>("NameEn"));
            if (generic || missingNameEn)
            {
                if (generic) unit.Name = nameVi;
                if (missingNameEn) unit.SetProperty("NameEn", nameEn);
                await _unitRepo.UpdateAsync(unit, autoSave: true);
            }
            return unit;
        }
        unit = new CourseUnit(_guidGenerator.Create(), tenantId)
        {
            StageId = stage.Id,
            Code = code,
            Name = nameVi,
            Order = order,
            Description = nameEn,
            IsActive = true
        };
        unit.SetProperty("NameEn", nameEn);
        await _unitRepo.InsertAsync(unit, autoSave: true);
        return unit;
    }

    private async Task<CourseChapter> EnsureChapterAsync(CourseUnit unit, string code,
        string nameVi, string nameEn, int order, int rewardSpiritStones, Guid? tenantId)
    {
        var chapter = await _chapterRepo.FirstOrDefaultAsync(x => x.Code == code);
        if (chapter != null)
        {
            // QA B16: như EnsureUnitAsync — chương unit-1 do seed demo tạo
            // trước có tên generic "Chương N - <học đoạn>", thiếu NameEn.
            var generic = chapter.Name.StartsWith("Chương ", StringComparison.Ordinal)
                          && chapter.Name.Contains(" - ");
            var missingNameEn = string.IsNullOrWhiteSpace(
                chapter.GetProperty<string>("NameEn"));
            if (generic || missingNameEn)
            {
                if (generic) chapter.Name = nameVi;
                if (missingNameEn) chapter.SetProperty("NameEn", nameEn);
                await _chapterRepo.UpdateAsync(chapter, autoSave: true);
            }
            return chapter;
        }
        chapter = new CourseChapter(_guidGenerator.Create(), tenantId)
        {
            UnitId = unit.Id,
            Code = code,
            Name = nameVi,
            Order = order,
            Description = nameEn,
            IsActive = true
        };
        chapter.SetProperty("NameEn", nameEn);
        chapter.SetProperty("RewardSpiritStones", rewardSpiritStones);
        await _chapterRepo.InsertAsync(chapter, autoSave: true);
        return chapter;
    }

    private async Task EnsureQuestionAsync(CourseChapter chapter, SeedQuestion seed,
        string cefrLevel, int difficulty, Guid? tenantId)
    {
        // QA B16: ngân hàng seed có câu trùng PromptVi trong cùng chương
        // (VD "Sắp xếp thành câu đúng.") nhưng khác lựa chọn; dedup chỉ theo
        // Content làm mất câu, chương còn 4 câu. Dedup theo Content+Options.
        var exists = await _questionRepo.CountAsync(
            x => x.ChapterId == chapter.Id && x.Content == seed.PromptVi
                 && x.OptionsJson == seed.OptionsJson) > 0;
        if (exists) return;
        var question = new Question(_guidGenerator.Create(), tenantId)
        {
            ChapterId = chapter.Id,
            Type = seed.Type,
            CefrLevel = cefrLevel,
            Skill = seed.Skill,
            Content = seed.PromptVi,
            OptionsJson = seed.OptionsJson,
            CorrectAnswer = seed.CorrectAnswer,
            Explanation = seed.ExplanationVi,
            Score = 1,
            IsActive = true,
            ReviewStatus = QuestionReviewStatuses.Approved
        };
        question.SetProperty("PromptEn", seed.PromptEn);
        if (seed.Passage != null) question.SetProperty("Passage", seed.Passage);
        if (seed.AudioText != null) question.SetProperty("AudioText", seed.AudioText);
        if (seed.StoryScriptJson != null) question.SetProperty("StoryScriptJson", seed.StoryScriptJson);
        question.SetProperty("ExplanationEn", seed.ExplanationEn);
        question.SetProperty("Difficulty", difficulty);
        await _questionRepo.InsertAsync(question, autoSave: true);
    }

    // ---------- Builder gọn cho câu seed B16 ----------

    private static SeedQuestion Choice(string type, string skill,
        string promptVi, string promptEn,
        (string? Vi, string? En)[] options, int correctIndex,
        string explanationVi, string explanationEn,
        string? passage = null, string? audioText = null)
        => new()
        {
            Type = type,
            Skill = skill,
            PromptVi = promptVi,
            PromptEn = promptEn,
            Passage = passage,
            AudioText = audioText,
            OptionsJson = JsonSerializer.Serialize(options.Select((o, i) => new
            {
                id = ((char)('a' + i)).ToString(),
                textVi = o.Vi,
                textEn = o.En
            })),
            CorrectAnswer = JsonSerializer.Serialize(new
            {
                optionIds = new[] { ((char)('a' + correctIndex)).ToString() }
            }),
            ExplanationVi = explanationVi,
            ExplanationEn = explanationEn
        };

    private static SeedQuestion Match(string promptVi, string promptEn,
        (string En, string Vi)[] pairs, string explanationVi, string explanationEn)
    {
        var options = pairs.Select((p, i) => new
            {
                id = $"l{i + 1}", textVi = (string?)null, textEn = (string?)p.En
            })
            .Concat(pairs.Select((p, i) => new
            {
                id = $"r{i + 1}", textVi = (string?)p.Vi, textEn = (string?)null
            }));
        return new SeedQuestion
        {
            Type = "VocabularyMeaningMatch",
            Skill = "vocabulary",
            PromptVi = promptVi,
            PromptEn = promptEn,
            OptionsJson = JsonSerializer.Serialize(options),
            CorrectAnswer = JsonSerializer.Serialize(new
            {
                pairs = pairs.Select((_, i) => new[] { $"l{i + 1}", $"r{i + 1}" }).ToArray()
            }),
            ExplanationVi = explanationVi,
            ExplanationEn = explanationEn
        };
    }

    private static SeedQuestion Sequence(string promptVi, string promptEn,
        string[] parts, string explanationVi, string explanationEn)
        => new()
        {
            Type = "SentenceBuilding",
            Skill = "sentence",
            PromptVi = promptVi,
            PromptEn = promptEn,
            OptionsJson = JsonSerializer.Serialize(parts.Select((part, i) => new
            {
                id = ((char)('a' + i)).ToString(),
                textVi = (string?)null,
                textEn = (string?)part
            })),
            CorrectAnswer = JsonSerializer.Serialize(new
            {
                sequence = parts.Select((_, i) => ((char)('a' + i)).ToString()).ToArray()
            }),
            ExplanationVi = explanationVi,
            ExplanationEn = explanationEn
        };

    // ---------- Bù câu cho chương cũ có 4 câu (chapterIndex 2,3,5,7) ----------

    private static readonly Dictionary<int, SeedQuestion> TopUpQuestions = new()
    {
        // elementary (A2) unit 1 chương 1: Hội thoại & nghe hiểu
        [2] = Choice("DialogueCompletion", "speaking",
            "A: 'Excuse me, where is the nearest bus stop?'  B: '___'",
            "Complete the dialogue.",
            [
                ("Ở đằng kia, cạnh ngân hàng.", "It's over there, next to the bank."),
                ("Tôi đi xe buýt mỗi ngày.", "I take the bus every day."),
                ("Xe buýt màu xanh dương.", "The bus is blue."),
                ("Hẹn gặp bạn ngày mai.", "See you tomorrow.")
            ], 0,
            "Trả lời chỉ đường: It's over there, next to the bank.",
            "Give directions: over there, next to the bank."),
        // elementary (A2) unit 1 chương 2: Ngữ pháp nền tảng
        [3] = Choice("GrammarTense", "grammar-present-continuous",
            "Chọn đáp án đúng: 'Look! The baby ___ .'",
            "Choose the correct answer.",
            [
                ("ngủ (nguyên thể)", "sleep"),
                ("ngủ (hiện tại đơn)", "sleeps"),
                ("đang ngủ", "is sleeping"),
                ("đã ngủ", "slept")
            ], 2,
            "'Look!' báo hành động đang xảy ra: hiện tại tiếp diễn is sleeping.",
            "Present continuous after 'Look!'."),
        // advanced (B1) unit 1 chương 2: Kể chuyện & ghép câu
        [5] = Sequence(
            "Sắp xếp thành câu đúng về chuyến cắm trại cuối tuần.",
            "Put the words in the correct order.",
            ["Although it rained", "we still", "went camping", "last weekend"],
            "Although it rained, we still went camping last weekend.",
            "Although + clause, main clause."),
        // expert (B2) unit 1 chương 2: Thử thách cao cấp
        [7] = Choice("VocabularyChoice", "vocabulary",
            "Từ đồng nghĩa gần nhất với 'reluctant' là gì?",
            "Which word is closest in meaning to 'reluctant'?",
            [
                ("háo hức", "eager"),
                ("miễn cưỡng, không muốn", "unwilling"),
                ("tự tin", "confident"),
                ("bất cẩn", "careless")
            ], 1,
            "reluctant = miễn cưỡng, gần nghĩa unwilling.",
            "reluctant means unwilling.")
    };

    // ---------- Unit 2 cho 4 học đoạn ----------

    private static readonly SeedUnitDef[] SecondUnits =
    [
        // ===== Beginner A1 =====
        new SeedUnitDef
        {
            NameVi = "Gia đình & trường học",
            NameEn = "Family & School",
            Chapters =
            [
                new SeedChapterDef
                {
                    NameVi = "Gia đình và bạn bè",
                    NameEn = "Family & Friends",
                    Questions =
                    [
                        Choice("VocabularyChoice", "vocabulary",
                            "Từ nào có nghĩa là 'mẹ'?",
                            "Which word means 'mẹ'?",
                            [("mẹ", "mother"), ("bố", "father"), ("chị/em gái", "sister"), ("anh/em trai", "brother")], 0,
                            "mother = mẹ, father = bố.", "mother and father."),
                        Choice("MeaningChoice", "vocabulary",
                            "Câu 'This is my friend.' có nghĩa là gì?",
                            "What does 'This is my friend.' mean?",
                            [("Đây là bạn của tôi.", null), ("Đây là thầy giáo của tôi.", null),
                             ("Đó là bạn của bạn.", null), ("Tôi có một người bạn mới.", null)], 0,
                            "This is my friend. = Đây là bạn của tôi.", "Introducing a friend."),
                        Match("Ghép từ chỉ người thân với nghĩa đúng.",
                            "Match the family words with their meanings.",
                            [("father", "bố"), ("sister", "chị/em gái"), ("baby", "em bé")],
                            "father = bố, sister = chị/em gái, baby = em bé.",
                            "Family words."),
                        Choice("DialogueCompletion", "speaking",
                            "A: 'What's your name?'  B: '___'",
                            "Complete the dialogue.",
                            [("Tên tôi là Linh.", "My name is Linh."), ("Tôi mười tuổi.", "I am ten."),
                             ("Tôi sống ở Hà Nội.", "I live in Hanoi."), ("Tôi thích tiếng Anh.", "I like English.")], 0,
                            "Hỏi tên thì trả lời: My name is ...", "Answer with your name."),
                        Choice("GrammarTense", "grammar-be",
                            "Chọn đáp án đúng: 'They ___ my classmates.'",
                            "Choose the correct answer.",
                            [("là (số nhiều)", "are"), ("là (ngôi thứ 3)", "is"),
                             ("là (với I)", "am"), ("thì, là", "be")], 0,
                            "Chủ ngữ số nhiều They đi với are.", "Use 'are' with 'they'.")
                    ]
                },
                new SeedChapterDef
                {
                    NameVi = "Đồ dùng học tập & màu sắc",
                    NameEn = "School Supplies & Colors",
                    Questions =
                    [
                        Choice("VocabularyChoice", "vocabulary",
                            "Từ nào chỉ 'cây bút chì'?",
                            "Which word means 'cây bút chì'?",
                            [("bút chì", "pencil"), ("thước kẻ", "ruler"),
                             ("cục tẩy", "eraser"), ("vở", "notebook")], 0,
                            "pencil = bút chì, ruler = thước kẻ.", "School supplies."),
                        Choice("VocabularyChoice", "vocabulary",
                            "'What color is the sun?' — Mặt trời màu gì?",
                            "What color is the sun?",
                            [("Màu vàng", "Yellow"), ("Màu xanh dương", "Blue"),
                             ("Màu xanh lá", "Green"), ("Màu đen", "Black")], 0,
                            "The sun is yellow. = Mặt trời màu vàng.", "The sun is yellow."),
                        Choice("ListeningComprehension", "listening",
                            "Nghe và chọn: Giáo viên yêu cầu học sinh làm gì?",
                            "Listen: What does the teacher ask students to do?",
                            [("Mở sách trang 10", "Open the book to page ten"),
                             ("Đóng sách lại", "Close the book"),
                             ("Viết vào trang 10", "Write on page ten"),
                             ("Đọc trang 2", "Read page two")], 0,
                            "'open your book to page ten' = mở sách trang 10.",
                            "Open your book to page ten.",
                            audioText: "Please open your book to page ten."),
                        Sequence("Sắp xếp thành câu đúng về chiếc cặp của bạn.",
                            "Put the words in the correct order.",
                            ["I", "have", "a red", "school bag"],
                            "I have a red school bag. = Tôi có một chiếc cặp màu đỏ.",
                            "I have a red school bag."),
                        Choice("SituationResponse", "speaking",
                            "Bạn muốn mượn bút của bạn cùng bàn. Bạn nói gì?",
                            "You want to borrow your classmate's pen. What do you say?",
                            [("Cho mình mượn bút được không?", "Can I borrow your pen, please?"),
                             ("Bút của bạn màu đỏ.", "Your pen is red."),
                             ("Mình có hai cây bút.", "I have two pens."),
                             ("Cảm ơn bạn rất nhiều.", "Thank you very much.")], 0,
                            "Mượn đồ lịch sự: Can I borrow your pen, please?",
                            "Ask to borrow politely.")
                    ]
                }
            ]
        },
        // ===== Elementary A2 =====
        new SeedUnitDef
        {
            NameVi = "Ăn uống & mua sắm",
            NameEn = "Food & Shopping",
            Chapters =
            [
                new SeedChapterDef
                {
                    NameVi = "Tại quán ăn",
                    NameEn = "At the Restaurant",
                    Questions =
                    [
                        Choice("DialogueCompletion", "speaking",
                            "Phục vụ: 'Are you ready to order?'  Bạn: '___'",
                            "Complete the dialogue.",
                            [("Vâng, cho tôi cơm gà ạ.", "Yes, I'd like the chicken rice, please."),
                             ("Tôi đến từ Việt Nam.", "I am from Vietnam."),
                             ("Quán này rất đẹp.", "This restaurant is beautiful."),
                             ("Hẹn gặp lại sau nhé.", "See you later.")], 0,
                            "Gọi món lịch sự: I'd like ..., please.", "Order politely with I'd like."),
                        Choice("VocabularyChoice", "vocabulary",
                            "Từ nào chỉ 'thực đơn' trong quán ăn?",
                            "Which word means 'thực đơn'?",
                            [("thực đơn", "menu"), ("hóa đơn", "bill"),
                             ("cái bàn", "table"), ("phục vụ", "waiter")], 0,
                            "menu = thực đơn, bill = hóa đơn.", "menu and bill."),
                        Choice("ListeningComprehension", "listening",
                            "Nghe và chọn: Món súp được nhận xét thế nào?",
                            "Listen: How is the soup described?",
                            [("Hơi cay nhưng rất ngon", "A little spicy but delicious"),
                             ("Quá mặn", "Too salty"),
                             ("Nguội và nhạt", "Cold and tasteless"),
                             ("Rất ngọt", "Very sweet")], 0,
                            "'a little spicy, but very delicious' = hơi cay nhưng rất ngon.",
                            "A little spicy but delicious.",
                            audioText: "The soup is a little spicy, but very delicious."),
                        Choice("GrammarTense", "grammar-comparative",
                            "Chọn đáp án đúng: 'This restaurant is ___ than that one.'",
                            "Choose the correct answer.",
                            [("rẻ", "cheap"), ("rẻ hơn", "cheaper"),
                             ("rẻ nhất", "cheapest"), ("rẻ hơn (sai)", "more cheaper")], 1,
                            "So sánh hơn với than: cheaper than.", "Comparative: cheaper than."),
                        Choice("ReadingComprehension", "reading",
                            "Sau bữa tối, Mai làm gì?",
                            "What does Mai do after dinner?",
                            [("Rửa bát", "Washes the dishes"), ("Nấu cá", "Cooks fish"),
                             ("Đi chợ", "Goes to the market"), ("Làm bài tập", "Does homework")], 0,
                            "'Mai helps wash the dishes after dinner' = Mai rửa bát sau bữa tối.",
                            "Mai washes the dishes.",
                            passage: "Mai's family eats dinner at 7 p.m. Her mother cooks rice, fish and vegetables. Mai helps wash the dishes after dinner.")
                    ]
                },
                new SeedChapterDef
                {
                    NameVi = "Mua sắm và giá cả",
                    NameEn = "Shopping & Prices",
                    Questions =
                    [
                        Choice("DialogueCompletion", "speaking",
                            "A: 'How much is this shirt?'  B: '___'",
                            "Complete the dialogue.",
                            [("200 nghìn đồng ạ.", "It's 200,000 dong."),
                             ("Nó màu xanh dương.", "It's blue."),
                             ("Cỡ M ạ.", "Size M."),
                             ("Ở đằng kia ạ.", "Over there.")], 0,
                            "Hỏi giá thì trả lời số tiền: It's ... dong.", "Answer with the price."),
                        Choice("VocabularyChoice", "vocabulary",
                            "Từ nào có nghĩa là 'giảm giá'?",
                            "Which word means 'giảm giá'?",
                            [("giảm giá", "discount"), ("giá cả", "price"),
                             ("kích cỡ", "size"), ("thu ngân", "cashier")], 0,
                            "discount = giảm giá, price = giá cả.", "discount and price."),
                        Choice("GrammarTense", "grammar-quantifiers",
                            "Chọn đáp án đúng: 'How ___ money do you have?'",
                            "Choose the correct answer.",
                            [("bao nhiêu (không đếm được)", "much"), ("bao nhiêu (đếm được)", "many"),
                             ("ít", "few"), ("dài", "long")], 0,
                            "money không đếm được nên dùng How much.", "How much money."),
                        Match("Ghép từ về mua sắm với nghĩa đúng.",
                            "Match the shopping words with their meanings.",
                            [("cheap", "rẻ"), ("expensive", "đắt"), ("free", "miễn phí")],
                            "cheap = rẻ, expensive = đắt, free = miễn phí.",
                            "Shopping words."),
                        Choice("SituationResponse", "speaking",
                            "Bạn muốn thử đôi giày trong cửa hàng. Bạn nói gì?",
                            "You want to try on shoes in a shop. What do you say?",
                            [("Tôi thử đôi giày này được không?", "Can I try these shoes on?"),
                             ("Đôi giày này đẹp quá.", "These shoes are beautiful."),
                             ("Tôi thích màu đen.", "I like black."),
                             ("Cửa hàng đóng cửa lúc mấy giờ?", "What time does the shop close?")], 0,
                            "Thử đồ: Can I try ... on?", "Try something on.")
                    ]
                }
            ]
        },
        // ===== Advanced B1 =====
        new SeedUnitDef
        {
            NameVi = "Du lịch & trải nghiệm",
            NameEn = "Travel & Experiences",
            Chapters =
            [
                new SeedChapterDef
                {
                    NameVi = "Đặt vé và khách sạn",
                    NameEn = "Booking Tickets & Hotels",
                    Questions =
                    [
                        Choice("DialogueCompletion", "speaking",
                            "Khách: 'I'd like to book a double room for two nights.'  Lễ tân: '___'",
                            "Complete the dialogue.",
                            [("Vâng ạ. Cho tôi xin tên của anh/chị.", "Certainly. May I have your name, please?"),
                             ("Bữa sáng lúc 7 giờ ạ.", "Breakfast is at seven."),
                             ("Hồ bơi ở tầng thượng ạ.", "The pool is on the top floor."),
                             ("Chúc anh/chị ngủ ngon.", "Good night.")], 0,
                            "Lễ tân xác nhận và hỏi tên khách.", "The receptionist asks for your name."),
                        Choice("VocabularyChoice", "vocabulary",
                            "Từ nào có nghĩa là 'hành lý'?",
                            "Which word means 'hành lý'?",
                            [("hành lý", "luggage"), ("vé", "ticket"),
                             ("hộ chiếu", "passport"), ("bản đồ", "map")], 0,
                            "luggage = hành lý, passport = hộ chiếu.", "luggage and passport."),
                        Choice("ListeningComprehension", "listening",
                            "Nghe và chọn: Vì sao chuyến bay đi Huế bị chậm?",
                            "Listen: Why is the flight to Hue delayed?",
                            [("Thời tiết xấu", "Bad weather"), ("Thiếu phi công", "No pilot"),
                             ("Máy bay hỏng", "A broken plane"), ("Sân bay đóng cửa", "The airport is closed")], 0,
                            "'delayed ... due to bad weather' = chậm vì thời tiết xấu.",
                            "Delayed due to bad weather.",
                            audioText: "Flight VN123 to Hue has been delayed by forty minutes due to bad weather."),
                        Choice("GrammarTense", "grammar-present-perfect",
                            "Chọn đáp án đúng: 'We ___ our tickets online already.'",
                            "Choose the correct answer.",
                            [("đã đặt (hiện tại hoàn thành)", "have booked"),
                             ("đặt hôm qua", "book yesterday"),
                             ("đặt (ngôi thứ 3)", "books"),
                             ("sẽ đặt (sai)", "will books")], 0,
                            "'already' dùng hiện tại hoàn thành: have booked.",
                            "Present perfect with already."),
                        Choice("ReadingComprehension", "reading",
                            "Khách phải trả phòng trước mấy giờ?",
                            "By what time must guests check out?",
                            [("Trước buổi trưa", "Before noon"), ("Trước 6 giờ sáng", "Before 6 a.m."),
                             ("Trước 9 giờ sáng", "Before 9 a.m."), ("Trước buổi tối", "Before the evening")], 0,
                            "'Check-out time is before noon' = trả phòng trước buổi trưa.",
                            "Check out before noon.",
                            passage: "The hotel offers free breakfast from 6 to 9 a.m. Guests can also use the swimming pool on the top floor. Check-out time is before noon.")
                    ]
                },
                new SeedChapterDef
                {
                    NameVi = "Kể lại chuyến đi",
                    NameEn = "Telling a Trip Story",
                    Questions =
                    [
                        Choice("GrammarTense", "grammar-past-continuous",
                            "Chọn đáp án đúng: 'While we ___ along the beach, it started to rain.'",
                            "Choose the correct answer.",
                            [("đang đi bộ (quá khứ tiếp diễn)", "were walking"),
                             ("đi bộ (hiện tại)", "walk"),
                             ("đi bộ (ngôi thứ 3)", "walks"),
                             ("đã đi bộ (sai)", "have walk")], 0,
                            "While + quá khứ tiếp diễn: were walking.", "While + past continuous."),
                        Sequence("Sắp xếp thành câu đúng về chuyến đi Đà Lạt.",
                            "Put the words in the correct order.",
                            ["Last summer", "my family travelled", "to Da Lat", "by coach"],
                            "Last summer, my family travelled to Da Lat by coach.",
                            "Time + subject + verb + place + transport."),
                        Choice("MeaningChoice", "vocabulary",
                            "Câu 'The view from the mountain was breathtaking.' có nghĩa là gì?",
                            "What does the sentence mean?",
                            [("Cảnh từ trên núi đẹp đến nghẹt thở.", null),
                             ("Đường lên núi rất dốc.", null),
                             ("Trên núi không có ai.", null),
                             ("Chúng tôi mệt vì leo núi.", null)], 0,
                            "breathtaking = đẹp đến nghẹt thở.", "breathtaking means extremely beautiful."),
                        Choice("SituationResponse", "speaking",
                            "Bạn muốn nói điều ấn tượng nhất trong chuyến đi là người dân thân thiện. Bạn nói gì?",
                            "You want to say the friendly local people impressed you most.",
                            [("Điều ấn tượng nhất với tôi là người dân địa phương thân thiện.",
                              "What impressed me most was the friendly local people."),
                             ("Tôi đã mua nhiều quà lưu niệm.", "I bought many souvenirs."),
                             ("Chuyến đi kéo dài ba ngày.", "The trip lasted three days."),
                             ("Tôi muốn quay lại vào năm sau.", "I want to come back next year.")], 0,
                            "What impressed me most was ... = Điều ấn tượng nhất là ...",
                            "What impressed me most was ..."),
                        Match("Ghép từ về du lịch với nghĩa đúng.",
                            "Match the travel words with their meanings.",
                            [("souvenir", "quà lưu niệm"), ("itinerary", "lịch trình"),
                             ("adventure", "cuộc phiêu lưu")],
                            "souvenir = quà lưu niệm, itinerary = lịch trình, adventure = cuộc phiêu lưu.",
                            "Travel words.")
                    ]
                }
            ]
        },
        // ===== Expert B2 =====
        new SeedUnitDef
        {
            NameVi = "Công việc & xã hội",
            NameEn = "Work & Society",
            Chapters =
            [
                new SeedChapterDef
                {
                    NameVi = "Phỏng vấn và môi trường công sở",
                    NameEn = "Interviews & Workplace",
                    Questions =
                    [
                        Choice("DialogueCompletion", "speaking",
                            "Nhà tuyển dụng: 'Why do you think you are suitable for this position?'  Ứng viên: '___'",
                            "Complete the interview dialogue.",
                            [("Kinh nghiệm chăm sóc khách hàng của tôi phù hợp với yêu cầu của công ty.",
                              "My experience in customer service matches your requirements."),
                             ("Tôi sống gần công ty.", "I live near the company."),
                             ("Tôi thích làm việc vào cuối tuần.", "I like working at weekends."),
                             ("Lương ở đây cao không ạ?", "Is the salary high here?")], 0,
                            "Trả lời phỏng vấn bằng kinh nghiệm phù hợp vị trí.",
                            "Link your experience to the requirements."),
                        Choice("VocabularyChoice", "vocabulary",
                            "Từ 'deadline' trong công việc có nghĩa là gì?",
                            "What does 'deadline' mean at work?",
                            [("hạn chót hoàn thành", null), ("mức lương", null),
                             ("thăng chức", null), ("đồng nghiệp", null)], 0,
                            "deadline = hạn chót hoàn thành công việc.", "A deadline is a time limit."),
                        Choice("GrammarTense", "grammar-passive",
                            "Chọn đáp án đúng: 'The report ___ by the team yesterday.'",
                            "Choose the correct answer.",
                            [("đã được hoàn thành (bị động)", "was completed"),
                             ("hoàn thành (nguyên thể)", "complete"),
                             ("hoàn thành (hiện tại)", "completes"),
                             ("đã hoàn thành (sai)", "has complete")], 0,
                            "Câu bị động quá khứ: was completed by ...", "Past passive: was completed."),
                        Choice("ReadingComprehension", "reading",
                            "Theo đoạn văn, một số quản lý lo ngại điều gì về làm việc từ xa?",
                            "What do some managers worry about remote work?",
                            [("Tinh thần đồng đội có thể giảm khi thiếu gặp mặt trực tiếp",
                              "Teamwork may suffer without face-to-face meetings"),
                             ("Nhân viên sẽ đi làm muộn hơn", "Staff will arrive later"),
                             ("Chi phí văn phòng sẽ tăng", "Office costs will rise"),
                             ("Internet ở nhà quá chậm", "Home internet is too slow")], 0,
                            "'teamwork may suffer without face-to-face meetings'.",
                            "Teamwork may suffer.",
                            passage: "Remote work has become common in many companies. It saves commuting time, but some managers worry that teamwork may suffer without face-to-face meetings."),
                        Choice("SituationResponse", "speaking",
                            "Trong cuộc họp, bạn muốn đề xuất xem lại ngân sách trước khi quyết định. Bạn nói gì?",
                            "In a meeting, you suggest reviewing the budget first.",
                            [("Tôi đề xuất chúng ta xem lại ngân sách trước khi đưa ra quyết định.",
                              "I suggest that we review the budget before making a decision."),
                             ("Ngân sách năm nay quá thấp.", "This year's budget is too low."),
                             ("Ai sẽ trình bày tiếp theo?", "Who will present next?"),
                             ("Cuộc họp kết thúc ở đây.", "The meeting ends here.")], 0,
                            "Đề xuất lịch sự: I suggest that we ...", "I suggest that we ...")
                    ]
                },
                new SeedChapterDef
                {
                    NameVi = "Môi trường và công nghệ",
                    NameEn = "Environment & Technology",
                    Questions =
                    [
                        Choice("VocabularyChoice", "vocabulary",
                            "Cụm 'renewable energy' có nghĩa là gì?",
                            "What does 'renewable energy' mean?",
                            [("năng lượng tái tạo", null), ("năng lượng hạt nhân", null),
                             ("nhiên liệu hóa thạch", null), ("điện lưới quốc gia", null)], 0,
                            "renewable energy = năng lượng tái tạo (mặt trời, gió...).",
                            "Renewable energy comes from sun and wind."),
                        Choice("GrammarTense", "grammar-reported-speech",
                            "Chọn đáp án đúng: 'She said that she ___ the new software the day before.'",
                            "Choose the correct answer.",
                            [("đã thử (quá khứ hoàn thành)", "had tested"),
                             ("thử (hiện tại)", "tests"),
                             ("sẽ thử ngày mai", "will test tomorrow"),
                             ("đang thử (sai)", "is test")], 0,
                            "Câu gián tiếp lùi thì: had tested ... the day before.",
                            "Reported speech: had tested."),
                        Choice("ListeningComprehension", "listening",
                            "Nghe và chọn: Các nhà khoa học cảnh báo điều gì?",
                            "Listen: What do scientists warn about?",
                            [("Nước biển dâng có thể đe dọa các thành phố ven biển",
                              "Rising sea levels could threaten coastal cities"),
                             ("Nhiệt độ sẽ giảm mạnh", "Temperatures will fall sharply"),
                             ("Rừng sẽ mọc lại nhanh chóng", "Forests will grow back quickly"),
                             ("Mưa sẽ ít hơn vào mùa hè", "There will be less summer rain")], 0,
                            "'rising sea levels could threaten coastal cities'.",
                            "Rising sea levels threaten coastal cities.",
                            audioText: "Scientists warn that rising sea levels could threaten coastal cities within the next thirty years."),
                        Match("Ghép thuật ngữ môi trường/công nghệ với nghĩa đúng.",
                            "Match the terms with their meanings.",
                            [("pollution", "ô nhiễm"),
                             ("artificial intelligence", "trí tuệ nhân tạo"),
                             ("recycle", "tái chế")],
                            "pollution = ô nhiễm, artificial intelligence = trí tuệ nhân tạo, recycle = tái chế.",
                            "Environment and technology terms."),
                        Choice("MeaningChoice", "vocabulary",
                            "Câu 'Technology has transformed the way we communicate.' có nghĩa là gì?",
                            "What does the sentence mean?",
                            [("Công nghệ đã thay đổi cách chúng ta giao tiếp.", null),
                             ("Công nghệ khiến chúng ta ít nói chuyện hơn.", null),
                             ("Chúng ta nên hạn chế dùng công nghệ.", null),
                             ("Giao tiếp ngày nay chậm hơn trước.", null)], 0,
                            "transform = biến đổi, thay đổi hoàn toàn.", "transform means change completely.")
                    ]
                }
            ]
        }
    ];
}
