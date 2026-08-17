package com.deepread.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.deepread.entity.Recall;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.util.List;

/**
 * 闪回记录 Mapper。
 */
@Mapper
public interface RecallMapper extends BaseMapper<Recall> {

    /** 某本书已提交闪回（按 round 升序） */
    @Select("SELECT * FROM recalls WHERE book_id = #{bookId} ORDER BY round ASC")
    List<Recall> listByBook(@Param("bookId") String bookId);

    /** 某本书闪回数量 */
    @Select("SELECT COUNT(*) FROM recalls WHERE book_id = #{bookId}")
    long countByBook(@Param("bookId") String bookId);
}
