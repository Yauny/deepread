package com.deepread.controller;

import com.deepread.entity.Habit;
import com.deepread.entity.HabitLog;
import com.deepread.service.HabitService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Map;

/**
 * 习惯路由：≤3 个；一天一行；分级温柔暂停（≥3 次点醒话术）。
 */
@RestController
@RequestMapping("/api/habits")
@RequiredArgsConstructor
public class HabitController {

    private final HabitService habitService;

    /** GET /api/habits —— 全部习惯（派生本周完成数） */
    @GetMapping
    public Map<String, Object> list() {
        return Map.of("items", habitService.listAll(LocalDateTime.now()));
    }

    /**
     * GET /api/habits/logs?days=30 —— 管理台：最近 N 天全部打卡记录。
     * 路径固定为 logs，不与 /{id}/log 冲突（无单段 /{id} 路由）。
     */
    @GetMapping("/logs")
    public Map<String, Object> logs(@RequestParam(required = false) Integer days) {
        return Map.of("items", habitService.listLogs(days, LocalDateTime.now()));
    }

    /** POST /api/habits —— 创建（daily / weekly + 周目标 1-7） */
    @PostMapping
    public Habit create(@RequestBody Map<String, Object> body) {
        return habitService.create(
                body.get("name") == null ? null : String.valueOf(body.get("name")),
                body.get("frequency") == null ? "daily" : String.valueOf(body.get("frequency")),
                body.get("weeklyTarget") instanceof Number n ? n.intValue() : null);
    }

    /** POST /api/habits/:id/log —— 打卡（一天一行；重复 409） */
    @PostMapping("/{id}/log")
    public HabitLog log(@PathVariable String id,
            @RequestBody(required = false) Map<String, Object> body) {
        LocalDate date = null;
        if (body != null && body.get("date") != null) {
            date = LocalDate.parse(String.valueOf(body.get("date")));
        }
        return habitService.log(id, date);
    }

    /** DELETE /api/habits/:id/log?date=yyyy-MM-dd —— 撤销打卡 */
    @DeleteMapping("/{id}/log")
    public void undo(@PathVariable String id,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        habitService.undo(id, date);
    }

    /** POST /api/habits/:id/pause —— 分级温柔暂停（≥3 次带点醒话术） */
    @PostMapping("/{id}/pause")
    public Map<String, Object> pause(@PathVariable String id,
            @RequestBody(required = false) Map<String, Object> body) {
        String reason = body != null && body.get("reason") != null
                ? String.valueOf(body.get("reason")) : null;
        HabitService.PauseResult result = habitService.pause(id, reason);
        Map<String, Object> out = new java.util.HashMap<>();
        out.put("habit", result.habit());
        out.put("hint", result.hint()); // ≥3 次暂停的点醒话术，可能为 null
        return out;
    }

    /** POST /api/habits/:id/resume —— 恢复 */
    @PostMapping("/{id}/resume")
    public Habit resume(@PathVariable String id) {
        return habitService.resume(id);
    }

    /** POST /api/habits/:id/archive —— 归档（释放名额） */
    @PostMapping("/{id}/archive")
    public Habit archive(@PathVariable String id) {
        return habitService.archive(id);
    }
}
