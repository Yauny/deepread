package com.deepread.service;

import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.Arrays;

import static org.junit.jupiter.api.Assertions.*;

/**
 * ScheduleEngine 惰性派生纯函数单测（无需数据库）。
 * 由 RecallServiceTest 迁移扩展：覆盖书闪回（3/7/15）、目标回顾（7/14/30 固定间隔无限轮次）、
 * 周/月回顾（7/30）、逾期宽限期（7 天）。
 */
class ScheduleEngineTest {

    private static final int GRACE = ScheduleEngine.OVERDUE_GRACE_DAYS;
    private static final LocalDateTime BASE = LocalDateTime.parse("2026-08-16T00:00:00");

    private static LocalDateTime at(String s) {
        return LocalDateTime.parse(s);
    }

    /** 书闪回间隔（与 RecallService 对齐） */
    private static final int[] RECALL_INTERVALS = {3, 7, 15};

    /** 固定间隔无限轮次（目标/周月回顾：completedCount + 1 个元素） */
    private static int[] fixedIntervals(int completed, int interval) {
        int[] intervals = new int[Math.max(1, completed + 1)];
        Arrays.fill(intervals, interval);
        return intervals;
    }

    // ---- 基础语义（源自 RecallServiceTest 迁移） ----

    @Test
    void 未到期返回pending() {
        ScheduleEngine.Due due = ScheduleEngine.nextDue(0, BASE, RECALL_INTERVALS, GRACE, at("2026-08-18T00:00:00"));
        assertEquals(1, due.round());
        assertEquals("pending", due.status());
        assertEquals(LocalDateTime.parse("2026-08-19T00:00:00"), due.dueDate());
    }

    @Test
    void 恰好到期返回due() {
        ScheduleEngine.Due due = ScheduleEngine.nextDue(0, BASE, RECALL_INTERVALS, GRACE, at("2026-08-19T00:00:00"));
        assertEquals("due", due.status());
    }

    @Test
    void 第2次闪回间隔7天() {
        ScheduleEngine.Due due = ScheduleEngine.nextDue(1, at("2026-08-19T00:00:00"), RECALL_INTERVALS, GRACE, at("2026-08-26T00:00:00"));
        assertEquals(2, due.round());
        assertEquals("due", due.status());
    }

    @Test
    void 第3次闪回间隔15天() {
        ScheduleEngine.Due due = ScheduleEngine.nextDue(2, at("2026-08-26T00:00:00"), RECALL_INTERVALS, GRACE, at("2026-09-10T00:00:00"));
        assertEquals(3, due.round());
        assertEquals("due", due.status());
        assertEquals(LocalDateTime.parse("2026-09-10T00:00:00"), due.dueDate());
    }

    @Test
    void 完成次数超出间隔表则无下次() {
        assertNull(ScheduleEngine.nextDue(3, at("2026-09-10T00:00:00"), RECALL_INTERVALS, GRACE, at("2026-09-20T00:00:00")));
    }

    @Test
    void 无基准时间则无下次() {
        assertNull(ScheduleEngine.nextDue(0, null, RECALL_INTERVALS, GRACE, at("2026-08-30T00:00:00")));
    }

    @Test
    void 逾期宽限期7天() {
        // 到期后第 5 天：仍 due（提醒中）
        ScheduleEngine.Due due = ScheduleEngine.nextDue(0, BASE, RECALL_INTERVALS, GRACE, at("2026-08-24T00:00:00"));
        assertEquals("due", due.status());
        assertEquals(5, due.overdueDays());

        // 到期后第 8 天：overdue（不再催促）
        due = ScheduleEngine.nextDue(0, BASE, RECALL_INTERVALS, GRACE, at("2026-08-27T00:00:00"));
        assertEquals("overdue", due.status());
        assertEquals(8, due.overdueDays());
    }

    // ---- 目标回顾：固定间隔（7/14/30）无限轮次 ----

    @Test
    void 目标回顾间隔7天() {
        ScheduleEngine.Due due = ScheduleEngine.nextDue(0, BASE, fixedIntervals(0, 7), GRACE, at("2026-08-22T00:00:00"));
        assertEquals(1, due.round());
        assertEquals("pending", due.status());

        due = ScheduleEngine.nextDue(0, BASE, fixedIntervals(0, 7), GRACE, at("2026-08-23T00:00:00"));
        assertEquals("due", due.status());
    }

    @Test
    void 目标回顾间隔14天() {
        ScheduleEngine.Due due = ScheduleEngine.nextDue(1, at("2026-08-23T00:00:00"), fixedIntervals(1, 14), GRACE, at("2026-09-06T00:00:00"));
        assertEquals(2, due.round());
        assertEquals("due", due.status());
    }

    @Test
    void 目标回顾间隔30天() {
        ScheduleEngine.Due due = ScheduleEngine.nextDue(0, BASE, fixedIntervals(0, 30), GRACE, at("2026-09-14T00:00:00"));
        assertEquals("pending", due.status());

        due = ScheduleEngine.nextDue(0, BASE, fixedIntervals(0, 30), GRACE, at("2026-09-15T00:00:00"));
        assertEquals("due", due.status());
    }

    @Test
    void 目标回顾轮次无限不截断() {
        // 已完成 5 次回顾后仍有下一次（固定间隔表按 completedCount+1 构造，永不耗尽）
        ScheduleEngine.Due due = ScheduleEngine.nextDue(5, at("2026-11-10T00:00:00"), fixedIntervals(5, 7), GRACE, at("2026-11-17T00:00:00"));
        assertNotNull(due);
        assertEquals(6, due.round());
        assertEquals("due", due.status());
    }

    // ---- 周/月回顾：间隔 7/30 ----

    @Test
    void 周回顾间隔7天() {
        ScheduleEngine.Due due = ScheduleEngine.nextDue(2, at("2026-08-30T00:00:00"), fixedIntervals(2, 7), GRACE, at("2026-09-06T00:00:00"));
        assertEquals(3, due.round());
        assertEquals("due", due.status());
    }

    @Test
    void 月回顾间隔30天() {
        ScheduleEngine.Due due = ScheduleEngine.nextDue(1, at("2026-07-20T00:00:00"), fixedIntervals(1, 30), GRACE, at("2026-08-18T00:00:00"));
        assertEquals(2, due.round());
        assertEquals("pending", due.status());

        due = ScheduleEngine.nextDue(1, at("2026-07-20T00:00:00"), fixedIntervals(1, 30), GRACE, at("2026-08-19T00:00:00"));
        assertEquals("due", due.status());
    }

    @Test
    void 逾期宽限期对周回顾同样生效() {
        // 到期日 08-08；08-14 逾期 6 天（≤7 宽限）：仍 due
        ScheduleEngine.Due due = ScheduleEngine.nextDue(0, at("2026-08-01T00:00:00"), fixedIntervals(0, 7), GRACE, at("2026-08-14T00:00:00"));
        assertEquals("due", due.status());
        assertEquals(6, due.overdueDays());

        // 08-16 逾期 8 天（>7 宽限）：overdue
        due = ScheduleEngine.nextDue(0, at("2026-08-01T00:00:00"), fixedIntervals(0, 7), GRACE, at("2026-08-16T00:00:00"));
        assertEquals("overdue", due.status());
        assertEquals(8, due.overdueDays());
    }
}
