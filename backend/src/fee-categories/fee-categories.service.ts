import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { FeeCategory } from '../generated/prisma/client.js';
import { toMoney } from '../common/utils/money.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateFeeCategoryDto } from './dto/create-fee-category.dto.js';
import { ListFeeCategoriesQueryDto } from './dto/list-fee-categories-query.dto.js';
import { UpdateFeeCategoryDto } from './dto/update-fee-category.dto.js';

@Injectable()
export class FeeCategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: ListFeeCategoriesQueryDto) {
    const categories = await this.prisma.feeCategory.findMany({
      where: query.active === undefined ? {} : { isActive: query.active },
      orderBy: { name: 'asc' },
    });
    return categories.map((c) => this.toResponse(c));
  }

  async findOne(id: string) {
    return this.toResponse(await this.getOrThrow(id));
  }

  async create(dto: CreateFeeCategoryDto) {
    await this.ensureNameFree(dto.name);
    const category = await this.prisma.feeCategory.create({ data: dto });
    return this.toResponse(category);
  }

  async update(id: string, dto: UpdateFeeCategoryDto) {
    const existing = await this.getOrThrow(id);
    if (dto.name && dto.name !== existing.name) {
      await this.ensureNameFree(dto.name);
    }
    const category = await this.prisma.feeCategory.update({
      where: { id },
      data: dto,
    });
    return this.toResponse(category);
  }

  async remove(id: string) {
    await this.getOrThrow(id);
    const usageCount = await this.prisma.invoiceItem.count({
      where: { feeCategoryId: id },
    });
    if (usageCount > 0) {
      throw new ConflictException(
        `This fee category is used on ${usageCount} invoice item(s) and cannot be deleted. Deactivate it instead.`,
      );
    }
    await this.prisma.feeCategory.delete({ where: { id } });
  }

  private async getOrThrow(id: string) {
    const category = await this.prisma.feeCategory.findUnique({
      where: { id },
    });
    if (!category) throw new NotFoundException('Fee category not found');
    return category;
  }

  private async ensureNameFree(name: string) {
    const clash = await this.prisma.feeCategory.findUnique({
      where: { name },
    });
    if (clash) {
      throw new ConflictException(
        `A fee category named "${name}" already exists`,
      );
    }
  }

  private toResponse(category: FeeCategory) {
    return { ...category, defaultAmount: toMoney(category.defaultAmount) };
  }
}
