package com.deepread.common;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.nio.file.Path;

/**
 * 静态资源映射：/api/covers/** → 本地 uploads/covers 目录（书籍封面）。
 * 封面文件由 BookController 上传接口写入 uploads/covers/{bookId}.{ext}。
 */
@Configuration
public class WebConfig implements WebMvcConfigurer {

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        Path coversDir = Path.of("uploads", "covers").toAbsolutePath().normalize();
        registry.addResourceHandler("/api/covers/**")
                .addResourceLocations("file:" + coversDir + "/");
    }
}
