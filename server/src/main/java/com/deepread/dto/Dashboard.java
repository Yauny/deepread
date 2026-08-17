package com.deepread.dto;

import com.deepread.entity.Book;
import lombok.Data;

import java.util.List;

/**
 * 首页看板聚合响应（GET /api/dashboard）。
 * 契约见 docs/api-design.md §4.13。
 */
@Data
public class Dashboard {

    private Focus focus;
    private List<DueRecallItem> dueRecalls;
    private Integer openStuckCount;

    @Data
    public static class Focus {
        /** recall_due / continue_reading / start_reading / empty */
        private String type;
        private Book book;
        /** review / continue / start */
        private String action;
        private RecallRef recall;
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
}
