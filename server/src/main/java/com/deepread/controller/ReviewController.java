package com.deepread.controller;

import com.deepread.entity.Note;
import com.deepread.entity.Review;
import com.deepread.service.ReviewService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/**
 * 周/月回顾路由：六问模板；到期惰性派生；月回顾沉淀回望卡 + 候车室唤醒。
 */
@RestController
@RequestMapping("/api/reviews")
@RequiredArgsConstructor
public class ReviewController {

    private final ReviewService reviewService;

    /** GET /api/reviews/next?type=weekly|monthly —— 到期派生 */
    @GetMapping("/next")
    public Map<String, Object> next(@RequestParam String type) {
        ReviewService.NextDue due = reviewService.nextDue(type, LocalDateTime.now());
        Map<String, Object> out = new java.util.HashMap<>();
        out.put("type", type);
        out.put("questions", ReviewService.QUESTIONS);
        if (due != null) {
            out.put("round", due.round());
            out.put("dueDate", com.deepread.common.IdGen.toIso(due.dueDate()));
            out.put("status", due.status());
            out.put("overdueDays", due.overdueDays());
        }
        return out;
    }

    /** GET /api/reviews?type=weekly|monthly —— 历史（倒序） */
    @GetMapping
    public Map<String, List<Review>> list(@RequestParam String type) {
        return Map.of("items", reviewService.listByType(type));
    }

    /** POST /api/reviews —— 提交六问；月回顾附沉淀回望卡与唤醒问题 */
    @PostMapping
    public Map<String, Object> submit(@RequestBody Map<String, Object> body) {
        String type = body.get("type") == null ? "weekly" : String.valueOf(body.get("type"));
        @SuppressWarnings("unchecked")
        List<String> answers = body.get("answers") instanceof List<?> list
                ? (List<String>) (List<?>) list : null;
        ReviewService.ReviewSubmit result = reviewService.submit(type, answers, LocalDateTime.now());
        Map<String, Object> out = new java.util.HashMap<>();
        out.put("review", result.review());
        out.put("awakened", result.awakened()); // 月回顾唤醒的沉睡问题（可空）
        return out;
    }
}
