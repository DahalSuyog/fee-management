import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CreateFeeCategoryDto } from './dto/create-fee-category.dto.js';
import { ListFeeCategoriesQueryDto } from './dto/list-fee-categories-query.dto.js';
import { UpdateFeeCategoryDto } from './dto/update-fee-category.dto.js';
import { FeeCategoriesService } from './fee-categories.service.js';

@ApiTags('Fee Categories')
@ApiBearerAuth()
@Controller('fee-categories')
export class FeeCategoriesController {
  constructor(private readonly feeCategoriesService: FeeCategoriesService) {}

  @Get()
  findAll(@Query() query: ListFeeCategoriesQueryDto) {
    return this.feeCategoriesService.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.feeCategoriesService.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateFeeCategoryDto) {
    return this.feeCategoriesService.create(dto);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateFeeCategoryDto,
  ) {
    return this.feeCategoriesService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.feeCategoriesService.remove(id);
  }
}
