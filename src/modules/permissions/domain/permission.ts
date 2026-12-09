export interface Permission {
  code: string;
  module: string;
  description: string;
}

export interface PermissionRepository {
  findAll(): Promise<Permission[]>;
}

export const PERMISSION_REPOSITORY = Symbol('PERMISSION_REPOSITORY');
