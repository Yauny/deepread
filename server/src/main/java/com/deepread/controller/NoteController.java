package com.deepread.controller;

import com.deepread.entity.Note;
import com.deepread.service.NoteService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/**
 * 闪念笔记路由：捕捉 / 问题池（增量视角 + 毕业落库 + 沉睡派生）。
 */
@RestController
@RequestMapping("/api/notes")
@RequiredArgsConstructor
public class NoteController {

    private final NoteService noteService;

    /** POST /api/notes —— 创建（kind: capture=闪念 / question=问题） */
    @PostMapping
    public Note create(@RequestBody Map<String, Object> body) {
        return noteService.create(
                body.get("content") == null ? null : String.valueOf(body.get("content")),
                body.get("kind") == null ? "capture" : String.valueOf(body.get("kind")),
                body.get("linkedBookId") == null ? null : String.valueOf(body.get("linkedBookId")),
                body.get("linkedGoalId") == null ? null : String.valueOf(body.get("linkedGoalId")));
    }

    /** PATCH /api/notes/:id —— 编辑内容（updatedAt 刷新，"未沉睡"判据） */
    @PatchMapping("/{id}")
    public Note update(@PathVariable String id, @RequestBody Map<String, Object> body) {
        return noteService.updateContent(id,
                body.get("content") == null ? null : String.valueOf(body.get("content")));
    }

    /** POST /api/notes/:id/graduate —— 问题毕业（figured=想通了 / let_go=不重要了） */
    @PostMapping("/{id}/graduate")
    public Note graduate(@PathVariable String id, @RequestBody Map<String, Object> body) {
        String kind = body.get("kind") == null ? "figured" : String.valueOf(body.get("kind"));
        return noteService.graduate(id, kind);
    }

    /**
     * GET /api/notes?kind=&status=&q=&limit= —— 管理台检索（全部笔记，倒序）。
     * 注意：/questions 与 /questions/week 路径更具体，优先于本通配列表。
     */
    @GetMapping
    public Map<String, Object> search(@RequestParam(required = false) String kind,
                                      @RequestParam(required = false) String status,
                                      @RequestParam(required = false) String q,
                                      @RequestParam(required = false) Integer limit) {
        LocalDateTime now = LocalDateTime.now();
        List<Note> items = noteService.search(kind, status, q, limit == null ? 200 : limit, now);
        return Map.of(
                "items", items,
                "counts", noteService.countByStatus(now));
    }

    /** DELETE /api/notes/:id —— 删除笔记（管理台清理入口） */
    @DeleteMapping("/{id}")
    public void remove(@PathVariable String id) {
        noteService.delete(id);
    }

    /** GET /api/notes/questions/week —— 本周问题增量（"这周，你在想 N 件事"） */
    @GetMapping("/questions/week")
    public Map<String, Object> weekQuestions() {
        LocalDateTime now = LocalDateTime.now();
        return Map.of(
                "count", noteService.countWeekQuestions(now),
                "items", noteService.listWeekQuestions(now));
    }

    /** GET /api/notes/questions —— 全部未毕业问题（问题池回看，含沉睡标记） */
    @GetMapping("/questions")
    public Map<String, Object> openQuestions() {
        return Map.of("items", noteService.listOpenQuestions(LocalDateTime.now()));
    }
}
