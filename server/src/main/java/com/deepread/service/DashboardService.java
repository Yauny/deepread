package com.deepread.service;

import com.deepread.dto.Dashboard;
import com.deepread.entity.Book;
import com.deepread.entity.Recall;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 首页看板聚合（docs/state-machine.md §3.2）。
 * 主卡优先级：recall_due > 深读中第一本 > 待开始第一本 > empty。
 */
@Service
@RequiredArgsConstructor
public class DashboardService {

    private final RecallService recallService;
    private final StuckPointService stuckPointService;
    private final BookService bookService;

    public Dashboard getDashboard(LocalDateTime now) {
        List<RecallService.DueRecall> dueRecalls = recallService.listDueRecalls(now);

        Dashboard d = new Dashboard();
        d.setDueRecalls(dueRecalls.stream()
                .map(r -> {
                    Dashboard.DueRecallItem item = new Dashboard.DueRecallItem();
                    item.setBookId(r.bookId());
                    item.setBookTitle(r.bookTitle());
                    item.setRound(r.round());
                    item.setDueDate(com.deepread.common.IdGen.toIso(r.dueDate()));
                    item.setOverdueDays(r.overdueDays());
                    return item;
                })
                .toList());
        d.setOpenStuckCount((int) stuckPointService.countOpen(null));

        Dashboard.Focus focus = new Dashboard.Focus();
        if (!dueRecalls.isEmpty()) {
            RecallService.DueRecall first = dueRecalls.get(0);
            focus.setType("recall_due");
            focus.setAction("review");
            focus.setBook(bookService.getBook(first.bookId()));
            Dashboard.RecallRef ref = new Dashboard.RecallRef();
            ref.setRound(first.round());
            ref.setDueDate(com.deepread.common.IdGen.toIso(first.dueDate()));
            focus.setRecall(ref);
        } else {
            // 深读中第一本（updatedAt 倒序）
            List<Book> deepReading = bookService.listBooks("deep_reading");
            if (!deepReading.isEmpty()) {
                focus.setType("continue_reading");
                focus.setAction("continue");
                focus.setBook(deepReading.get(0));
            } else {
                // 待开始第一本
                List<Book> pending = bookService.listBooks("pending");
                if (!pending.isEmpty()) {
                    focus.setType("start_reading");
                    focus.setAction("start");
                    focus.setBook(pending.get(0));
                } else {
                    focus.setType("empty");
                }
            }
        }
        d.setFocus(focus);
        return d;
    }
}
