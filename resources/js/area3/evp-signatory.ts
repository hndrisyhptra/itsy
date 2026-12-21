/** Current document signatory only; never an application approver or a history rewrite. */
import type {State} from './domain';

export interface EvpSignatory {name:string;nik:string;job:string}

export const EVP_SIGNATORY = Object.freeze({name:'JOKO WIYONO',nik:'730335',job:'EVP Area Jawa Bali'});

export const evpSignatory=(s:Pick<State,'settings'>):EvpSignatory=>s.settings?.evpSignatory??EVP_SIGNATORY;
