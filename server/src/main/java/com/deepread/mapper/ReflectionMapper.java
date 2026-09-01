package com.deepread.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.deepread.entity.Reflection;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.time.LocalDate;
import java.util.List;

/**
 * 反思 Mapper。
 */
@Mapper
public interface ReflectionMapper extends BaseMapper<Reflection> {

    /** 某日期反思（日期归档制，date 唯一） */
    @Select("SELECT * FROM reflections WHERE ref_date = #{date}")
    Reflection findByDate(@Param("date") LocalDate date);

    /** 最近一次反思（回归三部曲判定：缺席 3 天） */
    @Select("SELECT * FROM reflections ORDER BY ref_date DESC LIMIT 1")
    Reflection findLatest();

    /** 按日期倒序列表 */
    @Select("SELECT * FROM reflections ORDER BY ref_date DESC")
    List<Reflection> listAll();

    /** 管理台：最近 N 条反思（按日期倒序） */
    @Select("SELECT * FROM reflections ORDER BY ref_date DESC LIMIT #{limit}")
    List<Reflection> listRecent(@Param("limit") int limit);

    /** 最近 N 天有反思的天数（静默统计） */
    @Select("SELECT COUNT(*) FROM reflections WHERE ref_date >= #{from}")
    long countSince(@Param("from") LocalDate from);
}
