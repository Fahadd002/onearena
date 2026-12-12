import { randomBytes, randomUUID } from 'crypto';
import { Injectable } from '@nestjs/common';
import status from 'http-status';
import { Prisma } from '../../../generated/prisma/client';
import {
  Gender,
  ManagerPermission,
  UserRole,
  UserStatus,
} from '../../../generated/prisma/enums';
import AppError from '../../../config/errorHelpers/AppError';
import { auth } from '../../lib/auth';
import prisma from '../../../shared/prisma';
import { IRequestUser } from '../../interfaces/requestUser.interface';
import { deleteFile } from '../../helpers/file';

export type ManagerProfileInput = {
  name: string;
  email: string;
  phoneNumber: string;
  address?: string | null;
  dateOfBirth: string;
  gender: Gender;
  alternativeNumber?: string | null;
  presentAddress?: string | null;
  permanentAddress?: string | null;
  emergencyContactName?: string | null;
  emergencyContactRelation?: string | null;
  emergencyContactNumber?: string | null;
  nidNumber?: string | null;
  permissions: ManagerPermission[];
};

type ManagerFiles = {
  profileImage?: string;
  nidImage?: string;
};
type ValidatedManagerProfile = Omit<ManagerProfileInput, 'permissions'> & {
  permissions: ManagerPermission[];
};

const managerSelect = {
  id: true,
  turfId: true,
  alternativeNumber: true,
  presentAddress: true,
  permanentAddress: true,
  emergencyContactName: true,
  emergencyContactRelation: true,
  emergencyContactNumber: true,
  nidNumber: true,
  nidImage: true,
  createdAt: true,
  permissions: { select: { id: true, permission: true, createdAt: true } },
  turf: { select: { id: true, name: true } },
  user: {
    select: {
      id: true,
      name: true,
      email: true,
      phoneNumber: true,
      address: true,
      dateOfBirth: true,
      gender: true,
      image: true,
      role: true,
      status: true,
      createdAt: true,
    },
  },
} satisfies Prisma.TurfManagerSelect;

@Injectable()
export class AuthorizationService {

  async listManagers(owner: IRequestUser, query?: { search?: string; turfId?: string; sortBy?: string; sortOrder?: string; page?: number; limit?: number }) {
    this.assertOwner(owner);
    const page = Math.max(1, query?.page ?? 1);
    const limit = Math.min(100, Math.max(1, query?.limit ?? 10));
    const where: Prisma.UserWhereInput = {
      role: UserRole.MANAGER,
      isDeleted: false,
      ...(query?.turfId ? { managedTurfs: { some: { turfId: query.turfId } } } : { managedTurfs: { some: { turf: { ownerId: owner.userId } } } }),
      ...(query?.search
        ? {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' } },
            { email: { contains: query.search, mode: 'insensitive' } },
            { phoneNumber: { contains: query.search, mode: 'insensitive' } },
          ],
        }
        : {}),
    };
    const sortField = ['name', 'email', 'phoneNumber', 'status', 'createdAt'].includes(query?.sortBy ?? '')
      ? query?.sortBy!
      : 'name';
    const sortOrder = query?.sortOrder === 'asc' ? 'asc' : 'desc';
    const [data, total] = await prisma.$transaction([
      prisma.user.findMany({
        where,
        select: {
          id: true,
          name: true,
          email: true,
          phoneNumber: true,
          image: true,
          status: true,
          managedTurfs: {
            select: {
              turf: { select: { id: true, name: true } },
            },
          },
        },
        orderBy: { [sortField]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.user.count({ where }),
    ]);
    return {
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async listAssignments(owner: IRequestUser, turfId: string) {
    await this.getOwnedTurf(owner, turfId);
    return prisma.turfManager.findMany({
      where: { turfId },
      select: managerSelect,
      orderBy: { createdAt: 'desc' },
    });
  }

  async getAssignment(owner: IRequestUser, turfId: string, managerId: string) {
    await this.getOwnedTurf(owner, turfId);
    const assignment = await prisma.turfManager.findUnique({
      where: { turfId_managerId: { turfId, managerId } },
      select: managerSelect,
    });
    if (!assignment) throw new AppError(status.NOT_FOUND, 'Manager assignment not found');
    return assignment;
  }
  async createManager(
    owner: IRequestUser,
    turfId: string,
    input: Record<string, unknown>,
    files: ManagerFiles,
  ) {
    this.assertOwner(owner);
    await this.getOwnedTurf(owner, turfId);
    
    const profile = this.validateProfile(input);
    const profileImage = files.profileImage;
    const nidImage = files.nidImage;

    if (!profileImage) {
      throw new AppError(status.BAD_REQUEST, 'Profile image is required');
    }

    const temporaryPassword = randomBytes(6).toString('base64url');
    const hashedPassword = await (await auth.$context).password.hash(temporaryPassword);

    try {
      return await prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            name: profile.name,
            email: profile.email,
            phoneNumber: profile.phoneNumber,
            address: profile.address,
            dateOfBirth: new Date(profile.dateOfBirth),
            gender: profile.gender,
            image: profileImage,
            role: UserRole.MANAGER,
            status: UserStatus.ACTIVE,
            emailVerified: true,
            needPasswordChange: true,
          },
          select: { id: true },
        });
        const managerUserId = user.id;

        await tx.account.create({
          data: {
            id: randomUUID(),
            accountId: user.id,
            providerId: 'credential',
            issuer: 'local:credential',
            userId: user.id,
            password: hashedPassword,
          },
        });

        const assignment = await tx.turfManager.create({
          data: {
            turfId,
            managerId: managerUserId,
            alternativeNumber: profile.alternativeNumber ?? null,
            presentAddress: profile.presentAddress ?? null,
            permanentAddress: profile.permanentAddress ?? null,
            emergencyContactName: profile.emergencyContactName ?? null,
            emergencyContactRelation: profile.emergencyContactRelation ?? null,
            emergencyContactNumber: profile.emergencyContactNumber ?? null,
            nidNumber: profile.nidNumber ?? null,
            nidImage: nidImage ?? null,
          },
          select: managerSelect,
        });

        return { assignment, temporaryPassword };
      });
    } catch (error) {
      this.throwUserConflict(error);
    }
  }

  async updateProfile(
    owner: IRequestUser,
    turfId: string,
    managerId: string,
    input: Record<string, unknown>,
    files: ManagerFiles,
  ) {
    const previousAssignment = await this.getAssignment(owner, turfId, managerId);
    const profile = this.validateProfile(input, true);

    try {
      const updatedAssignment = await prisma.$transaction(async (tx) => {
        const userData: Prisma.UserUpdateInput = {};
        if (profile.name !== undefined) userData.name = profile.name;
        if (profile.email !== undefined) userData.email = profile.email;
        if (profile.phoneNumber !== undefined) userData.phoneNumber = profile.phoneNumber;
        if (profile.address !== undefined) userData.address = profile.address;
        if (profile.dateOfBirth !== undefined) userData.dateOfBirth = new Date(profile.dateOfBirth);
        if (profile.gender !== undefined) userData.gender = profile.gender;
        if (files.profileImage) userData.image = files.profileImage;

        if (Object.keys(userData).length) {
          await tx.user.update({ where: { id: managerId }, data: userData });
        }

        const managerData: Prisma.TurfManagerUpdateInput = {};
        const fields = [
          'alternativeNumber',
          'presentAddress',
          'permanentAddress',
          'emergencyContactName',
          'emergencyContactRelation',
          'emergencyContactNumber',
          'nidNumber',
        ] as const;
        for (const field of fields) {
          const value = profile[field];
          if (value !== undefined) managerData[field] = value;
        }
        if (files.nidImage) managerData.nidImage = files.nidImage;

        return tx.turfManager.update({
          where: { turfId_managerId: { turfId, managerId } },
          data: managerData,
          select: managerSelect,
        });
      });
      if (files.nidImage && previousAssignment.nidImage?.startsWith('/uploads/managers/')) {
        deleteFile(previousAssignment.nidImage);
      }
      if (
        files.profileImage &&
        previousAssignment.user.image?.startsWith('/uploads/managers/')
      ) {
        deleteFile(previousAssignment.user.image);
      }
      return updatedAssignment;
    } catch (error) {
      this.throwUserConflict(error);
    }
  }

  async updatePermissions(
    owner: IRequestUser,
    turfId: string,
    managerId: string,
    permissions: ManagerPermission[],
  ) {
    await this.getAssignment(owner, turfId, managerId);
    const validPermissions = this.validatePermissions(permissions);
    return prisma.$transaction(async (tx) => {
      await tx.managerPermissionGrant.deleteMany({
        where: { assignment: { turfId, managerId } },
      });
      if (validPermissions.length) {
        const assignment = await tx.turfManager.findUniqueOrThrow({
          where: { turfId_managerId: { turfId, managerId } },
          select: { id: true },
        });
        await tx.managerPermissionGrant.createMany({
          data: validPermissions.map((permission) => ({
            assignmentId: assignment.id,
            permission,
          })),
        });
      }
      return tx.turfManager.findUniqueOrThrow({
        where: { turfId_managerId: { turfId, managerId } },
        select: managerSelect,
      });
    });
  }

  async updateStatus(owner: IRequestUser, turfId: string, managerId: string, active: boolean) {
    await this.getAssignment(owner, turfId, managerId);
    return prisma.user.update({
      where: { id: managerId },
      data: { status: active ? UserStatus.ACTIVE : UserStatus.INACTIVE },
      select: { id: true, status: true },
    });
  }

  async canManage(user: IRequestUser, turfId: string, permission: ManagerPermission) {
    if (user.role === UserRole.ADMIN) {
      return Boolean(await prisma.turf.findFirst({ where: { id: turfId, ownerId: user.userId } }));
    }
    if (user.role !== UserRole.MANAGER) return false;
    return Boolean(await prisma.turfManager.findFirst({
      where: { turfId, managerId: user.userId, permissions: { some: { permission } } },
    }));
  }

  private assertOwner(owner: IRequestUser) {
    if (owner.role !== UserRole.ADMIN) {
      throw new AppError(status.FORBIDDEN, 'Only owners can manage turf managers');
    }
  }

  private async getOwnedTurf(owner: IRequestUser, turfId: string) {
    this.assertOwner(owner);
    const turf = await prisma.turf.findFirst({
      where: { id: turfId, ownerId: owner.userId },
      select: { id: true },
    });
    if (!turf) throw new AppError(status.NOT_FOUND, 'Turf not found');
    return turf;
  }

  private validateProfile(input: Record<string, unknown>): ValidatedManagerProfile;
  private validateProfile(input: Record<string, unknown>, partial: true): Partial<ManagerProfileInput>;
  private validateProfile(
    input: Record<string, unknown>,
    partial = false,
  ): Partial<ManagerProfileInput> {
    const requiredFields = [
      'name',
      'email',
      'phoneNumber',
      'dateOfBirth',
      'gender',
    ] as const;
    const optionalFields = [
      'alternativeNumber',
      'presentAddress',
      'permanentAddress',
      'emergencyContactName',
      'emergencyContactRelation',
      'emergencyContactNumber',
      'nidNumber',
    ] as const;
    const allFields = [...requiredFields, ...optionalFields];

    const profile: Partial<ManagerProfileInput> = {};
    for (const field of allFields) {
      const value = input[field];
      const isRequired = (requiredFields as readonly string[]).includes(field);

      if (value === undefined || value === null || (typeof value === 'string' && !value.trim())) {
        if (partial) {
          if (value !== undefined && !isRequired) {
            (profile as Record<string, unknown>)[field] = null;
          }
          continue;
        }
        if (isRequired) {
          throw new AppError(status.BAD_REQUEST, `${field} is required`);
        }
        (profile as Record<string, unknown>)[field] = null;
        continue;
      }

      if (typeof value !== 'string') {
        throw new AppError(status.BAD_REQUEST, `${field} is required`);
      }
      const normalized = value.trim();
      switch (field) {
        case 'name': profile.name = normalized; break;
        case 'email': profile.email = normalized.toLowerCase(); break;
        case 'phoneNumber': profile.phoneNumber = normalized; break;
        case 'dateOfBirth': profile.dateOfBirth = normalized; break;
        case 'gender':
          if (!Object.values(Gender).includes(normalized as Gender)) {
            throw new AppError(status.BAD_REQUEST, 'Select a valid gender');
          }
          profile.gender = normalized as Gender;
          break;
        case 'alternativeNumber': profile.alternativeNumber = normalized; break;
        case 'presentAddress': profile.presentAddress = normalized; break;
        case 'permanentAddress': profile.permanentAddress = normalized; break;
        case 'emergencyContactName': profile.emergencyContactName = normalized; break;
        case 'emergencyContactRelation': profile.emergencyContactRelation = normalized; break;
        case 'emergencyContactNumber': profile.emergencyContactNumber = normalized; break;
        case 'nidNumber': profile.nidNumber = normalized; break;
      }
    }

    // The user's address is always the manager's present address
    if (profile.presentAddress !== undefined) {
      profile.address = profile.presentAddress;
    }

    if (profile.email !== undefined) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email)) {
        throw new AppError(status.BAD_REQUEST, 'Enter a valid email address');
      }
    }
    if (profile.dateOfBirth !== undefined) {
      const dateOfBirth = new Date(`${profile.dateOfBirth}T00:00:00.000Z`);
      const today = new Date();
      today.setUTCHours(0, 0, 0, 0);
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(profile.dateOfBirth) ||
        Number.isNaN(dateOfBirth.getTime()) ||
        dateOfBirth.toISOString().slice(0, 10) !== profile.dateOfBirth ||
        dateOfBirth > today
      ) {
        throw new AppError(status.BAD_REQUEST, 'Enter a valid date of birth');
      }
    }
    if (input.permissions !== undefined) {
      if (!Array.isArray(input.permissions)) {
        throw new AppError(status.BAD_REQUEST, 'Permissions must be an array');
      }
      profile.permissions = this.validatePermissions(input.permissions as ManagerPermission[]);
    } else if (!partial) {
      profile.permissions = [];
    }
    return profile;
  }

  private validatePermissions(permissions: ManagerPermission[]) {
    if (!Array.isArray(permissions)) {
      throw new AppError(status.BAD_REQUEST, 'Permissions must be an array');
    }
    const allowed = Object.values(ManagerPermission);
    if (permissions.some((permission) => !allowed.includes(permission))) {
      throw new AppError(status.BAD_REQUEST, 'One or more permissions are invalid');
    }
    return [...new Set(permissions)];
  }

  private throwUserConflict(error: unknown): never {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      const target = Array.isArray(error.meta?.target) ? error.meta.target.join(',') : '';
      if (target.includes('email')) {
        throw new AppError(status.CONFLICT, 'A user with this email already exists');
      }
      if (target.includes('phoneNumber')) {
        throw new AppError(status.CONFLICT, 'A user with this phone number already exists');
      }
      throw new AppError(status.CONFLICT, 'This manager is already assigned');
    }
    throw error;
  }
}
