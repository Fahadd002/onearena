import { Injectable } from '@nestjs/common';
import prisma from '../../../shared/prisma';

@Injectable()
export class LocationService {
  async divisions() {
    const data = await prisma.division.findMany({
      orderBy: { name: 'asc' },
      select: { id: true, code: true, name: true, bnName: true, slug: true, isActive: true },
    });
    return { data, meta: { page: 1, limit: data.length, total: data.length, totalPages: 1 } };
  }

  async districts(divisionId?: string) {
    const where = divisionId ? { divisionId } : {};
    const data = await prisma.district.findMany({
      where,
      orderBy: { name: 'asc' },
      select: { id: true, code: true, name: true, bnName: true, slug: true, postalCode: true, divisionId: true, isActive: true },
    });
    return { data, meta: { page: 1, limit: data.length, total: data.length, totalPages: 1 } };
  }

  async thanas(districtId?: string) {
    const where = districtId ? { districtId } : {};
    const data = await prisma.thana.findMany({
      where,
      orderBy: { name: 'asc' },
      select: { id: true, code: true, name: true, bnName: true, slug: true, postalCode: true, districtId: true, type: true, isActive: true },
    });
    return { data, meta: { page: 1, limit: data.length, total: data.length, totalPages: 1 } };
  }

  async areas(thanaId?: string) {
    const where = thanaId ? { thanaId } : {};
    const data = await prisma.area.findMany({
      where,
      orderBy: { name: 'asc' },
      select: { id: true, code: true, name: true, bnName: true, slug: true, postalCode: true, thanaId: true, isActive: true },
    });
    return { data, meta: { page: 1, limit: data.length, total: data.length, totalPages: 1 } };
  }
}
