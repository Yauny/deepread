package com.deepread.dto;

import lombok.Data;

/**
 * 通用 API 响应包装。
 * 成功：直接返回数据体；错误：{ error: { code, message } }（见 ApiError）。
 */
public class ApiResponse {

    /** 统一错误响应体 */
    @Data
    public static class ErrorBody {
        private final String code;
        private final String message;

        public static ErrorBody of(String code, String message) {
            return new ErrorBody(code, message);
        }
    }
}
