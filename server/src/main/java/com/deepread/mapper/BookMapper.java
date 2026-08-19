package com.deepread.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.deepread.entity.Book;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

/**
 * 书籍 Mapper。通用 CRUD 由 MyBatis-Plus BaseMapper 提供，
 * 复杂统计用注解 SQL。
 */
@Mapper
public interface BookMapper extends BaseMapper<Book> {

    /** 深读中数量（3 本上限判断） */
    @Select("SELECT COUNT(*) FROM books WHERE status = 'deep_reading'")
    long countDeepReading();

    /** 读透数量（月回顾沉淀回望卡） */
    @Select("SELECT COUNT(*) FROM books WHERE status = 'mastered'")
    long countMastered();

    /** 当前层 = 第一个未 completed 层（无则返回 5） */
    @Select("""
            SELECT COALESCE(MIN(layer), 5) FROM layers
            WHERE book_id = #{bookId} AND status != 'completed'
            """)
    int firstIncompleteLayer(@Param("bookId") String bookId);
}
