import { Module } from '@nestjs/common';
import { InvoicesModule } from '../invoices/invoices.module.js';
import { StudentsController } from './students.controller.js';
import { StudentsService } from './students.service.js';

@Module({
  imports: [InvoicesModule],
  controllers: [StudentsController],
  providers: [StudentsService],
})
export class StudentsModule {}
