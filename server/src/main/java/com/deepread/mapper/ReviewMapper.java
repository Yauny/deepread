package com.deepread.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.deepread.entity.Review;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

/**
 * 周/月回顾 Mapper。
 */
@Mapper
public interface ReviewMapper extends BaseMapper<Review> {

    /** 最近一次某类型回顾（惰性派生基准） */
    @Select("SELECT * FROM reviews WHERE type = #{type} ORDER BY created_at DESC LIMIT 1")
    Review findLatest(@Param("type") String type);

    /** 某类型回顾次数（轮次派生） */
    @Select("SELECT COUNT(*) FROM reviews WHERE type = #{type}")
    long countByType(@Param("type") String type);
}
