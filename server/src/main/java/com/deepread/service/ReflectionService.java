package com.deepread.service;

import com.deepread.common.ApiException;
import com.deepread.common.IdGen;
import com.deepread.entity.Reflection;
import com.deepread.mapper.ReflectionMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/**
 * 每日反思业务：日期归档制（date 唯一）；提交后只读；无补记概念。
 * 明天小事：次日早晨回显仅一次，未完成不追问（零追讨）。
 */
@Service
@RequiredArgsConstructor
public class ReflectionService {

    private final ReflectionMapper reflectionMapper;
    private final IdGen idGen;

    /**
     * 提交反思（任意日期可写，默认今天）。
     * 已有记录 → REFLECTION_EXISTS（提交即定格，不再补记）。
     */
    public Reflection submit(LocalDate date, Integer mood, String highlight,
            String tomorrowSmall, String harvest, String stuck,
            String linkedBookId, String linkedGoalId) {
        LocalDate refDate = date == null ? LocalDate.now() : date;
        if (refDate.isAfter(LocalDate.now())) {
            throw new ApiException("FUTURE_DATE", 400, "不能给未来写反思");
        }
        if (reflectionMapper.findByDate(refDate) != null) {
            throw ApiException.reflectionExists();
        }
        if (mood == null || mood < 1 || mood > 5) {
            throw new ApiException("INVALID_MOOD", 400, "心情请选择 1-5 档");
        }

        Reflection r = new Reflection();
        r.setId(idGen.uuid());
        r.setRefDate(refDate);
        r.setMood(mood);
        r.setHighlight(trim(highlight));
        r.setTomorrowSmall(trim(tomorrowSmall));
        r.setHarvest(trim(harvest));
        r.setStuck(trim(stuck));
        r.setLinkedBookId(blankToNull(linkedBookId));
        r.setLinkedGoalId(blankToNull(linkedGoalId));
        r.setCreatedAt(LocalDateTime.now());
        reflectionMapper.insert(r);
        return r;
    }

    /** 某日期反思（无则 null） */
    public Reflection getByDate(LocalDate date) {
        return reflectionMapper.findByDate(date);
    }

    /** 最近一次反思（回归引导判定） */
    public Reflection findLatest() {
        return reflectionMapper.findLatest();
    }

    /** 管理台：最近 N 条反思（按日期倒序；limit 越界时收敛到 1-500） */
    public List<Reflection> listRecent(Integer limit) {
        int size = limit == null ? 60 : Math.min(Math.max(limit, 1), 500);
        return reflectionMapper.listRecent(size);
    }

    /**
     * 明天小事回显：昨日反思的 tomorrowSmall。
     * 仅当天早晨有效（今天查昨天），回显一次后不追讨。
     */
    public String tomorrowEcho(LocalDate today) {
        Reflection yesterday = reflectionMapper.findByDate(today.minusDays(1));
        if (yesterday == null) return null;
        String small = yesterday.getTomorrowSmall();
        return small == null || small.isBlank() ? null : small;
    }

    /** 距最近一次反思的缺席天数（无记录返回 9999，触发回归引导且不溢出 JSON/JS 精度） */
    public long absentDays(LocalDate today) {
        Reflection latest = reflectionMapper.findLatest();
        if (latest == null) return 9999L;
        return java.time.Duration.between(latest.getRefDate().atStartOfDay(),
                today.atStartOfDay()).toDays();
    }

    private static String trim(String s) {
        if (s == null) return "";
        String t = s.trim();
        return t.length() > 2000 ? t.substring(0, 2000) : t;
    }

    private static String blankToNull(String s) {
        if (s == null) return null;
        String t = s.trim();
        return t.isEmpty() ? null : t;
    }
}
