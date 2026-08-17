package com.deepread.service;

import com.deepread.common.ApiException;
import com.deepread.entity.Book;
import com.deepread.entity.Layer;
import com.deepread.mapper.BookMapper;
import com.deepread.mapper.LayerMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 层业务：五层状态机（docs/state-machine.md §2）。
 */
@Service
@RequiredArgsConstructor
public class LayerService {

    private final LayerMapper layerMapper;
    private final BookMapper bookMapper;
    private final BookService bookService;

    /** 某本书全部层（升序） */
    public List<Layer> listByBook(String bookId) {
        return layerMapper.listByBook(bookId);
    }

    /** 层视图：附 unlockable / readonly（详情页） */
    public List<Layer> layerViews(String bookId) {
        Book book = bookService.getBook(bookId);
        List<Layer> layers = layerMapper.listByBook(bookId);
        boolean abandonedOrMastered =
                "abandoned".equals(book.getStatus()) || "mastered".equals(book.getStatus());

        for (int i = 0; i < layers.size(); i++) {
            Layer l = layers.get(i);
            boolean prevDone = i == 0 || "completed".equals(layers.get(i - 1).getStatus());
            boolean completed = "completed".equals(l.getStatus());
            l.setUnlockable(!abandonedOrMastered && prevDone && !completed);
            l.setReadonly(completed);
        }
        return layers;
    }

    /** 保存草稿：not_started → draft */
    public Layer saveLayerDraft(String bookId, int layer, String content) {
        Layer existing = getLayer(bookId, layer);
        if ("completed".equals(existing.getStatus())) throw ApiException.readonly();
        if (!isUnlockable(bookId, layer)) throw ApiException.locked();

        existing.setContent(content == null ? "" : content);
        existing.setStatus("draft");
        existing.setUpdatedAt(LocalDateTime.now());
        layerMapper.updateById(existing);
        return existing;
    }

    /** 提交完成：draft → completed（只读定格）+ 推进 currentLayer */
    @Transactional
    public Layer completeLayer(String bookId, int layer) {
        Layer existing = getLayer(bookId, layer);
        if ("completed".equals(existing.getStatus())) throw ApiException.readonly();
        if (!isUnlockable(bookId, layer)) throw ApiException.locked();
        if (existing.getContent() == null || existing.getContent().trim().isEmpty()) {
            throw ApiException.contentRequired();
        }

        existing.setStatus("completed");
        existing.setCompletedAt(LocalDateTime.now());
        existing.setUpdatedAt(LocalDateTime.now());
        layerMapper.updateById(existing);

        syncCurrentLayer(bookId);
        return existing;
    }

    /** 同步 currentLayer = 第一个未 completed 层（无则 5） */
    public void syncCurrentLayer(String bookId) {
        int next = bookMapper.firstIncompleteLayer(bookId);
        Book book = bookService.getBook(bookId);
        if (book.getCurrentLayer() == null || book.getCurrentLayer() != next) {
            book.setCurrentLayer(next);
            book.setUpdatedAt(LocalDateTime.now());
            bookMapper.updateById(book);
        }
    }

    /** 层是否可写：前置层已完成 + 书未 abandoned/mastered */
    private boolean isUnlockable(String bookId, int layer) {
        Book book = bookService.getBook(bookId);
        if ("abandoned".equals(book.getStatus()) || "mastered".equals(book.getStatus())) {
            return false;
        }
        if (layer == 1) return true;
        Layer prev = layerMapper.findByBookAndLayer(bookId, layer - 1);
        return prev != null && "completed".equals(prev.getStatus());
    }

    private Layer getLayer(String bookId, int layer) {
        Layer l = layerMapper.findByBookAndLayer(bookId, layer);
        if (l == null) throw ApiException.notFound("层记录");
        return l;
    }
}
