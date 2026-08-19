package com.deepread.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.deepread.entity.Layer;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.util.List;

/**
 * 层记录 Mapper。
 */
@Mapper
public interface LayerMapper extends BaseMapper<Layer> {

    /** 某本书全部层（按层号升序） */
    @Select("SELECT * FROM layers WHERE book_id = #{bookId} ORDER BY layer ASC")
    List<Layer> listByBook(@Param("bookId") String bookId);

    /** 某本书某层 */
    @Select("SELECT * FROM layers WHERE book_id = #{bookId} AND layer = #{layer}")
    Layer findByBookAndLayer(@Param("bookId") String bookId, @Param("layer") int layer);

    /** L1 完成时间（无则 null） */
    @Select("SELECT completed_at FROM layers WHERE book_id = #{bookId} AND layer = 1")
    java.time.LocalDateTime findL1CompletedAt(@Param("bookId") String bookId);

    /** 已动笔层数（非 not_started；模式锁定判断） */
    @Select("SELECT COUNT(*) FROM layers WHERE book_id = #{bookId} AND status != 'not_started'")
    long countWritten(@Param("bookId") String bookId);
}
