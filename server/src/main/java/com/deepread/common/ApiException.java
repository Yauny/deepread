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

    // ---- 扎根（Zhagen）扩展错误码 ----

    public static ApiException goalLimitReached() {
        return new ApiException("GOAL_LIMIT_REACHED", 409, "同时保持 3 个目标就好，先完成或放弃一个再来");
    }

    public static ApiException habitLimitReached() {
        return new ApiException("HABIT_LIMIT_REACHED", 409, "同时保持 3 个习惯就好，先归档一个再来");
    }

    public static ApiException invalidKind(String what) {
        return new ApiException("INVALID_KIND", 400, what + "类型不合法");
    }

    public static ApiException invalidStatus(String what) {
        return new ApiException("INVALID_STATUS", 400, what + "状态不合法");
    }

    public static ApiException reflectionExists() {
        return new ApiException("REFLECTION_EXISTS", 409, "这一天已经提交过反思，提交即定格，不再补记");
    }

    public static ApiException reflectionReadonly() {
        return new ApiException("REFLECTION_READONLY", 409, "该日反思已提交，提交即定格，不可修改");
    }

    public static ApiException alreadyLogged() {
        return new ApiException("ALREADY_LOGGED", 409, "今天已经打过卡，一天只记一次");
    }

    public static ApiException alreadyPaused() {
        return new ApiException("ALREADY_PAUSED", 409, "这个习惯已暂停");
    }

    public static ApiException notActive() {
        return new ApiException("NOT_ACTIVE", 409, "该目标不是进行中状态");
    }

    public static ApiException alreadyGraduated() {
        return new ApiException("ALREADY_GRADUATED", 409, "这个问题已经毕业了");
    }

    public static ApiException reviewNotDue() {
        return new ApiException("REVIEW_NOT_DUE", 409, "这次回顾还未到期");
    }

    public static ApiException invalidMode() {
        return new ApiException("INVALID_MODE", 400, "阅读模式仅支持 light（浅读）或 deep（深耕）");
    }
}
