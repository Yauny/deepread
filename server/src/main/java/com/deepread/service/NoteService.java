package com.deepread.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.deepread.common.ApiException;
import com.deepread.common.IdGen;
import com.deepread.entity.Note;
import com.deepread.mapper.NoteMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/**
 * 闪念笔记业务：捕捉 / 问题池。
 * 问题池增量视角（"这周，你在想 N 件事"）+ 毕业落库 + 沉睡展示层派生（3 天未动）。
 */
@Service
@RequiredArgsConstructor
public class NoteService {

    /** 沉睡判定阈值（天）：open 问题 3 天未动视为沉睡，进入候车室唤醒池 */
    public static final long DORMANT_DAYS = 3;

    private final NoteMapper noteMapper;
    private final IdGen idGen;

    /** 创建笔记（capture=闪念 / question=问题） */
    public Note create(String content, String kind, String linkedBookId, String linkedGoalId) {
        content = content == null ? "" : content.trim();
        if (content.isEmpty()) throw ApiException.contentRequired();
        if (content.length() > 2000) content = content.substring(0, 2000);
        if (!"capture".equals(kind) && !"question".equals(kind)) {
            throw ApiException.invalidKind("笔记");
        }

        LocalDateTime now = LocalDateTime.now();
        Note note = new Note();
        note.setId(idGen.uuid());
        note.setContent(content);
        note.setKind(kind);
        note.setStatus("open");
        note.setLinkedBookId(blankToNull(linkedBookId));
        note.setLinkedGoalId(blankToNull(linkedGoalId));
        note.setCreatedAt(now);
        note.setUpdatedAt(now);
        noteMapper.insert(note);
        return note;
    }

    /** 编辑内容（updatedAt 更新，作为"未沉睡"判据） */
    public Note updateContent(String noteId, String content) {
        Note note = getNote(noteId);
        content = content == null ? "" : content.trim();
        if (content.isEmpty()) throw ApiException.contentRequired();
        note.setContent(content);
        note.setUpdatedAt(LocalDateTime.now());
        noteMapper.updateById(note);
        return note;
    }

    /** 毕业（问题池落库）：figured=想通了 / let_go=不重要了 */
    public Note graduate(String noteId, String kind) {
        Note note = getNote(noteId);
        if ("graduated".equals(note.getStatus())) throw ApiException.alreadyGraduated();
        if (!"figured".equals(kind) && !"let_go".equals(kind)) {
            throw ApiException.invalidKind("毕业方式");
        }
        note.setStatus("graduated");
        note.setGraduatedKind(kind);
        note.setGraduatedAt(LocalDateTime.now());
        note.setUpdatedAt(LocalDateTime.now());
        noteMapper.updateById(note);
        return note;
    }

    /** 本周问题增量（"这周，你在想 N 件事"）：count + 时间线（倒序） */
    public List<Note> listWeekQuestions(LocalDateTime now) {
        LocalDateTime since = startOfWeek(now);
        List<Note> items = noteMapper.listWeekQuestions(since);
        markDormant(items, now);
        return items;
    }

    /** 本周新捕捉的问题数（增量卡数字） */
    public long countWeekQuestions(LocalDateTime now) {
        return noteMapper.countWeekQuestions(startOfWeek(now));
    }

    /** 全部未毕业问题（问题池回看；含沉睡标记） */
    public List<Note> listOpenQuestions(LocalDateTime now) {
        List<Note> items = noteMapper.listOpenQuestions();
        markDormant(items, now);
        return items;
    }

    /** 候车室唤醒池：沉睡问题（3 天未动，按最旧优先） */
    public List<Note> listDormantQuestions(LocalDateTime now) {
        return noteMapper.listDormantQuestions(now.minusDays(DORMANT_DAYS));
    }

    /**
     * 管理台检索：按 kind / status / 内容关键词查全部笔记（倒序限量）。
     * 沉睡标记为展示层派生，与问题池保持一致。
     */
    public List<Note> search(String kind, String status, String keyword, int limit, LocalDateTime now) {
        String k = blankToNull(kind);
        if (k != null && !"capture".equals(k) && !"question".equals(k)) {
            throw ApiException.invalidKind("笔记");
        }
        String st = blankToNull(status);
        if (st != null && !"open".equals(st) && !"graduated".equals(st)) {
            throw ApiException.invalidKind("笔记状态");
        }
        String kw = keyword == null ? null : keyword.trim();
        int size = limit <= 0 ? 200 : Math.min(limit, 1000);
        List<Note> items = noteMapper.search(k, st, kw, size);
        markDormant(items, now);
        return items;
    }

    /** 删除笔记（管理台：误记/重复的清理入口，物理删除） */
    public void delete(String noteId) {
        Note note = getNote(noteId);
        noteMapper.deleteById(note.getId());
    }

    /** 管理台统计：按 status 计数（open 在想 / graduated 已毕业） */
    public java.util.Map<String, Long> countByStatus(LocalDateTime now) {
        java.util.Map<String, Long> counts = new java.util.LinkedHashMap<>();
        counts.put("total", noteMapper.selectCount(null));
        LambdaQueryWrapper<Note> open = new LambdaQueryWrapper<>();
        open.eq(Note::getStatus, "open");
        counts.put("open", noteMapper.selectCount(open));
        LambdaQueryWrapper<Note> week = new LambdaQueryWrapper<>();
        week.ge(Note::getCreatedAt, startOfWeek(now));
        counts.put("week", noteMapper.selectCount(week));
        return counts;
    }

    public Note getNote(String id) {
        Note note = noteMapper.selectById(id);
        if (note == null) throw ApiException.notFound("笔记");
        return note;
    }

    /** 沉睡派生（展示层）：open 且 3 天未动 → dormant=true */
    private void markDormant(List<Note> items, LocalDateTime now) {
        LocalDateTime threshold = now.minusDays(DORMANT_DAYS);
        for (Note n : items) {
            if ("open".equals(n.getStatus())
                    && n.getUpdatedAt() != null && n.getUpdatedAt().isBefore(threshold)) {
                n.setDormant(true);
            }
        }
    }

    /** 本周一零点（增量视角的"本周"起点） */
    public static LocalDateTime startOfWeek(LocalDateTime now) {
        LocalDate today = now.toLocalDate();
        LocalDate monday = today.minusDays(today.getDayOfWeek().getValue() - 1L);
        return monday.atStartOfDay();
    }

    private static String blankToNull(String s) {
        if (s == null) return null;
        String t = s.trim();
        return t.isEmpty() ? null : t;
    }

    /** 查询工具：按 id 列表取笔记（时间胶囊聚合用） */
    public List<Note> listByIds(java.util.Collection<String> ids) {
        if (ids == null || ids.isEmpty()) return List.of();
        LambdaQueryWrapper<Note> qw = new LambdaQueryWrapper<>();
        qw.in(Note::getId, ids);
        return noteMapper.selectList(qw);
    }

    /** 依赖辅助：自创建起是否已满 3 天未动（避免重复实现时间计算） */
    public static boolean isDormant(Note note, LocalDateTime now) {
        return "open".equals(note.getStatus())
                && note.getUpdatedAt() != null
                && Duration.between(note.getUpdatedAt(), now).toDays() >= DORMANT_DAYS;
    }
}
