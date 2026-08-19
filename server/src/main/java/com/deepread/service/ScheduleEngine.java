package com.deepread.service;

import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;

/**
 * 惰性派生引擎（PRD v2.0 §5.6）：所有"到期"均由上次完成时间 + 间隔序列派生，
 * 不落 pending 状态。纯函数，可直接单测。
 * 服务对象：书闪回（3-7-15 天）、目标回顾（7/14/30 天）、周/月回顾（7/30 天）。
 * 由 RecallService.nextDue 泛化抽取（docs/tech-selection.md T4）。
 */
public final class ScheduleEngine {

    /** 逾期宽限期（天）：超过则不再催促（温和折叠） */
    public static final int OVERDUE_GRACE_DAYS = 7;

    /** 到期推导结果（round 从 1 起） */
    public record Due(
            int round,
            LocalDateTime dueDate,
            String status,      // pending / due / overdue
            int overdueDays) {
    }

    private ScheduleEngine() {
    }

    /**
     * 推导下一次到期（纯函数）。
     *
     * @param completedCount  已完成轮数（0 = 链起点）
     * @param lastCompletedAt 链起点时间（completedCount=0 时）或第 N 次完成时间
     * @param intervalsDays   间隔序列（如 {3,7,15}）；长度 = 总轮数
     * @param graceDays       逾期宽限天数（超过则 overdue）
     * @param now             当前时间
     * @return 下一次到期派生；链已完成或起点缺失时返回 null
     */
    public static Due nextDue(
            int completedCount,
            LocalDateTime lastCompletedAt,
            int[] intervalsDays,
            int graceDays,
            LocalDateTime now) {
        if (lastCompletedAt == null) return null;
        if (completedCount >= intervalsDays.length) return null;

        LocalDateTime dueDate = lastCompletedAt.plusDays(intervalsDays[completedCount]);
        long overdueDays = Math.max(0, ChronoUnit.DAYS.between(dueDate, now));
        String status;
        if (now.isBefore(dueDate)) {
            status = "pending";
        } else {
            status = overdueDays > graceDays ? "overdue" : "due";
        }
        return new Due(completedCount + 1, dueDate, status, (int) overdueDays);
    }
}
