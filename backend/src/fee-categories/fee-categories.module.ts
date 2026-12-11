import { Module } from '@nestjs/common';
import { FeeCategoriesController } from './fee-categories.controller.js';
import { FeeCategoriesService } from './fee-categories.service.js';

@Module({
  controllers: [FeeCategoriesController],
  providers: [FeeCategoriesService],
})
export class FeeCategoriesModule {}
