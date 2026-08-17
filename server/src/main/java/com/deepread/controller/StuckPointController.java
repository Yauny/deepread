package com.deepread.controller;

import com.deepread.entity.StuckPoint;
import com.deepread.service.StuckPointService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * 全局卡住点路由（契约见 docs/api-design.md §4.15）。
 */
@RestController
@RequestMapping("/api/stuck-points")
@RequiredArgsConstructor
public class StuckPointController {

    private final StuckPointService stuckPointService;

    /** PATCH /api/stuck-points/:id —— 解决 */
    @PatchMapping("/{id}")
    public StuckPoint resolve(@PathVariable String id,
            @RequestBody(required = false) Map<String, Object> body) {
        String answer = body == null ? null
                : body.get("answer") == null ? null : String.valueOf(body.get("answer"));
        return stuckPointService.resolveStuckPoint(id, answer);
    }
}
