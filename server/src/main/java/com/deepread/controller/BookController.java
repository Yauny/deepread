package com.deepread.controller;

import com.deepread.dto.BookDetail;
import com.deepread.entity.Book;
import com.deepread.entity.Layer;
import com.deepread.entity.Recall;
import com.deepread.entity.StuckPoint;
import com.deepread.service.BookService;
import com.deepread.service.LayerService;
import com.deepread.service.RecallService;
import com.deepread.service.StuckPointService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/**
 * 书籍路由（契约见 docs/api-design.md §4.1-4.7）。
 */
@RestController
@RequestMapping("/api/books")
@RequiredArgsConstructor
public class BookController {

    private final BookService bookService;
    private final LayerService layerService;
    private final RecallService recallService;
    private final StuckPointService stuckPointService;

    /** GET /api/books?status=xxx */
    @GetMapping
    public Map<String, List<Book>> list(@RequestParam(required = false) String status) {
        List<Book> books = bookService.listBooks(status);
        LocalDateTime now = LocalDateTime.now();
        for (Book b : books) {
            if ("deep_reading".equals(b.getStatus())) {
                b.setOverdueDays(recallService.overdueDays(b.getId(), now));
            }
        }
        return Map.of("items", books);
    }

    /** POST /api/books */
    @PostMapping
    public Book add(@RequestBody Map<String, Object> body) {
        return bookService.addBook(
                body.get("title") == null ? null : String.valueOf(body.get("title")),
                body.get("author") == null ? null : String.valueOf(body.get("author")));
    }

    /** GET /api/books/overdue */
    @GetMapping("/overdue")
    public Map<String, List<RecallService.DueRecall>> overdue() {
        return Map.of("items", recallService.listOverdueBooks(LocalDateTime.now()));
    }

    /** GET /api/books/:id —— 详情聚合 */
    @GetMapping("/{id}")
    public BookDetail detail(@PathVariable String id) {
        Book book = bookService.getBook(id);
        LocalDateTime now = LocalDateTime.now();

        BookDetail dto = new BookDetail();
        BookDetail.BookView view = new BookDetail.BookView();
        view.setId(book.getId());
        view.setTitle(book.getTitle());
        view.setAuthor(book.getAuthor());
        view.setStatus(book.getStatus());
        view.setCurrentLayer(book.getCurrentLayer());
        view.setCreatedAt(com.deepread.common.IdGen.toIso(book.getCreatedAt()));
        view.setUpdatedAt(com.deepread.common.IdGen.toIso(book.getUpdatedAt()));
        view.setAbandonedReason(book.getAbandonedReason());
        view.setOverdueDays("deep_reading".equals(book.getStatus())
                ? recallService.overdueDays(id, now) : 0);
        view.setIsMastered(bookService.isMastered(id));
        dto.setBook(view);

        dto.setLayers(layerService.layerViews(id));

        BookDetail.RecallsView recalls = new BookDetail.RecallsView();
        List<Recall> completed = recallService.listByBook(id);
        for (Recall r : completed) {
            r.setStatus("completed");
        }
        recalls.setCompleted(completed);
        Recall due = recallService.nextDue(id, now);
        if (due != null) {
            BookDetail.RecallsView.NextDue nd = new BookDetail.RecallsView.NextDue();
            nd.setRound(due.getRound());
            nd.setDueDate(com.deepread.common.IdGen.toIso(due.getDueDate()));
            nd.setStatus(due.getStatus());
            nd.setOverdueDays(due.getOverdueDays());
            recalls.setNextDue(nd);
        }
        dto.setRecalls(recalls);

        List<StuckPoint> stuck = stuckPointService.listByBook(id);
        dto.setStuckPoints(stuck);
        dto.setOpenStuckCount((int) stuckPointService.countOpen(id));
        return dto;
    }

    /** DELETE /api/books/:id */
    @DeleteMapping("/{id}")
    public void delete(@PathVariable String id) {
        bookService.hardDeleteBook(id);
    }

    /** POST /api/books/:id/enter */
    @PostMapping("/{id}/enter")
    public Map<String, Object> enter(@PathVariable String id) {
        BookService.EnterResult result = bookService.enterBookDetail(id);
        Map<String, Object> out = new java.util.HashMap<>();
        out.put("book", result.book());
        out.put("warning", result.warning()); // 可能为 null
        return out;
    }

    /** POST /api/books/:id/abandon */
    @PostMapping("/{id}/abandon")
    public Book abandon(@PathVariable String id, @RequestBody(required = false) Map<String, Object> body) {
        String reason = body == null ? null
                : body.get("reason") == null ? null : String.valueOf(body.get("reason"));
        return bookService.abandonBook(id, reason);
    }

    /** POST /api/books/:id/restore */
    @PostMapping("/{id}/restore")
    public Book restore(@PathVariable String id) {
        return bookService.restoreBook(id);
    }

    /** PUT /api/books/:bookId/layers/:layer（合并到本控制器以复用前缀） */
    @PutMapping("/{bookId}/layers/{layer}")
    public Map<String, Object> saveOrCompleteLayer(@PathVariable String bookId,
            @PathVariable int layer, @RequestBody Map<String, Object> body) {
        String action = body.get("action") == null ? "save" : String.valueOf(body.get("action"));
        String content = body.get("content") == null ? "" : String.valueOf(body.get("content"));

        Layer updated;
        if ("complete".equals(action)) {
            updated = layerService.completeLayer(bookId, layer);
            layerService.syncCurrentLayer(bookId);
            bookService.checkAndMarkMastered(bookId);
        } else {
            updated = layerService.saveLayerDraft(bookId, layer, content);
        }
        return Map.of("layer", updated, "book", bookService.getBook(bookId));
    }

    /** GET /api/books/:bookId/recalls */
    @GetMapping("/{bookId}/recalls")
    public Map<String, Object> recalls(@PathVariable String bookId) {
        LocalDateTime now = LocalDateTime.now();
        List<Recall> completed = recallService.listByBook(bookId);
        for (Recall r : completed) r.setStatus("completed");
        Recall due = recallService.nextDue(bookId, now);
        Map<String, Object> out = new java.util.HashMap<>();
        out.put("completed", completed);
        out.put("nextDue", due); // 可能为 null
        return out;
    }

    /** POST /api/books/:bookId/recalls */
    @PostMapping("/{bookId}/recalls")
    public Recall submitRecall(@PathVariable String bookId,
            @RequestBody Map<String, Object> body) {
        String example = body.get("example") == null ? "" : String.valueOf(body.get("example"));
        Recall recall = recallService.submitRecall(bookId, example);
        bookService.checkAndMarkMastered(bookId);
        recall.setStatus("completed");
        return recall;
    }

    /** POST /api/books/:bookId/stuck-points */
    @PostMapping("/{bookId}/stuck-points")
    public StuckPoint addStuckPoint(@PathVariable String bookId,
            @RequestBody Map<String, Object> body) {
        int layer = body.get("layer") instanceof Number n ? n.intValue() : 1;
        String location = body.get("location") == null ? null : String.valueOf(body.get("location"));
        String question = body.get("question") == null ? "" : String.valueOf(body.get("question"));
        return stuckPointService.addStuckPoint(bookId, layer, location, question);
    }
}
