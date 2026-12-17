import type {State} from './domain';

export const MANDOR_ROLES=['Admin Konstruksi','Admin Operation','Admin Area','Officer 1 Operation','Superadmin'];
export const canManageMandor=(s:Pick<State,'role'>)=>MANDOR_ROLES.includes(s.role);
