package com.deepread.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.deepread.common.ApiException;
import com.deepread.common.IdGen;
import com.deepread.entity.Book;
import com.deepread.entity.Layer;
import com.deepread.mapper.BookMapper;
import com.deepread.mapper.LayerMapper;
import com.deepread.mapper.RecallMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 书籍业务：状态机核心（状态流转见 docs/state-machine.md §1）。
 */
@Service
@RequiredArgsConstructor
public class BookService {

    public static final int MAX_DEEP_READING = 3;
    public static final int LAYER_COUNT = 5;

    private final BookMapper bookMapper;
    private final LayerMapper layerMapper;
    private final RecallMapper recallMapper;
    private final NoteService noteService;
    private final IdGen idGen;

    /**
     * 添加书籍：创建 book + 5 条 layer（事务）。
     * mode：light=浅读（只记触动）/ deep=深耕（五层完整），默认 light。
     */
    @Transactional
    public Book addBook(String title, String author, String mode) {
        title = title == null ? "" : title.trim();
        if (title.isEmpty()) throw ApiException.titleRequired();
        if (title.length() > 100) throw ApiException.titleRequired();
        author = author == null ? "" : author.trim();
        if (author.length() > 50) author = author.substring(0, 50);

        String modeValue = mode == null || mode.isBlank() ? "light" : mode.trim();
        if (!"light".equals(modeValue) && !"deep".equals(modeValue)) {
            throw ApiException.invalidMode();
        }

        if (bookMapper.countDeepReading() >= MAX_DEEP_READING) {
            throw ApiException.limitReached();
        }

        LocalDateTime now = LocalDateTime.now();
        Book book = new Book();
        book.setId(idGen.uuid());
        book.setTitle(title);
        book.setAuthor(author);
        book.setCover("");
        book.setStatus("pending");
        book.setMode(modeValue);
        book.setCurrentLayer(1);
        book.setAbandonedReason("");
        book.setCreatedAt(now);
        book.setUpdatedAt(now);
        bookMapper.insert(book);

        // 一次性创建 5 条层记录（含教出层）
        for (int layer = 1; layer <= LAYER_COUNT; layer++) {
            Layer l = new Layer();
            l.setId(idGen.uuid());
            l.setBookId(book.getId());
            l.setLayer(layer);
            l.setContent("");
            l.setStatus("not_started");
            l.setUpdatedAt(now);
            layerMapper.insert(l);
        }
        return book;
    }

    /** 书籍列表（可按 status 过滤），派生 modeLocked（动笔即锁定） */
    public List<Book> listBooks(String status) {
        LambdaQueryWrapper<Book> qw = new LambdaQueryWrapper<>();
        if (status != null && !status.isBlank()) {
            qw.eq(Book::getStatus, status);
        }
        qw.orderByDesc(Book::getUpdatedAt);
        List<Book> books = bookMapper.selectList(qw);
        for (Book b : books) {
            b.setModeLocked(layerMapper.countWritten(b.getId()) > 0);
        }
        return books;
    }

    /** 查书（不存在抛 404） */
    public Book getBook(String id) {
        Book book = bookMapper.selectById(id);
        if (book == null) throw ApiException.notFound("书籍");
        return book;
    }

    /** 单书模式锁定派生（详情页） */
    public Book fillModeLocked(Book book) {
        book.setModeLocked(layerMapper.countWritten(book.getId()) > 0);
        return book;
    }

    /** 进入详情结果：book + warning（满 3 本时 'LIMIT'） */
    public record EnterResult(Book book, String warning) {}

    /** 进入详情：pending → deep_reading（满 3 本仍进入但返回警告） */
    public EnterResult enterBookDetail(String id) {
        Book book = getBook(id);
        String warning = null;
        if ("pending".equals(book.getStatus())) {
            boolean limit = bookMapper.countDeepReading() >= MAX_DEEP_READING;
            if (limit) warning = "LIMIT";
            book.setStatus("deep_reading");
            book.setUpdatedAt(LocalDateTime.now());
            bookMapper.updateById(book);
        }
        return new EnterResult(book, warning);
    }

    /** 放弃（软删除）：保留全部进度；告别语非空时自动生成闪念笔记（放弃仪式） */
    @Transactional
    public Book abandonBook(String id, String reason) {
        Book book = getBook(id);
        if ("abandoned".equals(book.getStatus())) throw ApiException.alreadyAbandoned();
        reason = reason == null ? "" : reason.trim();
        book.setStatus("abandoned");
        book.setAbandonedReason(reason);
        book.setUpdatedAt(LocalDateTime.now());
        bookMapper.updateById(book);

        if (!reason.isEmpty()) {
            noteService.create("告别《" + book.getTitle() + "》的收获：" + reason,
                    "capture", book.getId(), null);
        }
        return book;
    }

    /** 恢复：abandoned → pending（进度原样保留） */
    public Book restoreBook(String id) {
        Book book = getBook(id);
        if (!"abandoned".equals(book.getStatus())) throw ApiException.notFound("仅已放弃的书可恢复");
        book.setStatus("pending");
        book.setAbandonedReason("");
        book.setUpdatedAt(LocalDateTime.now());
        bookMapper.updateById(book);
        return book;
    }

    /** 彻底删除（外键 ON DELETE CASCADE 级联） */
    @Transactional
    public void hardDeleteBook(String id) {
        getBook(id);
        bookMapper.deleteById(id);
    }

    /** 读透判定：四层全 completed + 3 次闪回 + 教出层 completed */
    public boolean isMastered(String bookId) {
        List<Layer> layers = layerMapper.listByBook(bookId);
        if (layers.size() < LAYER_COUNT) return false;
        boolean fourDone = layers.stream().limit(4).allMatch(l -> "completed".equals(l.getStatus()));
        boolean teachOut = "completed".equals(layers.get(4).getStatus());
        long recalls = recallMapper.countByBook(bookId);
        return fourDone && teachOut && recalls >= 3;
    }

    /** 写操作后统一检查：若读透则置 mastered */
    public void checkAndMarkMastered(String bookId) {
        if (isMastered(bookId)) {
            Book book = getBook(bookId);
            if (!"mastered".equals(book.getStatus())) {
                book.setStatus("mastered");
                book.setUpdatedAt(LocalDateTime.now());
                bookMapper.updateById(book);
            }
        }
    }

    /** 首页/列表派生：当前层文案（book 对象直接带 currentLayer，前端映射） */
    public static String layerLabel(int currentLayer) {
        return currentLayer <= 4 ? "第" + currentLayer + "层" : "教出层";
    }

    /**
     * 更新封面路径（上传接口调用）。
     * coverUrl 形如 /api/covers/xxx.jpg，空串表示清除封面。
     */
    public Book updateCover(String id, String coverUrl) {
        Book book = getBook(id);
        book.setCover(coverUrl == null ? "" : coverUrl);
        book.setUpdatedAt(LocalDateTime.now());
        bookMapper.updateById(book);
        return book;
    }
}
