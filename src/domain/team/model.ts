/**
 * Team model. These Zod schemas define the persisted shape (localStorage), the share-link
 * payload after decoding, and the Showdown import result. Optional data is `null`, never
 * missing, so persisted objects have a stable shape.
 */
import { z } from 'zod';

import { StatTupleSchema, TeraTypeSchema } from '@/data/schema';

export const MAX_TEAM_SIZE = 6;
export const MAX_LEVEL = 100;
export const MAX_EV_TOTAL = 510;
export const MAX_EV_PER_STAT = 252;
export const MAX_IV = 31;
/** Gen 1/2 determinant values. */
export const MAX_DV = 15;

export const NATURE_SLUGS = [
  'hardy',
  'lonely',
  'brave',
  'adamant',
  'naughty',
  'bold',
  'docile',
  'relaxed',
  'impish',
  'lax',
  'timid',
  'hasty',
  'serious',
  'jolly',
  'naive',
  'modest',
  'mild',
  'quiet',
  'bashful',
  'rash',
  'calm',
  'gentle',
  'sassy',
  'careful',
  'quirky',
] as const;
export const NatureSlugSchema = z.enum(NATURE_SLUGS);
export type NatureSlug = z.infer<typeof NatureSlugSchema>;

const moveSlot = z.int().positive().nullable();

export const TeamMemberSchema = z.object({
  /** Stable client id for list keys and drag-and-drop. */
  uid: z.string().min(1),
  pokemonId: z.int().positive(),
  nickname: z.string().max(24).nullable(),
  level: z.int().min(1).max(MAX_LEVEL),
  gender: z.enum(['M', 'F']).nullable(),
  shiny: z.boolean(),
  abilityId: z.int().positive().nullable(),
  itemId: z.int().positive().nullable(),
  nature: NatureSlugSchema.nullable(),
  evs: StatTupleSchema,
  ivs: StatTupleSchema,
  moves: z.tuple([moveSlot, moveSlot, moveSlot, moveSlot]),
  teraType: TeraTypeSchema.nullable(),
  /** Battle-only form shown on the card (mega, gmax…); requires the matching item. */
  battleFormId: z.int().positive().nullable(),
});
export type TeamMember = z.infer<typeof TeamMemberSchema>;

export const TeamSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(48),
  /** Game slug from games.json (`national` allowed). */
  game: z.string().min(1),
  members: z.array(TeamMemberSchema).max(MAX_TEAM_SIZE),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type Team = z.infer<typeof TeamSchema>;
