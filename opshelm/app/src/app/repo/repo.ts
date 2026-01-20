import { LocalRepo } from '../../adapters/local/repo/LocalRepo';

// Singleton local repo for MVP (in-memory). Swap behind this boundary later.
export const repo = new LocalRepo();

