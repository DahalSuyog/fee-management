import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service.js';
import { AUTH, createAuth } from './auth.js';

@Module({
  providers: [
    {
      provide: AUTH,
      inject: [PrismaService, ConfigService],
      useFactory: createAuth,
    },
  ],
  exports: [AUTH],
})
export class AuthModule {}