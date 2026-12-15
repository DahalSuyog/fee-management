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
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  ApiAuthErrors,
  ApiConflict,
  ApiIdErrors,
  ApiValidationError,
} from '../common/swagger/api-errors.decorator.js';
import { CreateFeeCategoryDto } from './dto/create-fee-category.dto.js';
import { FeeCategoryResponseDto } from './dto/fee-category-response.dto.js';
import { ListFeeCategoriesQueryDto } from './dto/list-fee-categories-query.dto.js';
import { UpdateFeeCategoryDto } from './dto/update-fee-category.dto.js';
import { FeeCategoriesService } from './fee-categories.service.js';

@ApiTags('Fee Categories')
@ApiBearerAuth()
@ApiAuthErrors()
@Controller('fee-categories')
export class FeeCategoriesController {
  constructor(private readonly feeCategoriesService: FeeCategoriesService) {}

  @Get()
  @ApiOperation({
    summary: 'List fee categories',
    description:
      'Ordered by name. Use `?active=true` for categories that can go on new invoices.',
  })
  @ApiOkResponse({ type: [FeeCategoryResponseDto] })
  @ApiValidationError('Invalid query parameters')
  findAll(@Query() query: ListFeeCategoriesQueryDto) {
    return this.feeCategoriesService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a fee category' })
  @ApiOkResponse({ type: FeeCategoryResponseDto })
  @ApiIdErrors('Fee category')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.feeCategoriesService.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a fee category' })
  @ApiCreatedResponse({ type: FeeCategoryResponseDto })
  @ApiValidationError()
  @ApiConflict('A fee category with this name already exists')
  create(@Body() dto: CreateFeeCategoryDto) {
    return this.feeCategoriesService.create(dto);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Update a fee category',
    description: 'Set `isActive: false` to stop it being used on new invoices.',
  })
  @ApiOkResponse({ type: FeeCategoryResponseDto })
  @ApiIdErrors('Fee category')
  @ApiConflict('A fee category with this name already exists')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateFeeCategoryDto,
  ) {
    return this.feeCategoriesService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Delete a fee category',
    description:
      'Only possible while no invoice item uses it; otherwise deactivate it.',
  })
  @ApiNoContentResponse({ description: 'Deleted' })
  @ApiIdErrors('Fee category')
  @ApiConflict('The category is used on invoice items')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.feeCategoriesService.remove(id);
  }
}
