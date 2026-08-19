package com.deepread.service;

import com.deepread.common.ApiException;
import com.deepread.entity.Book;
import com.deepread.entity.Goal;
import com.deepread.entity.GoalReview;
import com.deepread.entity.GoalStep;
import com.deepread.entity.Habit;
import com.deepread.entity.HabitLog;
import com.deepread.entity.Layer;
import com.deepread.entity.Note;
import com.deepread.entity.Recall;
import com.deepread.entity.Reflection;
import com.deepread.entity.Review;
import com.deepread.entity.StuckPoint;
import com.deepread.mapper.BookMapper;
import com.deepread.mapper.GoalMapper;
import com.deepread.mapper.GoalReviewMapper;
import com.deepread.mapper.GoalStepMapper;
import com.deepread.mapper.HabitLogMapper;
import com.deepread.mapper.HabitMapper;
import com.deepread.mapper.LayerMapper;
import com.deepread.mapper.NoteMapper;
import com.deepread.mapper.RecallMapper;
import com.deepread.mapper.ReflectionMapper;
import com.deepread.mapper.ReviewMapper;
import com.deepread.mapper.StuckPointMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * 导出 / 导入 / 重置（docs/api-design.md §4.16-4.18；扎根 12 表全覆盖）。
 */
@Service
@RequiredArgsConstructor
public class ExportService {

    private final BookMapper bookMapper;
    private final LayerMapper layerMapper;
    private final RecallMapper recallMapper;
    private final StuckPointMapper stuckPointMapper;
    private final GoalMapper goalMapper;
    private final GoalStepMapper goalStepMapper;
    private final GoalReviewMapper goalReviewMapper;
    private final ReflectionMapper reflectionMapper;
    private final NoteMapper noteMapper;
    private final ReviewMapper reviewMapper;
    private final HabitMapper habitMapper;
    private final HabitLogMapper habitLogMapper;

    /** 导出全部数据（12 表） */
    public Map<String, Object> exportAll() {
        Map<String, Object> out = new java.util.HashMap<>();
        out.put("schemaVersion", 2);
        out.put("exportedAt", LocalDateTime.now().toString());
        out.put("books", bookMapper.selectList(null));
        out.put("layers", layerMapper.selectList(null));
        out.put("recalls", recallMapper.selectList(null));
        out.put("stuckPoints", stuckPointMapper.selectList(null));
        out.put("goals", goalMapper.selectList(null));
        out.put("goalSteps", goalStepMapper.selectList(null));
        out.put("goalReviews", goalReviewMapper.selectList(null));
        out.put("reflections", reflectionMapper.selectList(null));
        out.put("notes", noteMapper.selectList(null));
        out.put("reviews", reviewMapper.selectList(null));
        out.put("habits", habitMapper.selectList(null));
        out.put("habitLogs", habitLogMapper.selectList(null));
        return out;
    }

    /** 导入数据（校验 + 覆盖式写入，事务内完成） */
    @Transactional
    public Map<String, Object> importAll(Map<String, Object> data) {
        if (data == null) throw ApiException.invalidJson();
        int[] counts = new int[12];
        int[] raw = new int[12];

        List<Book> books = parseBooks(listOf(data, "books"), counts, raw);
        Set<String> bookIds = books.stream().map(Book::getId).collect(Collectors.toSet());

        List<Goal> goals = parseGoals(listOf(data, "goals"), counts, raw);
        Set<String> goalIds = goals.stream().map(Goal::getId).collect(Collectors.toSet());

        List<Habit> habits = parseHabits(listOf(data, "habits"), counts, raw);
        Set<String> habitIds = habits.stream().map(Habit::getId).collect(Collectors.toSet());

        List<Layer> layers = parseLayers(listOf(data, "layers"), bookIds, counts, raw);
        List<Recall> recalls = parseRecalls(listOf(data, "recalls"), bookIds, counts, raw);
        List<StuckPoint> stuck = parseStuckPoints(listOf(data, "stuckPoints"), bookIds, counts, raw);
        List<Reflection> reflections = parseReflections(listOf(data, "reflections"),
                bookIds, goalIds, counts, raw);
        List<Note> notes = parseNotes(listOf(data, "notes"), bookIds, goalIds, counts, raw);
        List<Review> reviews = parseReviews(listOf(data, "reviews"), counts, raw);
        List<GoalStep> goalSteps = parseGoalSteps(listOf(data, "goalSteps"), goalIds, counts, raw);
        List<GoalReview> goalReviews = parseGoalReviews(listOf(data, "goalReviews"), goalIds, counts, raw);
        List<HabitLog> habitLogs = parseHabitLogs(listOf(data, "habitLogs"), habitIds, counts, raw);

        // 覆盖式写入（先删从表，后删主表；插入反向）
        deleteAll();
        for (Book b : books) bookMapper.insert(b);
        for (Goal g : goals) goalMapper.insert(g);
        for (Habit h : habits) habitMapper.insert(h);
        for (Layer l : layers) layerMapper.insert(l);
        for (Recall r : recalls) recallMapper.insert(r);
        for (StuckPoint s : stuck) stuckPointMapper.insert(s);
        for (Reflection r : reflections) reflectionMapper.insert(r);
        for (Note n : notes) noteMapper.insert(n);
        for (Review r : reviews) reviewMapper.insert(r);
        for (GoalStep s : goalSteps) goalStepMapper.insert(s);
        for (GoalReview r : goalReviews) goalReviewMapper.insert(r);
        for (HabitLog l : habitLogs) habitLogMapper.insert(l);

        int imported = 0;
        for (int c : counts) imported += c;
        int totalRaw = 0;
        for (int r : raw) totalRaw += r;
        return Map.of("imported", imported, "ignored", totalRaw - imported,
                "message", "导入 " + imported + " 条，忽略 " + (totalRaw - imported) + " 条非法数据");
    }

    /** 重置全部数据（先子后父） */
    @Transactional
    public void resetAll() {
        deleteAll();
    }

    private void deleteAll() {
        habitLogMapper.delete(null);
        goalReviewMapper.delete(null);
        goalStepMapper.delete(null);
        reviewMapper.delete(null);
        noteMapper.delete(null);
        reflectionMapper.delete(null);
        habitMapper.delete(null);
        goalMapper.delete(null);
        stuckPointMapper.delete(null);
        recallMapper.delete(null);
        layerMapper.delete(null);
        bookMapper.delete(null);
    }

    // ---- 解析（counts[i] 记录有效条数，raw[i] 记录原始条数） ----

    private static List<Map<String, Object>> listOf(Map<String, Object> data, String key) {
        return data.get(key) instanceof List<?> list
                ? (List<Map<String, Object>>) (List<?>) list : null;
    }

    private static int mark(List<?> raw, int[] counts, int[] raws, int i) {
        if (raw != null) raws[i] = raw.size();
        return i;
    }

    private static List<Book> parseBooks(List<Map<String, Object>> raw, int[] counts, int[] raws) {
        int i = mark(raw, counts, raws, 0);
        List<Book> out = new ArrayList<>();
        if (raw == null) return out;
        for (Map<String, Object> m : raw) {
            if (m.get("id") instanceof String id && m.get("title") instanceof String title
                    && m.get("status") instanceof String status) {
                Book b = new Book();
                b.setId(id);
                b.setTitle(title);
                b.setAuthor(str(m.get("author")));
                b.setCover(str(m.get("cover")));
                b.setStatus(status);
                b.setMode(m.get("mode") == null ? "light" : str(m.get("mode")));
                b.setCurrentLayer(num(m.get("currentLayer"), 1));
                b.setAbandonedReason(str(m.get("abandonedReason")));
                b.setCreatedAt(nowOr(m.get("createdAt")));
                b.setUpdatedAt(nowOr(m.get("updatedAt")));
                out.add(b);
            }
        }
        counts[i] = out.size();
        return out;
    }

    private static List<Layer> parseLayers(List<Map<String, Object>> raw, Set<String> bookIds,
            int[] counts, int[] raws) {
        int i = mark(raw, counts, raws, 1);
        List<Layer> out = new ArrayList<>();
        if (raw == null) return out;
        for (Map<String, Object> m : raw) {
            if (m.get("id") instanceof String id && m.get("bookId") instanceof String bid
                    && m.get("layer") instanceof Number layer && bookIds.contains(bid)) {
                Layer l = new Layer();
                l.setId(id);
                l.setBookId(bid);
                l.setLayer(layer.intValue());
                l.setContent(str(m.get("content")));
                l.setTouched(m.get("touched") == null ? "" : str(m.get("touched")));
                l.setStatus(str(m.get("status")));
                l.setCompletedAt(nowOrNull(m.get("completedAt")));
                l.setUpdatedAt(nowOr(m.get("updatedAt")));
                out.add(l);
            }
        }
        counts[i] = out.size();
        return out;
    }

    private static List<Recall> parseRecalls(List<Map<String, Object>> raw, Set<String> bookIds,
            int[] counts, int[] raws) {
        int i = mark(raw, counts, raws, 2);
        List<Recall> out = new ArrayList<>();
        if (raw == null) return out;
        for (Map<String, Object> m : raw) {
            if (m.get("id") instanceof String id && m.get("bookId") instanceof String bid
                    && m.get("round") instanceof Number round && bookIds.contains(bid)) {
                Recall r = new Recall();
                r.setId(id);
                r.setBookId(bid);
                r.setRound(round.intValue());
                r.setExample(str(m.get("example")));
                r.setDueDate(nowOr(m.get("dueDate")));
                r.setCreatedAt(nowOr(m.get("createdAt")));
                out.add(r);
            }
        }
        counts[i] = out.size();
        return out;
    }

    private static List<StuckPoint> parseStuckPoints(List<Map<String, Object>> raw,
            Set<String> bookIds, int[] counts, int[] raws) {
        int i = mark(raw, counts, raws, 3);
        List<StuckPoint> out = new ArrayList<>();
        if (raw == null) return out;
        for (Map<String, Object> m : raw) {
            if (m.get("id") instanceof String id && m.get("bookId") instanceof String bid
                    && m.get("question") instanceof String question && bookIds.contains(bid)) {
                StuckPoint s = new StuckPoint();
                s.setId(id);
                s.setBookId(bid);
                s.setLayer(num(m.get("layer"), 1));
                s.setLocation(str(m.get("location")));
                s.setQuestion(question);
                s.setAnswer(str(m.get("answer")));
                s.setStatus(str(m.get("status")));
                s.setCreatedAt(nowOr(m.get("createdAt")));
                s.setResolvedAt(nowOrNull(m.get("resolvedAt")));
                out.add(s);
            }
        }
        counts[i] = out.size();
        return out;
    }

    private static List<Goal> parseGoals(List<Map<String, Object>> raw, int[] counts, int[] raws) {
        int i = mark(raw, counts, raws, 4);
        List<Goal> out = new ArrayList<>();
        if (raw == null) return out;
        for (Map<String, Object> m : raw) {
            if (m.get("id") instanceof String id && m.get("title") instanceof String title) {
                Goal g = new Goal();
                g.setId(id);
                g.setTitle(title);
                g.setCategory(strOr(m.get("category"), "other"));
                g.setStatus(strOr(m.get("status"), "active"));
                g.setRewardKind(nullOrNull(m.get("rewardKind")));
                g.setRewardAmount(m.get("rewardAmount") instanceof Number n
                        ? BigDecimal.valueOf(n.doubleValue()) : null);
                g.setReviewIntervalDays(numOr(m.get("reviewIntervalDays"), 7));
                g.setLastReviewedAt(nowOrNull(m.get("lastReviewedAt")));
                g.setAbandonedReason(str(m.get("abandonedReason")));
                g.setCreatedAt(nowOr(m.get("createdAt")));
                g.setUpdatedAt(nowOr(m.get("updatedAt")));
                out.add(g);
            }
        }
        counts[i] = out.size();
        return out;
    }

    private static List<GoalStep> parseGoalSteps(List<Map<String, Object>> raw, Set<String> goalIds,
            int[] counts, int[] raws) {
        int i = mark(raw, counts, raws, 5);
        List<GoalStep> out = new ArrayList<>();
        if (raw == null) return out;
        for (Map<String, Object> m : raw) {
            if (m.get("id") instanceof String id && m.get("goalId") instanceof String gid
                    && m.get("seq") instanceof Number seq && goalIds.contains(gid)) {
                GoalStep s = new GoalStep();
                s.setId(id);
                s.setGoalId(gid);
                s.setSeq(seq.intValue());
                s.setContent(str(m.get("content")));
                s.setStatus(strOr(m.get("status"), "todo"));
                s.setUpdatedAt(nowOr(m.get("updatedAt")));
                out.add(s);
            }
        }
        counts[i] = out.size();
        return out;
    }

    private static List<GoalReview> parseGoalReviews(List<Map<String, Object>> raw,
            Set<String> goalIds, int[] counts, int[] raws) {
        int i = mark(raw, counts, raws, 6);
        List<GoalReview> out = new ArrayList<>();
        if (raw == null) return out;
        for (Map<String, Object> m : raw) {
            if (m.get("id") instanceof String id && m.get("goalId") instanceof String gid
                    && goalIds.contains(gid)) {
                GoalReview r = new GoalReview();
                r.setId(id);
                r.setGoalId(gid);
                r.setProgress(str(m.get("progress")));
                r.setBlocked(str(m.get("blocked")));
                r.setNextAction(str(m.get("nextAction")));
                r.setCreatedAt(nowOr(m.get("createdAt")));
                out.add(r);
            }
        }
        counts[i] = out.size();
        return out;
    }

    private static List<Reflection> parseReflections(List<Map<String, Object>> raw,
            Set<String> bookIds, Set<String> goalIds, int[] counts, int[] raws) {
        int i = mark(raw, counts, raws, 7);
        List<Reflection> out = new ArrayList<>();
        if (raw == null) return out;
        for (Map<String, Object> m : raw) {
            if (m.get("id") instanceof String id && m.get("refDate") != null) {
                Reflection r = new Reflection();
                r.setId(id);
                r.setRefDate(LocalDate.parse(String.valueOf(m.get("refDate"))));
                r.setMood(numOr(m.get("mood"), 3));
                r.setHighlight(str(m.get("highlight")));
                r.setTomorrowSmall(str(m.get("tomorrowSmall")));
                r.setHarvest(str(m.get("harvest")));
                r.setStuck(str(m.get("stuck")));
                r.setLinkedBookId(linkOrNull(m.get("linkedBookId"), bookIds));
                r.setLinkedGoalId(linkOrNull(m.get("linkedGoalId"), goalIds));
                r.setCreatedAt(nowOr(m.get("createdAt")));
                out.add(r);
            }
        }
        counts[i] = out.size();
        return out;
    }

    private static List<Note> parseNotes(List<Map<String, Object>> raw, Set<String> bookIds,
            Set<String> goalIds, int[] counts, int[] raws) {
        int i = mark(raw, counts, raws, 8);
        List<Note> out = new ArrayList<>();
        if (raw == null) return out;
        for (Map<String, Object> m : raw) {
            if (m.get("id") instanceof String id && m.get("content") instanceof String) {
                Note n = new Note();
                n.setId(id);
                n.setContent(str(m.get("content")));
                n.setKind(strOr(m.get("kind"), "capture"));
                n.setStatus(strOr(m.get("status"), "open"));
                n.setGraduatedKind(nullOrNull(m.get("graduatedKind")));
                n.setGraduatedAt(nowOrNull(m.get("graduatedAt")));
                n.setLinkedBookId(linkOrNull(m.get("linkedBookId"), bookIds));
                n.setLinkedGoalId(linkOrNull(m.get("linkedGoalId"), goalIds));
                n.setCreatedAt(nowOr(m.get("createdAt")));
                n.setUpdatedAt(nowOr(m.get("updatedAt")));
                out.add(n);
            }
        }
        counts[i] = out.size();
        return out;
    }

    private static List<Review> parseReviews(List<Map<String, Object>> raw, int[] counts, int[] raws) {
        int i = mark(raw, counts, raws, 9);
        List<Review> out = new ArrayList<>();
        if (raw == null) return out;
        for (Map<String, Object> m : raw) {
            if (m.get("id") instanceof String id && m.get("type") instanceof String) {
                Review r = new Review();
                r.setId(id);
                r.setType(str(m.get("type")));
                r.setAnswers(m.get("answers") == null ? "[]" : String.valueOf(m.get("answers")));
                r.setSummary(m.get("summary") == null ? null : String.valueOf(m.get("summary")));
                r.setCreatedAt(nowOr(m.get("createdAt")));
                out.add(r);
            }
        }
        counts[i] = out.size();
        return out;
    }

    private static List<Habit> parseHabits(List<Map<String, Object>> raw, int[] counts, int[] raws) {
        int i = mark(raw, counts, raws, 10);
        List<Habit> out = new ArrayList<>();
        if (raw == null) return out;
        for (Map<String, Object> m : raw) {
            if (m.get("id") instanceof String id && m.get("name") instanceof String) {
                Habit h = new Habit();
                h.setId(id);
                h.setName(str(m.get("name")));
                h.setFrequency(strOr(m.get("frequency"), "daily"));
                h.setWeeklyTarget(numOr(m.get("weeklyTarget"), 7));
                h.setStatus(strOr(m.get("status"), "active"));
                h.setPausedCount(numOr(m.get("pausedCount"), 0));
                h.setLastPauseReason(str(m.get("lastPauseReason")));
                h.setCreatedAt(nowOr(m.get("createdAt")));
                h.setUpdatedAt(nowOr(m.get("updatedAt")));
                out.add(h);
            }
        }
        counts[i] = out.size();
        return out;
    }

    private static List<HabitLog> parseHabitLogs(List<Map<String, Object>> raw, Set<String> habitIds,
            int[] counts, int[] raws) {
        int i = mark(raw, counts, raws, 11);
        List<HabitLog> out = new ArrayList<>();
        if (raw == null) return out;
        for (Map<String, Object> m : raw) {
            if (m.get("id") instanceof String id && m.get("habitId") instanceof String hid
                    && m.get("logDate") != null && habitIds.contains(hid)) {
                HabitLog l = new HabitLog();
                l.setId(id);
                l.setHabitId(hid);
                l.setLogDate(LocalDate.parse(String.valueOf(m.get("logDate"))));
                l.setCreatedAt(nowOr(m.get("createdAt")));
                out.add(l);
            }
        }
        counts[i] = out.size();
        return out;
    }

    // ---- 工具 ----

    private static String str(Object o) {
        return o == null ? "" : String.valueOf(o);
    }

    private static String strOr(Object o, String def) {
        if (o == null) return def;
        String s = String.valueOf(o);
        return s.isEmpty() ? def : s;
    }

    private static String nullOrNull(Object o) {
        if (o == null) return null;
        String s = String.valueOf(o);
        return s.isEmpty() ? null : s;
    }

    private static String linkOrNull(Object o, Set<String> allowed) {
        if (o == null) return null;
        String s = String.valueOf(o);
        return s.isEmpty() || !allowed.contains(s) ? null : s;
    }

    private static int num(Object o, int def) {
        return o instanceof Number n ? n.intValue() : def;
    }

    private static int numOr(Object o, int def) {
        return o instanceof Number n ? n.intValue() : def;
    }

    private static LocalDateTime nowOr(Object o) {
        LocalDateTime t = parseTime(o);
        return t != null ? t : LocalDateTime.now();
    }

    private static LocalDateTime nowOrNull(Object o) {
        return parseTime(o);
    }

    private static LocalDateTime parseTime(Object o) {
        if (o == null) return null;
        try {
            return LocalDateTime.parse(String.valueOf(o).replace("Z", ""));
        } catch (Exception e) {
            return null;
        }
    }
}
