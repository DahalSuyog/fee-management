import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service.js';
import { LoginDto } from './dto/login.dto.js';
import { AdminProfile, JwtPayload } from './auth.types.js';

// Compared against when the email is unknown, so a wrong email takes as long
// as a wrong password and doesn't reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async login(dto: LoginDto) {
    const admin = await this.prisma.admin.findUnique({
      where: { email: dto.email.toLowerCase() },
    });

    const passwordOk = await bcrypt.compare(
      dto.password,
      admin?.passwordHash ?? DUMMY_HASH,
    );
    if (!admin || !passwordOk) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const payload: JwtPayload = { sub: admin.id, email: admin.email };
    return {
      accessToken: await this.jwt.signAsync(payload),
      admin: this.toProfile(admin),
    };
  }

  async getProfile(adminId: string): Promise<AdminProfile> {
    const admin = await this.prisma.admin.findUnique({
      where: { id: adminId },
    });
    if (!admin) throw new UnauthorizedException('Admin no longer exists');
    return this.toProfile(admin);
  }

  private toProfile(admin: AdminProfile): AdminProfile {
    return { id: admin.id, name: admin.name, email: admin.email };
  }
}
