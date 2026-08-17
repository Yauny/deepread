package com.deepread.service;

import com.deepread.common.ApiException;
import com.deepread.common.IdGen;
import com.deepread.entity.Book;
import com.deepread.entity.Recall;
import com.deepread.mapper.LayerMapper;
import com.deepread.mapper.RecallMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * 闪回业务：惰性派生（pending 不落库，docs/state-machine.md §3）。
 * 到期推导：第 N 次 dueDate = (L1 完成日 或 第 N-1 次提交日) + 间隔[3,7,15] 天。
 */
@Service
@RequiredArgsConstructor
public class RecallService {

    /** 闪回间隔（天）：第 1/2/3 次 */
    public static final int[] INTERVALS_DAYS = {3, 7, 15};
    /** 逾期宽限期（天）：超过则不再催促 */
    public static final int OVERDUE_GRACE_DAYS = 7;

    private final RecallMapper recallMapper;
    private final LayerMapper layerMapper;
    private final BookService bookService;
    private final IdGen idGen;

    /** 某本书已提交闪回（round 升序） */
    public List<Recall> listByBook(String bookId) {
        return recallMapper.listByBook(bookId);
    }

    /**
     * 纯函数：推导下一次闪回状态（可直接单测）。
     */
    public static Recall nextDue(
            List<Recall> completed, LocalDateTime l1CompletedAt, LocalDateTime now) {
        int n = completed.size();
        if (n >= 3) return null;
        if (l1CompletedAt == null) return null; // L1 未完成，闪回链未启动

        LocalDateTime base = n == 0 ? l1CompletedAt : completed.get(n - 1).getCreatedAt();
        LocalDateTime dueDate = base.plusDays(INTERVALS_DAYS[n]);
        long overdueDays = Math.max(0, ChronoUnit.DAYS.between(dueDate, now));

        Recall r = new Recall();
        r.setRound(n + 1);
        r.setDueDate(dueDate);
        r.setOverdueDays((int) overdueDays);
        if (now.isBefore(dueDate)) {
            r.setStatus("pending");
        } else {
            r.setStatus(overdueDays > OVERDUE_GRACE_DAYS ? "overdue" : "due");
        }
        return r;
    }

    /** DB 版推导 */
    public Recall nextDue(String bookId, LocalDateTime now) {
        List<Recall> completed = listByBook(bookId);
        LocalDateTime l1 = layerMapper.findL1CompletedAt(bookId);
        return nextDue(completed, l1, now);
    }

    /** 提交闪回：校验到期 + 写入 */
    public Recall submitRecall(String bookId, String example) {
        Book book = bookService.getBook(bookId);
        if ("mastered".equals(book.getStatus())) throw ApiException.alreadyMastered();

        example = example == null ? "" : example.trim();
        if (example.isEmpty()) throw ApiException.exampleRequired();

        LocalDateTime now = LocalDateTime.now();
        Recall due = nextDue(bookId, now);
        if (due == null) throw ApiException.allRecallsDone();
        if ("pending".equals(due.getStatus())) throw ApiException.notDue();

        Recall recall = new Recall();
        recall.setId(idGen.uuid());
        recall.setBookId(bookId);
        recall.setRound(due.getRound());
        recall.setExample(example);
        recall.setDueDate(due.getDueDate());
        recall.setCreatedAt(now);
        recallMapper.insert(recall);
        return recall;
    }

    /** 所有到期且未逾期 7 天的闪回（首页辅卡） */
    public List<DueRecall> listDueRecalls(LocalDateTime now) {
        List<DueRecall> out = new ArrayList<>();
        List<Book> books = bookService.listBooks(null);
        for (Book b : books) {
            if (!("deep_reading".equals(b.getStatus()) || "pending".equals(b.getStatus()))) continue;
            Recall due = nextDue(b.getId(), now);
            if (due != null && "due".equals(due.getStatus())) {
                out.add(new DueRecall(b.getId(), b.getTitle(), due.getRound(), due.getDueDate(), 0));
            }
        }
        out.sort(Comparator.comparing(DueRecall::dueDate));
        return out;
    }

    /** 有逾期闪回的书（橙色警告） */
    public List<DueRecall> listOverdueBooks(LocalDateTime now) {
        List<DueRecall> out = new ArrayList<>();
        List<Book> books = bookService.listBooks(null);
        for (Book b : books) {
            if (!("deep_reading".equals(b.getStatus()) || "pending".equals(b.getStatus()))) continue;
            Recall due = nextDue(b.getId(), now);
            if (due != null && "overdue".equals(due.getStatus())) {
                out.add(new DueRecall(b.getId(), b.getTitle(), due.getRound(), due.getDueDate(),
                        due.getOverdueDays()));
            }
        }
        out.sort(Comparator.comparing(DueRecall::overdueDays).reversed());
        return out;
    }

    /** 某书闪回逾期天数（列表徽标；无闪回链返回 0） */
    public int overdueDays(String bookId, LocalDateTime now) {
        Recall due = nextDue(bookId, now);
        return due == null ? 0 : due.getOverdueDays();
    }

    /** 到期闪回条目（bookId/bookTitle/round/dueDate/overdueDays） */
    public record DueRecall(
            String bookId, String bookTitle, Integer round, LocalDateTime dueDate,
            Integer overdueDays) {
    }
}
