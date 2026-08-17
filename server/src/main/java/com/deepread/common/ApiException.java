package com.deepread.common;

import lombok.Getter;

/**
 * 业务异常：携带错误码与 HTTP 状态码。
 * 错误码契约见 docs/api-design.md §5。
 */
@Getter
public class ApiException extends RuntimeException {

    private final String code;
    private final int status;

    public ApiException(String code, int status, String message) {
        super(message);
        this.code = code;
        this.status = status;
    }

    // ---- 便捷工厂 ----
    public static ApiException titleRequired() {
        return new ApiException("TITLE_REQUIRED", 400, "书名不能为空");
    }

    public static ApiException contentRequired() {
        return new ApiException("CONTENT_REQUIRED", 400, "内容不能为空");
    }

    public static ApiException exampleRequired() {
        return new ApiException("EXAMPLE_REQUIRED", 400, "请填写闪回内容");
    }

    public static ApiException questionRequired() {
        return new ApiException("QUESTION_REQUIRED", 400, "请填写问题");
    }

    public static ApiException limitReached() {
        return new ApiException("LIMIT_REACHED", 409, "深耕一本书再开启下一本吧，你已同时深读3本");
    }

    public static ApiException notFound(String what) {
        return new ApiException("NOT_FOUND", 404, what + "不存在");
    }

    public static ApiException locked() {
        return new ApiException("LOCKED", 409, "请先完成前置层，再来看这里");
    }

    public static ApiException readonly() {
        return new ApiException("READONLY", 409, "该层已完成，提交即定格，不可再修改");
    }

    public static ApiException notDue() {
        return new ApiException("NOT_DUE", 409, "闪回还未到期");
    }

    public static ApiException alreadyMastered() {
        return new ApiException("ALREADY_MASTERED", 409, "这本书已读透");
    }

    public static ApiException alreadyAbandoned() {
        return new ApiException("ALREADY_ABANDONED", 409, "这本书已放弃");
    }

    public static ApiException allRecallsDone() {
        return new ApiException("ALL_RECALLS_DONE", 409, "三次闪回已全部完成");
    }

    public static ApiException invalidJson() {
        return new ApiException("INVALID_JSON", 400, "导入数据格式非法");
    }
}
