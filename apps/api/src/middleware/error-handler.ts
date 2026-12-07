import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';

export const errorHandler = async (
  error: FastifyError,
  request: FastifyRequest,
  reply: FastifyReply
) => {
  request.log.error(error, 'Request error');

  // Zod validation errors
  if (error instanceof ZodError) {
    return reply.status(400).send({
      error: 'VALIDATION_ERROR',
      message: 'Invalid request data',
      details: error.errors.map(e => ({
        field: e.path.join('.'),
        message: e.message,
        code: e.code,
      })),
    });
  }

  // Prisma errors
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    switch (error.code) {
      case 'P2002': // Unique constraint violation
        return reply.status(409).send({
          error: 'DUPLICATE_ENTRY',
          message: 'A record with this value already exists',
          field: error.meta?.target,
        });
      case 'P2003': // Foreign key constraint violation
        return reply.status(400).send({
          error: 'INVALID_REFERENCE',
          message: 'Referenced record does not exist',
          field: error.meta?.field_name,
        });
      case 'P2025': // Record not found
        return reply.status(404).send({
          error: 'NOT_FOUND',
          message: 'Record not found',
        });
      default:
        return reply.status(500).send({
          error: 'DATABASE_ERROR',
          message: 'Database operation failed',
        });
    }
  }

  // JWT errors
  if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
    return reply.status(401).send({
      error: 'UNAUTHORIZED',
      message: 'Invalid or expired token',
    });
  }

  // Custom application errors
  if (error.validation) {
    return reply.status(400).send({
      error: 'VALIDATION_ERROR',
      message: error.message,
    });
  }

  // Default error
  const statusCode = error.statusCode || 500;
  return reply.status(statusCode).send({
    error: 'INTERNAL_ERROR',
    message: process.env.NODE_ENV === 'development' ? error.message : 'An unexpected error occurred',
  });
};