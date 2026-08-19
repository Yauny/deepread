package com.deepread.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.deepread.entity.Layer;
import com.deepread.entity.Note;
import com.deepread.entity.Reflection;
import com.deepread.mapper.LayerMapper;
import com.deepread.mapper.NoteMapper;
import com.deepread.mapper.ReflectionMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * 成长看板：度量"留下了多少"（原则 1），不度量完成度（Z24）。
 * 沉淀维度：反思篇数 / 笔记条数 / 感触条数 / 层内容份数 / 问题毕业数；0 不显示。
 */
@Service
@RequiredArgsConstructor
public class InsightService {

    private final ReflectionMapper reflectionMapper;
    private final NoteMapper noteMapper;
    private final LayerMapper layerMapper;

    /**
     * 沉淀统计（GET /api/insights）。
     * total：全部沉淀各维度计数（0 不显示）；
     * week：近 7 天新沉淀总数（"这周你留下了 N 条沉淀"，一键进周回顾）。
     */
    public Map<String, Object> stats(LocalDateTime now) {
        Map<String, Object> out = new LinkedHashMap<>();

        Map<String, Object> total = new LinkedHashMap<>();
        long reflections = reflectionMapper.selectCount(null);
        if (reflections > 0) total.put("reflections", reflections);

        long notes = noteMapper.selectCount(null);
        if (notes > 0) total.put("notes", notes);

        long touched = layerMapper.selectCount(new LambdaQueryWrapper<Layer>()
                .isNotNull(Layer::getTouched).ne(Layer::getTouched, ""));
        if (touched > 0) total.put("touched", touched);

        long layerContents = layerMapper.selectCount(new LambdaQueryWrapper<Layer>()
                .eq(Layer::getStatus, "completed"));
        if (layerContents > 0) total.put("layerContents", layerContents);

        long graduated = noteMapper.selectCount(new LambdaQueryWrapper<Note>()
                .eq(Note::getStatus, "graduated"));
        if (graduated > 0) total.put("graduated", graduated);

        out.put("total", total);

        LocalDateTime since = now.minusDays(7);
        long week = reflectionMapper.selectCount(new LambdaQueryWrapper<Reflection>()
                .ge(Reflection::getCreatedAt, since))
                + noteMapper.selectCount(new LambdaQueryWrapper<Note>()
                        .ge(Note::getCreatedAt, since))
                + layerMapper.selectCount(new LambdaQueryWrapper<Layer>()
                        .eq(Layer::getStatus, "completed")
                        .ge(Layer::getUpdatedAt, since));
        out.put("week", week);
        return out;
    }
}
