package org.anuj.campusledger.common.exception;

import org.springframework.http.HttpStatus;

/** The caller is authenticated but not allowed to do this (403). */
public class ForbiddenException extends ApiException {
    public ForbiddenException(String message) {
        super(HttpStatus.FORBIDDEN, message);
    }
}
