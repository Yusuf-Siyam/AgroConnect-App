import type { NextFunction, Request, Response } from 'express';

import type { ErrorResponse } from '../types/api';

export class HttpError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export function notFoundHandler(req: Request, res: Response): void {
  const body: ErrorResponse = {
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.path} not found`,
    },
  };
  res.status(404).json(body);
}

function logUnhandledError(err: unknown, req: Request): void {
  const firestoreCode =
    typeof err === 'object' && err !== null && 'code' in err
      ? (err as { code?: unknown }).code
      : undefined;
  const details =
    typeof err === 'object' && err !== null && 'details' in err
      ? (err as { details?: unknown }).details
      : undefined;

  if (typeof firestoreCode === 'number' || typeof firestoreCode === 'string') {
    console.error('[api] unhandled request error', {
      method: req.method,
      path: req.path,
      errorCode: firestoreCode,
      ...(typeof details === 'string' ? { details } : {}),
      message: err instanceof Error ? err.message : 'Unknown error',
    });
    return;
  }

  console.error(err);
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof HttpError) {
    const body: ErrorResponse = { error: { code: err.code, message: err.message } };
    res.status(err.statusCode).json(body);
    return;
  }

  logUnhandledError(err, req);
  const body: ErrorResponse = {
    error: { code: 'INTERNAL_ERROR', message: 'Internal server error' },
  };
  res.status(500).json(body);
}
