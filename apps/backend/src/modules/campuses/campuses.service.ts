import { asc, count, eq } from 'drizzle-orm';
import { Database } from '../../database/db';
import { campuses, classrooms } from '../../database/schema';
import { newId } from '../../common/utils/ids';
import { conflict, notFound } from '../../common/http-error';
import { CreateCampusDto, UpdateCampusDto } from './campuses.dto';

export class CampusesService {
  constructor(private readonly db: Database) {}

  async list() {
    const rows = await this.db
      .select({
        id: campuses.id,
        name: campuses.name,
        code: campuses.code,
        address: campuses.address,
        latitude: campuses.latitude,
        longitude: campuses.longitude,
        radiusMeters: campuses.radiusMeters,
        gpsAccuracyThresholdMeters: campuses.gpsAccuracyThresholdMeters,
        isActive: campuses.isActive,
        createdAt: campuses.createdAt,
        updatedAt: campuses.updatedAt,
        classroomCount: count(classrooms.id),
      })
      .from(campuses)
      .leftJoin(classrooms, eq(classrooms.campusId, campuses.id))
      .groupBy(campuses.id)
      .orderBy(asc(campuses.name));
    return rows.map((row) => ({ ...row, classroomCount: Number(row.classroomCount) }));
  }

  async get(id: string) {
    const [row] = await this.db.select().from(campuses).where(eq(campuses.id, id)).limit(1);
    if (!row) throw notFound('Campus not found');
    return row;
  }

  async create(dto: CreateCampusDto) {
    const [dup] = await this.db
      .select({ id: campuses.id })
      .from(campuses)
      .where(eq(campuses.code, dto.code))
      .limit(1);
    if (dup) throw conflict('Campus code already exists');
    const id = newId();
    await this.db.insert(campuses).values({
      id,
      name: dto.name,
      code: dto.code,
      address: dto.address,
      latitude: String(dto.latitude),
      longitude: String(dto.longitude),
      radiusMeters: dto.radiusMeters,
      gpsAccuracyThresholdMeters: dto.gpsAccuracyThresholdMeters,
      isActive: dto.isActive ?? true,
    });
    return this.get(id);
  }

  async update(id: string, dto: UpdateCampusDto) {
    await this.get(id);
    await this.db
      .update(campuses)
      .set({
        name: dto.name,
        code: dto.code,
        address: dto.address,
        latitude: dto.latitude !== undefined ? String(dto.latitude) : undefined,
        longitude: dto.longitude !== undefined ? String(dto.longitude) : undefined,
        radiusMeters: dto.radiusMeters,
        gpsAccuracyThresholdMeters: dto.gpsAccuracyThresholdMeters,
        isActive: dto.isActive,
      })
      .where(eq(campuses.id, id));
    return this.get(id);
  }

  async remove(id: string) {
    await this.get(id);
    await this.db.delete(campuses).where(eq(campuses.id, id));
    return { message: 'Campus deleted' };
  }
}
