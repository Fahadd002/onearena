import { SetMetadata } from '@nestjs/common';
import { ManagerPermission } from '../../generated/prisma/enums';

export const MANAGER_PERMISSION_KEY = 'managerPermission';

export const RequireManagerPermission = (permission: ManagerPermission) =>
  SetMetadata(MANAGER_PERMISSION_KEY, permission);
