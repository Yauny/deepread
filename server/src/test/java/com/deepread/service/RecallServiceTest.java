package com.deepread.service;

import com.deepread.entity.Recall;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

/**
 * 闪回到期推导纯函数单测（无需数据库）。
 * 覆盖 PRD 4.3 / docs/test-plan.md R 系列。
 */
class RecallServiceTest {

    private static final LocalDateTime L1_DONE = LocalDateTime.parse("2026-08-16T00:00:00");

    private static LocalDateTime at(String s) {
        return LocalDateTime.parse(s);
    }

    @Test
    void l1完成3天内未到期() {
        Recall due = RecallService.nextDue(List.of(), L1_DONE, at("2026-08-18T00:00:00"));
        assertEquals(1, due.getRound());
        assertEquals("pending", due.getStatus());
        assertEquals(LocalDateTime.parse("2026-08-19T00:00:00"), due.getDueDate());
    }

    @Test
    void 恰好第3天到期() {
        Recall due = RecallService.nextDue(List.of(), L1_DONE, at("2026-08-19T00:00:00"));
        assertEquals("due", due.getStatus());
    }

    @Test
    void 第一次提交后第7天第二次到期() {
        Recall r1 = new Recall();
        r1.setRound(1);
        r1.setCreatedAt(at("2026-08-19T00:00:00"));

        Recall due = RecallService.nextDue(List.of(r1), L1_DONE, at("2026-08-25T00:00:00"));
        assertEquals(2, due.getRound());
        assertEquals("pending", due.getStatus());
        assertEquals(LocalDateTime.parse("2026-08-26T00:00:00"), due.getDueDate());

        due = RecallService.nextDue(List.of(r1), L1_DONE, at("2026-08-26T00:00:00"));
        assertEquals("due", due.getStatus());
    }

    @Test
    void 第二次提交后第15天第三次到期() {
        Recall r1 = new Recall();
        r1.setRound(1);
        r1.setCreatedAt(at("2026-08-19T00:00:00"));
        Recall r2 = new Recall();
        r2.setRound(2);
        r2.setCreatedAt(at("2026-08-26T00:00:00"));

        Recall due = RecallService.nextDue(List.of(r1, r2), L1_DONE, at("2026-09-10T00:00:00"));
        assertEquals(3, due.getRound());
        assertEquals("due", due.getStatus());
        assertEquals(LocalDateTime.parse("2026-09-10T00:00:00"), due.getDueDate());
    }

    @Test
    void 三次全完成后无下次() {
        Recall r1 = new Recall();
        r1.setRound(1);
        r1.setCreatedAt(at("2026-08-19T00:00:00"));
        Recall r2 = new Recall();
        r2.setRound(2);
        r2.setCreatedAt(at("2026-08-26T00:00:00"));
        Recall r3 = new Recall();
        r3.setRound(3);
        r3.setCreatedAt(at("2026-09-10T00:00:00"));

        assertNull(RecallService.nextDue(List.of(r1, r2, r3), L1_DONE, at("2026-09-20T00:00:00")));
    }

    @Test
    void 逾期判定宽限期7天() {
        // 到期后第 5 天：仍 due（提醒中）
        Recall due = RecallService.nextDue(List.of(), L1_DONE, at("2026-08-24T00:00:00"));
        assertEquals("due", due.getStatus());
        assertEquals(5, due.getOverdueDays());

        // 到期后第 8 天：overdue（不再催促）
        due = RecallService.nextDue(List.of(), L1_DONE, at("2026-08-27T00:00:00"));
        assertEquals("overdue", due.getStatus());
        assertEquals(8, due.getOverdueDays());
    }

    @Test
    void l1未完成则闪回链未启动() {
        assertNull(RecallService.nextDue(List.of(), null, at("2026-08-30T00:00:00")));
    }
}
