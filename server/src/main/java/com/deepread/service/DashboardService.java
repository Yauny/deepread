package com.deepread.service;

import com.deepread.common.IdGen;
import com.deepread.dto.Dashboard;
import com.deepread.entity.Book;
import com.deepread.entity.Goal;
import com.deepread.entity.Habit;
import com.deepread.entity.Note;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/**
 * 首页看板聚合（docs/state-machine.md §3.2；扎根 v2.0）。
 * 主卡优先级：明天小事回显 > 书闪回到期 > 目标回顾到期 > 周/月回顾到期 >
 * 深读中第一本 > 待开始第一本 > 空态。
 * 附加卡：问题池增量（"这周，你在想 N 件事"）+ 今日待办习惯 + 缺席回归引导 + 周月回顾卡。
 */
@Service
@RequiredArgsConstructor
public class DashboardService {

    private final RecallService recallService;
    private final StuckPointService stuckPointService;
    private final BookService bookService;
    private final GoalService goalService;
    private final ReviewService reviewService;
    private final NoteService noteService;
    private final HabitService habitService;
    private final ReflectionService reflectionService;

    public Dashboard getDashboard(LocalDateTime now) {
        LocalDate today = now.toLocalDate();

        Dashboard d = new Dashboard();
        d.setDueRecalls(dueRecalls(now));
        d.setOpenStuckCount((int) stuckPointService.countOpen(null));
        d.setMorrowEcho(reflectionService.tomorrowEcho(today));
        d.setQuestionPool(questionPool(now));
        d.setTodoHabits(habitService.listActiveToday(now));
        d.setAbsentDays(reflectionService.absentDays(today));
        d.setReviews(reviewDues(now));
        d.setFocus(focus(now, today));
        return d;
    }

    /** 主卡：按优先级链取第一命中 */
    private Dashboard.Focus focus(LocalDateTime now, LocalDate today) {
        // 1) 昨晚"明天小事"回显（仅当天）
        String echo = reflectionService.tomorrowEcho(today);
        if (echo != null) {
            return focusOf("morrow_echo", "echo", null, null, null, null, echo);
        }

        // 2) 书闪回到期
        List<RecallService.DueRecall> dueRecalls = recallService.listDueRecalls(now);
        if (!dueRecalls.isEmpty()) {
            RecallService.DueRecall first = dueRecalls.get(0);
            Dashboard.Focus f = focusOf("recall_due", "review", bookService.getBook(first.bookId()),
                    null, null, null, null);
            Dashboard.RecallRef ref = new Dashboard.RecallRef();
            ref.setRound(first.round());
            ref.setDueDate(IdGen.toIso(first.dueDate()));
            f.setRecall(ref);
            return f;
        }

        // 3) 目标回顾到期（任一活跃目标 due/overdue）
        Goal dueGoal = firstGoalReviewDue(now);
        if (dueGoal != null) {
            return focusOf("goal_review_due", "review", null,
                    dueGoal.getId(), dueGoal.getTitle(), null, null);
        }

        // 4) 周/月回顾到期
        String reviewType = firstReviewDue(now);
        if (reviewType != null) {
            return focusOf("review_due", "review", null, null, null, reviewType, null);
        }

        // 5) 深读中第一本
        List<Book> deepReading = bookService.listBooks("deep_reading");
        if (!deepReading.isEmpty()) {
            return focusOf("continue_reading", "continue", deepReading.get(0),
                    null, null, null, null);
        }

        // 6) 待开始第一本
        List<Book> pending = bookService.listBooks("pending");
        if (!pending.isEmpty()) {
            return focusOf("start_reading", "start", pending.get(0), null, null, null, null);
        }

        // 7) 空态
        return focusOf("empty", null, null, null, null, null, null);
    }

    /** 到期目标回顾：取 reviewDueStatus 非 pending 的活跃目标（最新优先） */
    private Goal firstGoalReviewDue(LocalDateTime now) {
        for (Goal g : goalService.listActiveGoals(now)) {
            if ("due".equals(g.getReviewDueStatus()) || "overdue".equals(g.getReviewDueStatus())) {
                return g;
            }
        }
        return null;
    }

    /** 到期周/月回顾：weekly 优先 */
    private String firstReviewDue(LocalDateTime now) {
        if (isDue("weekly", now)) return "weekly";
        if (isDue("monthly", now)) return "monthly";
        return null;
    }

    private boolean isDue(String type, LocalDateTime now) {
        ReviewService.NextDue due = reviewService.nextDue(type, now);
        return due != null && !"pending".equals(due.status());
    }

    private Dashboard.Focus focusOf(String type, String action, Book book,
            String goalId, String goalTitle, String reviewType, String echoText) {
        Dashboard.Focus f = new Dashboard.Focus();
        f.setType(type);
        f.setAction(action);
        f.setBook(book);
        f.setGoalId(goalId);
        f.setGoalTitle(goalTitle);
        f.setReviewType(reviewType);
        f.setEchoText(echoText);
        return f;
    }

    /** 到期闪回辅卡（按到期日升序） */
    private List<Dashboard.DueRecallItem> dueRecalls(LocalDateTime now) {
        return recallService.listDueRecalls(now).stream()
                .map(r -> {
                    Dashboard.DueRecallItem item = new Dashboard.DueRecallItem();
                    item.setBookId(r.bookId());
                    item.setBookTitle(r.bookTitle());
                    item.setRound(r.round());
                    item.setDueDate(IdGen.toIso(r.dueDate()));
                    item.setOverdueDays(r.overdueDays());
                    return item;
                })
                .toList();
    }

    /** 问题池增量卡："这周，你在想 N 件事" + 本周问题时间线 */
    private Dashboard.QuestionPool questionPool(LocalDateTime now) {
        List<Note> items = noteService.listWeekQuestions(now);
        Dashboard.QuestionPool qp = new Dashboard.QuestionPool();
        qp.setWeekCount((long) items.size());
        qp.setItems(items);
        return qp;
    }

    /** 周/月回顾卡（各一条到期派生；无基准的首轮为 due） */
    private List<Dashboard.ReviewDue> reviewDues(LocalDateTime now) {
        List<Dashboard.ReviewDue> out = new ArrayList<>();
        for (String type : List.of("weekly", "monthly")) {
            ReviewService.NextDue due = reviewService.nextDue(type, now);
            if (due == null) continue;
            Dashboard.ReviewDue rd = new Dashboard.ReviewDue();
            rd.setType(type);
            rd.setRound(due.round());
            rd.setDueDate(IdGen.toIso(due.dueDate()));
            rd.setStatus(due.status());
            rd.setOverdueDays(due.overdueDays());
            out.add(rd);
        }
        return out;
    }
}
