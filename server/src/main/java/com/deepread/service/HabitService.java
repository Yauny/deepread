package com.deepread.service;

import com.deepread.common.ApiException;
import com.deepread.common.IdGen;
import com.deepread.entity.Habit;
import com.deepread.entity.HabitLog;
import com.deepread.mapper.HabitLogMapper;
import com.deepread.mapper.HabitMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/**
 * 习惯业务：≤3 个；一天一行静默统计（无连胜）；分级温柔暂停（paused_count 落库，
 * ≥3 次触发点醒话术——暂停次数是历史事实，无法惰性派生）。
 */
@Service
@RequiredArgsConstructor
public class HabitService {

    public static final int MAX_ACTIVE_HABITS = 3;
    /** 点醒阈值：第 3 次暂停起附带点醒话术 */
    public static final int PAUSE_HINT_THRESHOLD = 3;
    public static final String PAUSE_HINT =
            "这个习惯已经暂停 " + PAUSE_HINT_THRESHOLD + " 次了。"
                    + "也许它不太适合现在的你——要不要把它改小一点，或者换成真正想做的事？";

    private final HabitMapper habitMapper;
    private final HabitLogMapper habitLogMapper;
    private final IdGen idGen;

    /** 创建习惯（≤3 上限；daily 每天 / weekly 每周 N 次） */
    public Habit create(String name, String frequency, Integer weeklyTarget) {
        name = name == null ? "" : name.trim();
        if (name.isEmpty()) throw ApiException.titleRequired();
        if (name.length() > 50) name = name.substring(0, 50);

        if (habitMapper.countActive() >= MAX_ACTIVE_HABITS) throw ApiException.habitLimitReached();

        if (!"daily".equals(frequency) && !"weekly".equals(frequency)) {
            throw ApiException.invalidKind("习惯频率");
        }
        if ("daily".equals(frequency)) {
            weeklyTarget = 7;
        } else if (weeklyTarget == null || weeklyTarget < 1 || weeklyTarget > 7) {
            throw new ApiException("INVALID_TARGET", 400, "每周目标请选择 1-7 次");
        }

        LocalDateTime now = LocalDateTime.now();
        Habit habit = new Habit();
        habit.setId(idGen.uuid());
        habit.setName(name);
        habit.setFrequency(frequency);
        habit.setWeeklyTarget(weeklyTarget);
        habit.setStatus("active");
        habit.setPausedCount(0);
        habit.setLastPauseReason("");
        habit.setCreatedAt(now);
        habit.setUpdatedAt(now);
        habitMapper.insert(habit);
        return habit;
    }

    /** 全部习惯（active 优先），派生本周完成次数 */
    public List<Habit> listAll(LocalDateTime now) {
        LocalDate monday = NoteService.startOfWeek(now).toLocalDate();
        List<Habit> habits = habitMapper.listAll();
        for (Habit h : habits) {
            h.setWeekDone((int) habitLogMapper.countWeek(h.getId(), monday));
        }
        return habits;
    }

    /** 今日待办习惯（active 且今天未记录；今日页打卡卡） */
    public List<Habit> listActiveToday(LocalDateTime now) {
        return habitMapper.listActiveToday(now.toLocalDate());
    }

    /** 管理台：最近 N 天全部打卡记录（days 越界收敛到 1-365，默认 30） */
    public List<HabitLog> listLogs(Integer days, LocalDateTime now) {
        int span = days == null ? 30 : Math.min(Math.max(days, 1), 365);
        return habitLogMapper.listSince(now.toLocalDate().minusDays(span - 1L));
    }

    /** 打卡（一天一行；重复 → ALREADY_LOGGED） */
    public HabitLog log(String habitId, LocalDate date) {
        Habit habit = getHabit(habitId);
        if (!"active".equals(habit.getStatus())) throw ApiException.notActive();
        LocalDate logDate = date == null ? LocalDate.now() : date;
        if (logDate.isAfter(LocalDate.now())) {
            throw new ApiException("FUTURE_DATE", 400, "不能给未来打卡");
        }
        if (habitLogMapper.countOn(habitId, logDate) > 0) {
            throw ApiException.alreadyLogged();
        }
        HabitLog log = new HabitLog();
        log.setId(idGen.uuid());
        log.setHabitId(habitId);
        log.setLogDate(logDate);
        log.setCreatedAt(LocalDateTime.now());
        habitLogMapper.insert(log);
        return log;
    }

    /** 撤销打卡（同一天可反悔） */
    public void undo(String habitId, LocalDate date) {
        getHabit(habitId);
        LocalDate logDate = date == null ? LocalDate.now() : date;
        habitLogMapper.delete(new com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper<HabitLog>()
                .eq(HabitLog::getHabitId, habitId)
                .eq(HabitLog::getLogDate, logDate));
    }

    /**
     * 分级温柔暂停：paused_count +1 落库；≥3 次响应带点醒话术。
     * 返回 pause 结果（habit + 可选 hint）。
     */
    public PauseResult pause(String habitId, String reason) {
        Habit habit = getHabit(habitId);
        if (!"active".equals(habit.getStatus())) throw ApiException.alreadyPaused();
        int count = (habit.getPausedCount() == null ? 0 : habit.getPausedCount()) + 1;
        habit.setStatus("paused");
        habit.setPausedCount(count);
        habit.setLastPauseReason(reason == null ? "" : reason.trim());
        habit.setUpdatedAt(LocalDateTime.now());
        habitMapper.updateById(habit);
        String hint = count >= PAUSE_HINT_THRESHOLD ? PAUSE_HINT : null;
        return new PauseResult(habit, hint);
    }

    /** 恢复：paused → active（暂停原因保留，作为历史） */
    public Habit resume(String habitId) {
        Habit habit = getHabit(habitId);
        if (!"paused".equals(habit.getStatus())) throw ApiException.notActive();
        habit.setStatus("active");
        habit.setUpdatedAt(LocalDateTime.now());
        habitMapper.updateById(habit);
        return habit;
    }

    /** 归档（释放活跃名额） */
    public Habit archive(String habitId) {
        Habit habit = getHabit(habitId);
        if ("archived".equals(habit.getStatus())) throw ApiException.notActive();
        habit.setStatus("archived");
        habit.setUpdatedAt(LocalDateTime.now());
        habitMapper.updateById(habit);
        return habit;
    }

    public Habit getHabit(String id) {
        Habit habit = habitMapper.selectById(id);
        if (habit == null) throw ApiException.notFound("习惯");
        return habit;
    }

    /** 暂停结果：habit + 可选点醒话术 */
    public record PauseResult(Habit habit, String hint) {}
}
