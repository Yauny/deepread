package com.deepread.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.deepread.common.ApiException;
import com.deepread.entity.Book;
import com.deepread.entity.Layer;
import com.deepread.entity.Recall;
import com.deepread.entity.StuckPoint;
import com.deepread.mapper.BookMapper;
import com.deepread.mapper.LayerMapper;
import com.deepread.mapper.RecallMapper;
import com.deepread.mapper.StuckPointMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * 导出 / 导入 / 重置（docs/api-design.md §4.16-4.18）。
 */
@Service
@RequiredArgsConstructor
public class ExportService {

    private final BookMapper bookMapper;
    private final LayerMapper layerMapper;
    private final RecallMapper recallMapper;
    private final StuckPointMapper stuckPointMapper;

    /** 导出全部数据 */
    public Map<String, Object> exportAll() {
        return Map.of(
                "schemaVersion", 1,
                "exportedAt", LocalDateTime.now().toString(),
                "books", bookMapper.selectList(null),
                "layers", layerMapper.selectList(null),
                "recalls", recallMapper.selectList(null),
                "stuckPoints", stuckPointMapper.selectList(null));
    }

    /** 导入数据（校验 + 覆盖式写入，事务内完成） */
    @Transactional
    public Map<String, Object> importAll(Map<String, Object> data) {
        if (data == null) throw ApiException.invalidJson();

        @SuppressWarnings("unchecked")
        List<Map<String, Object>> booksRaw =
                data.get("books") instanceof List ? (List<Map<String, Object>>) data.get("books") : null;
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> layersRaw =
                data.get("layers") instanceof List ? (List<Map<String, Object>>) data.get("layers") : null;
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> recallsRaw =
                data.get("recalls") instanceof List ? (List<Map<String, Object>>) data.get("recalls") : null;
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> stuckRaw =
                data.get("stuckPoints") instanceof List ? (List<Map<String, Object>>) data.get("stuckPoints") : null;

        if (booksRaw == null || layersRaw == null || recallsRaw == null || stuckRaw == null) {
            throw ApiException.invalidJson();
        }

        List<Book> books = new ArrayList<>();
        for (Map<String, Object> m : booksRaw) {
            if (m.get("id") instanceof String id && m.get("title") instanceof String title
                    && m.get("status") instanceof String status) {
                Book b = new Book();
                b.setId(id);
                b.setTitle(title);
                b.setAuthor(str(m.get("author")));
                b.setCover(str(m.get("cover")));
                b.setStatus(status);
                b.setCurrentLayer(num(m.get("currentLayer"), 1));
                b.setAbandonedReason(str(m.get("abandonedReason")));
                b.setCreatedAt(nowOr(m.get("createdAt")));
                b.setUpdatedAt(nowOr(m.get("updatedAt")));
                books.add(b);
            }
        }
        Set<String> bookIds = books.stream().map(Book::getId).collect(Collectors.toSet());

        List<Layer> layers = new ArrayList<>();
        for (Map<String, Object> m : layersRaw) {
            if (m.get("id") instanceof String id && m.get("bookId") instanceof String bid
                    && m.get("layer") instanceof Number layer && bookIds.contains(bid)) {
                Layer l = new Layer();
                l.setId(id);
                l.setBookId(bid);
                l.setLayer(layer.intValue());
                l.setContent(str(m.get("content")));
                l.setStatus(str(m.get("status")));
                l.setCompletedAt(nowOrNull(m.get("completedAt")));
                l.setUpdatedAt(nowOr(m.get("updatedAt")));
                layers.add(l);
            }
        }
        List<Recall> recalls = new ArrayList<>();
        for (Map<String, Object> m : recallsRaw) {
            if (m.get("id") instanceof String id && m.get("bookId") instanceof String bid
                    && m.get("round") instanceof Number round && bookIds.contains(bid)) {
                Recall r = new Recall();
                r.setId(id);
                r.setBookId(bid);
                r.setRound(round.intValue());
                r.setExample(str(m.get("example")));
                r.setDueDate(nowOr(m.get("dueDate")));
                r.setCreatedAt(nowOr(m.get("createdAt")));
                recalls.add(r);
            }
        }
        List<StuckPoint> stuck = new ArrayList<>();
        for (Map<String, Object> m : stuckRaw) {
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
                stuck.add(s);
            }
        }

        int imported = books.size() + layers.size() + recalls.size() + stuck.size();
        int ignored = booksRaw.size() + layersRaw.size() + recallsRaw.size() + stuckRaw.size() - imported;

        // 覆盖式写入（事务）
        stuckPointMapper.delete(null);
        recallMapper.delete(null);
        layerMapper.delete(null);
        bookMapper.delete(null);
        for (Book b : books) bookMapper.insert(b);
        for (Layer l : layers) layerMapper.insert(l);
        for (Recall r : recalls) recallMapper.insert(r);
        for (StuckPoint s : stuck) stuckPointMapper.insert(s);

        return Map.of("imported", imported, "ignored", ignored,
                "message", "导入 " + imported + " 条，忽略 " + ignored + " 条非法数据");
    }

    /** 重置全部数据 */
    @Transactional
    public void resetAll() {
        stuckPointMapper.delete(null);
        recallMapper.delete(null);
        layerMapper.delete(null);
        bookMapper.delete(null);
    }

    private static String str(Object o) {
        return o == null ? "" : String.valueOf(o);
    }

    private static int num(Object o, int def) {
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
            return LocalDateTime.parse(String.valueOf(o).replace("Z", "").replace("T", "T"));
        } catch (Exception e) {
            return null;
        }
    }
}
