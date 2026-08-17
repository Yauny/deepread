package com.deepread.service;

import com.deepread.common.ApiException;
import com.deepread.common.IdGen;
import com.deepread.entity.StuckPoint;
import com.deepread.mapper.StuckPointMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 卡住点业务（docs/state-machine.md §5）。
 */
@Service
@RequiredArgsConstructor
public class StuckPointService {

    private final StuckPointMapper stuckPointMapper;
    private final BookService bookService;
    private final IdGen idGen;

    /** 某本书卡住点（新→旧） */
    public List<StuckPoint> listByBook(String bookId) {
        return stuckPointMapper.listByBook(bookId);
    }

    /** 添加卡住点（layer 可为 5 = 教出层） */
    public StuckPoint addStuckPoint(String bookId, int layer, String location, String question) {
        bookService.getBook(bookId); // 404 校验
        question = question == null ? "" : question.trim();
        if (question.isEmpty()) throw ApiException.questionRequired();
        if (layer < 1 || layer > 5) throw ApiException.questionRequired();

        StuckPoint p = new StuckPoint();
        p.setId(idGen.uuid());
        p.setBookId(bookId);
        p.setLayer(layer);
        p.setLocation(location == null ? "" : location.trim());
        p.setQuestion(question);
        p.setAnswer("");
        p.setStatus("open");
        p.setCreatedAt(LocalDateTime.now());
        stuckPointMapper.insert(p);
        return p;
    }

    /** 解决卡住点 */
    public StuckPoint resolveStuckPoint(String id, String answer) {
        StuckPoint p = stuckPointMapper.selectById(id);
        if (p == null) throw ApiException.notFound("卡住点");
        p.setStatus("resolved");
        p.setAnswer(answer == null ? "" : answer.trim());
        p.setResolvedAt(LocalDateTime.now());
        stuckPointMapper.updateById(p);
        return p;
    }

    /** 某本书未解决数（bookId 为 null 时统计全库） */
    public long countOpen(String bookId) {
        return stuckPointMapper.countOpen(bookId);
    }
}
