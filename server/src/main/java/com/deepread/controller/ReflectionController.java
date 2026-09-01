package com.deepread.controller;

import com.deepread.entity.Reflection;
import com.deepread.service.ReflectionService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.Map;

/**
 * 每日反思路由：日期归档制；提交后只读；无补记。
 */
@RestController
@RequestMapping("/api/reflections")
@RequiredArgsConstructor
public class ReflectionController {

    private final ReflectionService reflectionService;

    /** GET /api/reflections/:date —— 某日反思（无则 404 由前端处理空态） */
    @GetMapping("/{date}")
    public Reflection getByDate(@PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        Reflection r = reflectionService.getByDate(date);
        if (r == null) throw com.deepread.common.ApiException.notFound("该日反思");
        return r;
    }

    /** POST /api/reflections —— 提交反思（已有记录 409） */
    @PostMapping
    public Reflection submit(@RequestBody Map<String, Object> body) {
        return reflectionService.submit(
                body.get("date") == null ? null : LocalDate.parse(String.valueOf(body.get("date"))),
                body.get("mood") instanceof Number n ? n.intValue() : null,
                str(body.get("highlight")),
                str(body.get("tomorrowSmall")),
                str(body.get("harvest")),
                str(body.get("stuck")),
                str(body.get("linkedBookId")),
                str(body.get("linkedGoalId")));
    }

    /**
     * GET /api/reflections?limit=60 —— 管理台：最近 N 条反思（按日期倒序）。
     * 路径 /latest 更具体，优先于 /{date}，二者均不受本列表影响。
     */
    @GetMapping
    public Map<String, Object> list(@RequestParam(required = false) Integer limit) {
        return Map.of("items", reflectionService.listRecent(limit));
    }

    /** GET /api/reflections/latest —— 最近一次反思（回归引导判定） */
    @GetMapping("/latest")
    public Reflection latest() {
        Reflection r = reflectionService.findLatest();
        if (r == null) throw com.deepread.common.ApiException.notFound("反思记录");
        return r;
    }

    private static String str(Object o) {
        return o == null ? null : String.valueOf(o);
    }
}
