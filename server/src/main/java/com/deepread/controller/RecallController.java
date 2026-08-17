package com.deepread.controller;

import com.deepread.service.RecallService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/**
 * 全局闪回路由（契约见 docs/api-design.md §4.11）。
 */
@RestController
@RequestMapping("/api/recalls")
@RequiredArgsConstructor
public class RecallController {

    private final RecallService recallService;

    /** GET /api/recalls/due —— 所有到期未逾期 7 天闪回（首页辅卡） */
    @GetMapping("/due")
    public Map<String, List<RecallService.DueRecall>> due() {
        return Map.of("items", recallService.listDueRecalls(LocalDateTime.now()));
    }
}
