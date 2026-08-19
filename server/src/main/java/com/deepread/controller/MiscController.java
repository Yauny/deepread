package com.deepread.controller;

import com.deepread.dto.Dashboard;
import com.deepread.service.DashboardService;
import com.deepread.service.ExportService;
import com.deepread.service.InsightService;
import com.deepread.service.SystemService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.Map;

/**
 * 看板 / 沉淀统计 / onboarding / 导入导出 / 重置（契约见 docs/api-design.md §4.13, §4.16-4.18）。
 */
@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class MiscController {

    private final DashboardService dashboardService;
    private final ExportService exportService;
    private final InsightService insightService;
    private final SystemService systemService;

    /** GET /api/health */
    @GetMapping("/health")
    public Map<String, Object> health() {
        return Map.of("ok", true, "ts", LocalDateTime.now().toString());
    }

    /** GET /api/dashboard */
    @GetMapping("/dashboard")
    public Dashboard dashboard() {
        return dashboardService.getDashboard(LocalDateTime.now());
    }

    /** GET /api/insights —— 沉淀统计（度量沉淀不度量完成，0 不显示） */
    @GetMapping("/insights")
    public Map<String, Object> insights() {
        return insightService.stats(LocalDateTime.now());
    }

    /** GET /api/onboarding —— 首日三步引导判定（空库 → true） */
    @GetMapping("/onboarding")
    public Map<String, Object> onboarding() {
        return Map.of("needed", systemService.onboardingNeeded());
    }

    /** GET /api/export */
    @GetMapping("/export")
    public Map<String, Object> export() {
        return exportService.exportAll();
    }

    /** POST /api/import */
    @PostMapping("/import")
    public Map<String, Object> importData(@RequestBody(required = false) Map<String, Object> body) {
        return exportService.importAll(body);
    }

    /** POST /api/reset */
    @PostMapping("/reset")
    public void reset() {
        exportService.resetAll();
    }
}
