package com.deepread.dto;

import com.deepread.entity.Book;
import com.deepread.entity.Habit;
import com.deepread.entity.Note;
import lombok.Data;

import java.util.List;

/**
 * 首页看板聚合响应（GET /api/dashboard）。
 * 契约见 docs/api-design.md §4.13；扎根扩展：问题池增量卡 / 明日小事回显 / 今日习惯 / 周月回顾。
 */
@Data
public class Dashboard {

    private Focus focus;
    private List<DueRecallItem> dueRecalls;
    private Integer openStuckCount;
    /** 昨晚"明天小事"回显内容（仅当天；null=无回显） */
    private String morrowEcho;
    /** 问题池增量卡（"这周，你在想 N 件事"） */
    private QuestionPool questionPool;
    /** 今日待办习惯（active 且今天未记录） */
    private List<Habit> todoHabits;
    /** 距最近反思的缺席天数（≥3 触发回归引导；无记录为很大值） */
    private Long absentDays;
    /** 周/月回顾到期派生（各一条） */
    private List<ReviewDue> reviews;

    @Data
    public static class Focus {
        /**
         * morrow_echo（明日小事回显）/ recall_due（书闪回）/ goal_review_due（目标回顾）/
         * review_due（周月回顾）/ continue_reading / start_reading / empty
         */
        private String type;
        private Book book;
        /** review / echo / continue / start */
        private String action;
        private RecallRef recall;
        /** goal_review_due：到期目标引用 */
        private String goalId;
        private String goalTitle;
        /** review_due：weekly / monthly */
        private String reviewType;
        /** morrow_echo：回显文案 */
        private String echoText;
    }

    @Data
    public static class RecallRef {
        private Integer round;
        private String dueDate;
    }

    @Data
    public static class DueRecallItem {
        private String bookId;
        private String bookTitle;
        private Integer round;
        private String dueDate;
        private Integer overdueDays;
    }

    @Data
    public static class QuestionPool {
        /** 本周新捕捉的问题数（增量数字） */
        private Long weekCount;
        /** 本周问题时间线（倒序，含沉睡标记） */
        private List<Note> items;
    }

    @Data
    public static class ReviewDue {
        /** weekly / monthly */
        private String type;
        private Integer round;
        private String dueDate;
        /** pending / due / overdue */
        private String status;
        private Integer overdueDays;
    }
}
