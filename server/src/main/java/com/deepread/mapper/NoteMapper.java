package com.deepread.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.deepread.entity.Note;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 闪念笔记 Mapper。
 */
@Mapper
public interface NoteMapper extends BaseMapper<Note> {

    /** 本周新捕捉的问题数（增量视角："这周，你在想 N 件事"） */
    @Select("SELECT COUNT(*) FROM notes WHERE kind = 'question' AND status = 'open' AND created_at >= #{since}")
    long countWeekQuestions(@Param("since") LocalDateTime since);

    /** 本周问题时间线（增量回看，按时间倒序） */
    @Select("SELECT * FROM notes WHERE kind = 'question' AND status = 'open' AND created_at >= #{since} ORDER BY created_at DESC")
    List<Note> listWeekQuestions(@Param("since") LocalDateTime since);

    /** 全部未毕业问题（含沉睡；沉睡为展示层派生） */
    @Select("SELECT * FROM notes WHERE kind = 'question' AND status = 'open' ORDER BY created_at DESC")
    List<Note> listOpenQuestions();

    /** 沉睡问题（3 天未动；候车室唤醒池） */
    @Select("SELECT * FROM notes WHERE kind = 'question' AND status = 'open' AND updated_at < #{threshold} ORDER BY updated_at ASC")
    List<Note> listDormantQuestions(@Param("threshold") LocalDateTime threshold);

    /** 全部沉淀（时间胶囊回放池：notes 层 + 层内容由各层表聚合） */
    @Select("SELECT COUNT(*) FROM notes WHERE created_at >= #{since}")
    long countNotesSince(@Param("since") LocalDateTime since);

    /** 管理台检索：kind / status / 内容关键词（全为可空条件），按创建时间倒序限量 */
    @Select("<script>" +
            "SELECT * FROM notes" +
            "<where>" +
            "<if test=\"kind != null and kind != ''\"> AND kind = #{kind}</if>" +
            "<if test=\"status != null and status != ''\"> AND status = #{status}</if>" +
            "<if test=\"keyword != null and keyword != ''\"> AND content LIKE CONCAT('%', #{keyword}, '%')</if>" +
            "</where>" +
            "ORDER BY created_at DESC LIMIT #{limit}" +
            "</script>")
    List<Note> search(@Param("kind") String kind,
                      @Param("status") String status,
                      @Param("keyword") String keyword,
                      @Param("limit") int limit);
}
