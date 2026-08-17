package com.deepread.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.deepread.entity.StuckPoint;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.util.List;

/**
 * 卡住点 Mapper。
 */
@Mapper
public interface StuckPointMapper extends BaseMapper<StuckPoint> {

    /** 某本书卡住点（新→旧） */
    @Select("SELECT * FROM stuck_points WHERE book_id = #{bookId} ORDER BY created_at DESC")
    List<StuckPoint> listByBook(@Param("bookId") String bookId);

    /** 未解决数量（全库或某本书） */
    @Select("""
            <script>
            SELECT COUNT(*) FROM stuck_points WHERE status = 'open'
            <if test="bookId != null"> AND book_id = #{bookId} </if>
            </script>
            """)
    long countOpen(@Param("bookId") String bookId);
}
