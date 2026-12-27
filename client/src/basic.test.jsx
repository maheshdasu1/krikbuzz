import { describe,it,expect } from 'vitest';
describe('match score formatting',()=>{it('uses cricket overs, not decimal notation',()=>{const legal=43;expect(`${Math.floor(legal/6)}.${legal%6}`).toBe('7.1');});});
