package com.deepread.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.deepread.common.ApiException;
import com.deepread.common.IdGen;
import com.deepread.entity.Goal;
import com.deepread.entity.GoalReview;
import com.deepread.entity.GoalStep;
import com.deepread.mapper.GoalMapper;
import com.deepread.mapper.GoalReviewMapper;
import com.deepread.mapper.GoalStepMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.List;

/**
 * 目标业务：行动引擎（≤3 活跃；三问回顾；三连卡点醒；done 奖励卡；放弃仪式）。
 * 回顾到期推导复用 ScheduleEngine（间隔固定，轮次无限）。
 */
@Service
@RequiredArgsConstructor
public class GoalService {

    public static final int MAX_ACTIVE_GOALS = 3;
    public static final int MIN_STEPS = 3;
    public static final int MAX_STEPS = 5;
    public static final int TRIPLE_BLOCK_MIN_REVIEWS = 3;
    public static final long TRIPLE_BLOCK_MIN_DAYS = 21;
    /** 卡点醒话术：连续 3 次卡住 + 跨度 ≥21 天（Z19：归因外移 + 先救后放） */
    public static final String TRIPLE_BLOCK_HINT =
            "这个目标，你连续 3 次在回顾时卡住了。也许不是你的问题，是下一步定得太大了——"
                    + "要不要把最小动作再拆小一半？或者调整目标本身，甚至放下它？";

    private final GoalMapper goalMapper;
    private final GoalStepMapper goalStepMapper;
    private final GoalReviewMapper goalReviewMapper;
    private final NoteService noteService;
    private final IdGen idGen;

    /** 创建目标（≤3 上限；3-5 步骤事务；奖励卡字段选填） */
    @Transactional
    public Goal createGoal(String title, String category, List<String> steps,
            String rewardKind, java.math.BigDecimal rewardAmount, Integer reviewIntervalDays,
            String reason) {
        title = title == null ? "" : title.trim();
        if (title.isEmpty()) throw ApiException.titleRequired();
        if (title.length() > 100) throw ApiException.titleRequired();

        reason = reason == null ? "" : reason.trim();
        if (reason.length() > 255) reason = reason.substring(0, 255);

        if (goalMapper.countActive() >= MAX_ACTIVE_GOALS) throw ApiException.goalLimitReached();

        if (!List.of("growth", "health", "career", "finance", "relationship", "other")
                .contains(category)) {
            throw ApiException.invalidKind("目标分类");
        }

        if (steps == null || steps.size() < MIN_STEPS || steps.size() > MAX_STEPS) {
            throw new ApiException("STEP_COUNT", 400, "目标需要拆成 " + MIN_STEPS + "~" + MAX_STEPS + " 个步骤");
        }
        List<String> cleaned = steps.stream()
                .map(s -> s == null ? "" : s.trim())
                .filter(s -> !s.isEmpty())
                .toList();
        if (cleaned.size() < MIN_STEPS || cleaned.size() > MAX_STEPS) {
            throw new ApiException("STEP_COUNT", 400, "目标需要拆成 " + MIN_STEPS + "~" + MAX_STEPS + " 个非空步骤");
        }

        if (rewardKind != null && !rewardKind.isBlank()
                && !"spend".equals(rewardKind) && !"rest".equals(rewardKind)) {
            throw ApiException.invalidKind("奖励卡");
        }
        if (rewardAmount != null && rewardAmount.signum() < 0) {
            throw new ApiException("INVALID_REWARD", 400, "奖励额度不能为负");
        }
        if (reviewIntervalDays == null || !List.of(7, 14, 30).contains(reviewIntervalDays)) {
            reviewIntervalDays = 7;
        }

        LocalDateTime now = LocalDateTime.now();
        Goal goal = new Goal();
        goal.setId(idGen.uuid());
        goal.setTitle(title);
        goal.setCategory(category);
        goal.setReason(reason);
        goal.setStatus("active");
        goal.setRewardKind(rewardKind == null || rewardKind.isBlank() ? null : rewardKind);
        goal.setRewardAmount(rewardAmount);
        goal.setReviewIntervalDays(reviewIntervalDays);
        goal.setAbandonedReason("");
        goal.setCreatedAt(now);
        goal.setUpdatedAt(now);
        goalMapper.insert(goal);

        for (int i = 0; i < cleaned.size(); i++) {
            GoalStep step = new GoalStep();
            step.setId(idGen.uuid());
            step.setGoalId(goal.getId());
            step.setSeq(i + 1);
            step.setContent(cleaned.get(i));
            step.setStatus("todo");
            step.setUpdatedAt(now);
            goalStepMapper.insert(step);
        }
        return goal;
    }

    /** 全部目标（按更新时间倒序），派生步骤进度与回顾到期 */
    public List<Goal> listGoals(LocalDateTime now) {
        LambdaQueryWrapper<Goal> qw = new LambdaQueryWrapper<>();
        qw.orderByDesc(Goal::getUpdatedAt);
        List<Goal> goals = goalMapper.selectList(qw);
        for (Goal g : goals) {
            fillDerived(g, now);
        }
        return goals;
    }

    /** 活跃目标（active/paused），派生同上 */
    public List<Goal> listActiveGoals(LocalDateTime now) {
        List<Goal> goals = goalMapper.listActive();
        for (Goal g : goals) {
            fillDerived(g, now);
        }
        return goals;
    }

    /** 目标详情（含步骤与回顾历史） */
    public Goal getGoal(String id) {
        Goal goal = goalMapper.selectById(id);
        if (goal == null) throw ApiException.notFound("目标");
        return goal;
    }

    /** 目标详情 + 派生（目标页聚合） */
    public Goal getGoalDetail(String id, LocalDateTime now) {
        Goal goal = getGoal(id);
        fillDerived(goal, now);
        return goal;
    }

    /** 步骤列表（seq 升序） */
    public List<GoalStep> listSteps(String goalId) {
        return goalStepMapper.listByGoal(goalId);
    }

    /** 回顾历史（倒序） */
    public List<GoalReview> listReviews(String goalId) {
        return goalReviewMapper.listByGoal(goalId);
    }

    /** 更新步骤状态（todo/doing/done，允许回退） */
    public GoalStep updateStepStatus(String goalId, int seq, String status) {
        getGoal(goalId);
        GoalStep step = goalStepMapper.findByGoalAndSeq(goalId, seq);
        if (step == null) throw ApiException.notFound("步骤");
        if (!List.of("todo", "doing", "done").contains(status)) {
            throw ApiException.invalidStatus("步骤");
        }
        step.setStatus(status);
        step.setUpdatedAt(LocalDateTime.now());
        goalStepMapper.updateById(step);

        // 步骤有变动即刷新目标 updatedAt（列表排序依据）
        Goal goal = getGoal(goalId);
        goal.setUpdatedAt(LocalDateTime.now());
        goalMapper.updateById(goal);
        return step;
    }

    /**
     * 三问回顾：进展 / 卡住 / 下一步最小动作。
     * 不强制到期（不强制只引导）；提交后更新 lastReviewedAt（惰性派生基准）。
     * 三连卡点醒：最近 3 次 blocked 非空 且 首次卡住至今 ≥21 天 → 响应带 hint。
     */
    @Transactional
    public SubmitResult submitReview(String goalId, String progress, String blocked,
            String nextAction, LocalDateTime now) {
        Goal goal = getGoal(goalId);
        if ("done".equals(goal.getStatus()) || "abandoned".equals(goal.getStatus())) {
            throw ApiException.notActive();
        }
        progress = progress == null ? "" : progress.trim();
        blocked = blocked == null ? "" : blocked.trim();
        nextAction = nextAction == null ? "" : nextAction.trim();

        GoalReview review = new GoalReview();
        review.setId(idGen.uuid());
        review.setGoalId(goalId);
        review.setProgress(progress);
        review.setBlocked(blocked);
        review.setNextAction(nextAction);
        review.setCreatedAt(now);
        goalReviewMapper.insert(review);

        goal.setLastReviewedAt(now);
        goal.setUpdatedAt(now);
        goalMapper.updateById(goal);

        String hint = null;
        if (!blocked.isEmpty()
                && goalMapper.countRecentBlocked(goalId) >= TRIPLE_BLOCK_MIN_REVIEWS) {
            LocalDateTime first = goalMapper.firstReviewAt(goalId);
            if (first != null
                    && java.time.Duration.between(first, now).toDays() >= TRIPLE_BLOCK_MIN_DAYS) {
                hint = TRIPLE_BLOCK_HINT;
            }
        }
        return new SubmitResult(review, hint);
    }

    /** 提交结果：review + 可选点醒话术 */
    public record SubmitResult(GoalReview review, String hint) {}

    /**
     * 完成仪式：active/paused → done。
     * 奖励卡：创建时选填，未选时可在仪式上补选（spend 额度自定不拦 / rest 休息日）。
     */
    public Goal markDone(String goalId, String rewardKind, java.math.BigDecimal rewardAmount) {
        Goal goal = getGoal(goalId);
        if ("done".equals(goal.getStatus()) || "abandoned".equals(goal.getStatus())) {
            throw ApiException.notActive();
        }
        if (rewardKind != null && !rewardKind.isBlank()) {
            if (!"spend".equals(rewardKind) && !"rest".equals(rewardKind)) {
                throw ApiException.invalidKind("奖励卡");
            }
            goal.setRewardKind(rewardKind);
            if ("spend".equals(rewardKind)) {
                goal.setRewardAmount(rewardAmount); // 额度自定，系统不拦
            }
        }
        goal.setStatus("done");
        goal.setUpdatedAt(LocalDateTime.now());
        goalMapper.updateById(goal);
        return goal;
    }

    /** 放弃仪式：告别语 + 自动生成闪念笔记（带走收获） */
    @Transactional
    public Goal abandonGoal(String goalId, String farewell) {
        Goal goal = getGoal(goalId);
        if ("done".equals(goal.getStatus()) || "abandoned".equals(goal.getStatus())) {
            throw ApiException.notActive();
        }
        farewell = farewell == null ? "" : farewell.trim();
        goal.setStatus("abandoned");
        goal.setAbandonedReason(farewell);
        goal.setUpdatedAt(LocalDateTime.now());
        goalMapper.updateById(goal);

        if (!farewell.isEmpty()) {
            noteService.create("告别目标《" + goal.getTitle() + "》：" + farewell,
                    "capture", null, goalId);
        }
        return goal;
    }

    /** 暂停（active → paused；暂停不参与回顾提醒） */
    public Goal pauseGoal(String goalId) {
        Goal goal = getGoal(goalId);
        if (!"active".equals(goal.getStatus())) throw ApiException.notActive();
        goal.setStatus("paused");
        goal.setUpdatedAt(LocalDateTime.now());
        goalMapper.updateById(goal);
        return goal;
    }

    /** 恢复（paused → active） */
    public Goal resumeGoal(String goalId) {
        Goal goal = getGoal(goalId);
        if (!"paused".equals(goal.getStatus())) throw ApiException.notActive();
        goal.setStatus("active");
        goal.setUpdatedAt(LocalDateTime.now());
        goalMapper.updateById(goal);
        return goal;
    }

    /** 惰性派生：步骤进度 + 回顾到期（ScheduleEngine 复用，间隔固定无限轮次） */
    private void fillDerived(Goal goal, LocalDateTime now) {
        goal.setDoneSteps((int) goalStepMapper.countDone(goal.getId()));
        goal.setTotalSteps((int) goalStepMapper.countByGoal(goal.getId()));
        deriveReviewDue(goal, now);
    }

    /** 回顾到期派生：基准 = 上次回顾 or 创建时间；间隔 = reviewIntervalDays（固定） */
    private void deriveReviewDue(Goal goal, LocalDateTime now) {
        int interval = goal.getReviewIntervalDays() == null ? 7 : goal.getReviewIntervalDays();
        LocalDateTime base = goal.getLastReviewedAt() != null
                ? goal.getLastReviewedAt() : goal.getCreatedAt();
        int completed = (int) goalReviewMapper.countByGoal(goal.getId());
        int[] intervals = new int[Math.max(1, completed + 1)];
        Arrays.fill(intervals, interval);
        ScheduleEngine.Due due = ScheduleEngine.nextDue(completed, base, intervals,
                ScheduleEngine.OVERDUE_GRACE_DAYS, now);
        if (due == null) return;
        goal.setReviewDueDate(due.dueDate());
        goal.setReviewDueStatus(due.status());
    }
}
