package com.deepread.service;

import com.deepread.common.ApiException;
import com.deepread.common.IdGen;
import com.deepread.entity.Note;
import com.deepread.entity.Review;
import com.deepread.mapper.BookMapper;
import com.deepread.mapper.GoalMapper;
import com.deepread.mapper.HabitLogMapper;
import com.deepread.mapper.HabitMapper;
import com.deepread.mapper.NoteMapper;
import com.deepread.mapper.ReflectionMapper;
import com.deepread.mapper.ReviewMapper;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 周/月回顾业务：六问模板；到期推导复用 ScheduleEngine；月回顾沉淀回望卡（0 不显示）。
 * 候车室唤醒：月回顾提交时随机带回 1-2 条沉睡问题（3 天未动）。
 */
@Service
@RequiredArgsConstructor
public class ReviewService {

    public static final String WEEKLY = "weekly";
    public static final String MONTHLY = "monthly";
    public static final int ANSWER_COUNT = 6;
    public static final int WEEKLY_INTERVAL_DAYS = 7;
    public static final int MONTHLY_INTERVAL_DAYS = 30;
    /** 唤醒上限：随机带回 1-2 条沉睡问题 */
    public static final int MAX_AWAKEN = 2;

    /** 六问模板（周/月回顾共用，answers 与模板顺序对应；PRD §5.6 / §九 文案） */
    public static final List<String> QUESTIONS = List.of(
            "这周最重要的一件事（一句话）",
            "这周学到/悟到的，和生活有什么关系",
            "这周的你，有什么想讲给别人听的",
            "财务反思（选填）：这周最大的一笔消费是什么？值吗？",
            "自省（选填）：这周，有没有想做但没做的事？",
            "下周最想推进的一件事");

    private final ReviewMapper reviewMapper;
    private final BookMapper bookMapper;
    private final GoalMapper goalMapper;
    private final ReflectionMapper reflectionMapper;
    private final HabitMapper habitMapper;
    private final HabitLogMapper habitLogMapper;
    private final NoteMapper noteMapper;
    private final NoteService noteService;
    private final ObjectMapper objectMapper;
    private final IdGen idGen;

    /** 到期派生（首轮无基准 → 立即引导） */
    public NextDue nextDue(String type, LocalDateTime now) {
        validateType(type);
        Review latest = reviewMapper.findLatest(type);
        long completed = reviewMapper.countByType(type);
        if (latest == null) {
            return new NextDue(1, now, "due", 0);
        }
        int interval = WEEKLY.equals(type) ? WEEKLY_INTERVAL_DAYS : MONTHLY_INTERVAL_DAYS;
        int[] intervals = new int[Math.max(1, (int) completed + 1)];
        Arrays.fill(intervals, interval);
        ScheduleEngine.Due due = ScheduleEngine.nextDue((int) completed,
                latest.getCreatedAt(), intervals, ScheduleEngine.OVERDUE_GRACE_DAYS, now);
        if (due == null) return null;
        return new NextDue(due.round(), due.dueDate(), due.status(), due.overdueDays());
    }

    /**
     * 提交回顾：六问 answers（与模板顺序对应，可为空串）。
     * 月回顾额外聚合沉淀回望卡（只统计非 0 项）并唤醒 1-2 条沉睡问题。
     */
    public ReviewSubmit submit(String type, List<String> answers, LocalDateTime now) {
        validateType(type);
        if (answers == null || answers.size() != ANSWER_COUNT) {
            throw new ApiException("ANSWER_COUNT", 400, "请完成六问再提交（可留空）");
        }


        Review review = new Review();
        review.setId(idGen.uuid());
        review.setType(type);
        review.setAnswers(writeJson(answers.stream().map(this::trim).toList()));
        review.setSummary(null);
        review.setCreatedAt(now);
        reviewMapper.insert(review);

        List<Note> awakened = new ArrayList<>();
        if (MONTHLY.equals(type)) {
            review.setSummary(writeJson(buildSummary(now)));
            reviewMapper.updateById(review);
            awakened = awakenDormant(now);
        }
        return new ReviewSubmit(review, awakened);
    }

    /** 某类型回顾历史（倒序） */
    public List<Review> listByType(String type) {
        validateType(type);
        return reviewMapper.selectList(new com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper<Review>()
                .eq(Review::getType, type)
                .orderByDesc(Review::getCreatedAt));
    }

    /** 到期结果（round/dueDate/status/overdueDays） */
    public record NextDue(int round, LocalDateTime dueDate, String status, int overdueDays) {}

    /** 提交结果：review + 月回顾唤醒的沉睡问题（可空列表） */
    public record ReviewSubmit(Review review, List<Note> awakened) {}

    /** 沉淀回望卡聚合（近 30 天窗口；0 不显示） */
    private Map<String, Object> buildSummary(LocalDateTime now) {
        LocalDate since = now.toLocalDate().minusDays(30);
        Map<String, Object> summary = new LinkedHashMap<>();

        long mastered = bookMapper.countMastered();
        if (mastered > 0) summary.put("booksMastered", mastered);

        long goalsDone = goalMapper.countDoneGoals();
        if (goalsDone > 0) summary.put("goalsDone", goalsDone);

        long reflections = reflectionMapper.countSince(since);
        if (reflections > 0) summary.put("reflections", reflections);

        long habitLogs = 0;
        for (com.deepread.entity.Habit h : habitMapper.listAll()) {
            habitLogs += habitLogMapper.countSince(h.getId(), since);
        }
        if (habitLogs > 0) summary.put("habitLogs", habitLogs);

        long notes = noteMapper.countNotesSince(now.minusDays(30));
        if (notes > 0) summary.put("notes", notes);

        return summary;
    }

    /** 候车室唤醒：沉睡问题随机带回 1-2 条（最旧优先池内随机） */
    private List<Note> awakenDormant(LocalDateTime now) {
        List<Note> pool = noteService.listDormantQuestions(now);
        if (pool.isEmpty()) return List.of();
        Collections.shuffle(pool);
        return pool.subList(0, Math.min(MAX_AWAKEN, pool.size()));
    }

    private void validateType(String type) {
        if (!WEEKLY.equals(type) && !MONTHLY.equals(type)) {
            throw ApiException.invalidKind("回顾");
        }
    }

    private String trim(String s) {
        return s == null ? "" : s.trim();
    }

    private String writeJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (Exception e) {
            throw new ApiException("JSON_ERROR", 500, "数据序列化失败");
        }
    }
}
