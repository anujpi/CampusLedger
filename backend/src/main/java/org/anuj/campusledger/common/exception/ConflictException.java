package org.anuj.campusledger.common.exception;

import org.springframework.http.HttpStatus;

/** The request clashes with current state, e.g. paying twice (409). */
public class ConflictException extends ApiException {
    public ConflictException(String message) {
        super(HttpStatus.CONFLICT, message);
    }
}
