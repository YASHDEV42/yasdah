// Source (private repo): backend/src/modules/campaigns/campaigns.service.ts (excerpt)
// What: lists a user's campaigns with keyset (cursor) pagination.
// Why it's interesting: stable ordering with an id tie-breaker, bounded page size, one extra row to detect more.

// … imports

@Injectable()
export class CampaignsService {
  constructor(private readonly em: EntityManager) {}

  async findAll(
    ownerId: number,
    filters: CampaignListFilters = {},
  ): Promise<PaginatedCampaignsResponseDto> {
    const limit = Math.max(1, Math.min(100, filters.limit ?? 20));
    const sortBy = filters.sortBy ?? 'createdAt';
    const order = filters.order ?? 'desc';
    const cursor = decodeCampaignsCursor(filters.cursor);

    const where: FilterQuery<Campaign> = {
      owner: ownerId,
      deletedAt: null,
    };

    if (cursor) {
      const cursorVal = new Date(cursor.v);

      where.$or =
        order === 'desc'
          ? [
              { [sortBy]: { $lt: cursorVal } },
              { [sortBy]: cursorVal, id: { $lt: cursor.id } },
            ]
          : [
              { [sortBy]: { $gt: cursorVal } },
              { [sortBy]: cursorVal, id: { $gt: cursor.id } },
            ];
    }

    const rows = await this.em.find(Campaign, where, {
      populate: ['owner'],
      orderBy: { [sortBy]: order, id: order },
      limit: limit + 1,
    });

    const hasMore = rows.length > limit;
    const entities = hasMore ? rows.slice(0, limit) : rows;

    let nextCursor: string | null = null;
    if (hasMore) {
      const last = entities[entities.length - 1];
      const v = sortBy === 'createdAt' ? last.createdAt : last.updatedAt;
      if (v instanceof Date) {
        nextCursor = encodeCampaignsCursor({ v: v.toISOString(), id: last.id });
      }
    }

    return {
      items: entities.map((c) => this.toDto(c)),
      nextCursor,
    };
  }

  // … findOne, create, update, soft delete and DTO mapping
}
