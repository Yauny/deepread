package com.deepread.dto;

import com.deepread.entity.Layer;
import com.deepread.entity.Recall;
import com.deepread.entity.StuckPoint;
import lombok.Data;

import java.util.List;

/**
 * 书籍详情聚合响应（GET /api/books/:id）。
 * 契约见 docs/api-design.md §4.3。
 */
@Data
public class BookDetail {

    private BookView book;
    private List<Layer> layers;
    private RecallsView recalls;
    private List<StuckPoint> stuckPoints;
    private Integer openStuckCount;

    @Data
    public static class BookView {
        private String id;
        private String title;
        private String author;
        private String cover;
        private String status;
        /** light=浅读 / deep=深耕 */
        private String mode;
        /** 是否已动笔（模式锁定） */
        private Boolean modeLocked;
        private Integer currentLayer;
        private String createdAt;
        private String updatedAt;
        private String abandonedReason;
        private Integer overdueDays;
        private Boolean isMastered;
    }

    @Data
    public static class RecallsView {
        private List<Recall> completed;
        private NextDue nextDue;

        @Data
        public static class NextDue {
            private Integer round;
            private String dueDate;
            /** pending / due / overdue */
            private String status;
            private Integer overdueDays;
        }
    }
}
