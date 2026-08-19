package com.deepread.controller;

import com.deepread.entity.Goal;
import com.deepread.entity.GoalReview;
import com.deepread.entity.GoalStep;
import com.deepread.service.GoalService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/**
 * 目标路由：行动引擎（≤3 活跃；三问回顾；done 奖励卡；放弃仪式）。
 */
@RestController
@RequestMapping("/api/goals")
@RequiredArgsConstructor
public class GoalController {

    private final GoalService goalService;

    /** GET /api/goals —— 全部目标（派生步骤进度与回顾到期） */
    @GetMapping
    public Map<String, Object> list() {
        LocalDateTime now = LocalDateTime.now();
        return Map.of(
                "items", goalService.listGoals(now),
                "activeCount", goalService.listActiveGoals(now).size());
    }

    /** POST /api/goals —— 创建（3-5 步骤 + 奖励卡选填） */
    @PostMapping
    public Goal create(@RequestBody Map<String, Object> body) {
        return goalService.createGoal(
                str(body.get("title")),
                str(body.get("category")),
                list(body.get("steps")),
                str(body.get("rewardKind")),
                body.get("rewardAmount") instanceof Number n
                        ? new java.math.BigDecimal(n.toString()) : null,
                body.get("reviewIntervalDays") instanceof Number n2 ? n2.intValue() : null,
                str(body.get("reason")));
    }

    /** GET /api/goals/:id —— 详情（步骤 + 回顾历史） */
    @GetMapping("/{id}")
    public Map<String, Object> detail(@PathVariable String id) {
        LocalDateTime now = LocalDateTime.now();
        return Map.of(
                "goal", goalService.getGoalDetail(id, now),
                "steps", goalService.listSteps(id),
                "reviews", goalService.listReviews(id));
    }

    /** PATCH /api/goals/:id/steps/:seq —— 步骤状态（todo/doing/done，允许回退） */
    @PatchMapping("/{id}/steps/{seq}")
    public GoalStep updateStep(@PathVariable String id, @PathVariable int seq,
            @RequestBody Map<String, Object> body) {
        return goalService.updateStepStatus(id, seq, str(body.get("status")));
    }

    /** POST /api/goals/:id/reviews —— 三问回顾（提交后只读） */
    @PostMapping("/{id}/reviews")
    public Map<String, Object> submitReview(@PathVariable String id,
            @RequestBody Map<String, Object> body) {
        GoalService.SubmitResult result = goalService.submitReview(id,
                str(body.get("progress")), str(body.get("blocked")), str(body.get("nextAction")),
                LocalDateTime.now());
        Map<String, Object> out = new java.util.HashMap<>();
        out.put("review", result.review());
        out.put("hint", result.hint()); // 三连卡点醒，可能为 null
        return out;
    }

    /** POST /api/goals/:id/done —— 完成仪式（奖励卡：spend 额度自定 / rest 休息日） */
    @PostMapping("/{id}/done")
    public Goal markDone(@PathVariable String id,
            @RequestBody(required = false) Map<String, Object> body) {
        Map<String, Object> b = body == null ? Map.of() : body;
        return goalService.markDone(id,
                str(b.get("rewardKind")),
                b.get("rewardAmount") instanceof Number n
                        ? new java.math.BigDecimal(n.toString()) : null);
    }

    /** POST /api/goals/:id/abandon —— 放弃仪式（告别语 + 自动闪念笔记） */
    @PostMapping("/{id}/abandon")
    public Goal abandon(@PathVariable String id,
            @RequestBody(required = false) Map<String, Object> body) {
        Map<String, Object> b = body == null ? Map.of() : body;
        return goalService.abandonGoal(id, str(b.get("farewell")));
    }

    /** POST /api/goals/:id/pause —— 暂停（不参与回顾提醒） */
    @PostMapping("/{id}/pause")
    public Goal pause(@PathVariable String id) {
        return goalService.pauseGoal(id);
    }

    /** POST /api/goals/:id/resume —— 恢复 */
    @PostMapping("/{id}/resume")
    public Goal resume(@PathVariable String id) {
        return goalService.resumeGoal(id);
    }

    private static String str(Object o) {
        return o == null ? null : String.valueOf(o);
    }

    @SuppressWarnings("unchecked")
    private static List<String> list(Object o) {
        if (!(o instanceof List<?> list)) return null;
        return (List<String>) (List<?>) list;
    }
}
