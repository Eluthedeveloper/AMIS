import { eq } from 'drizzle-orm';
import { Database } from '../../database/db';
import { schoolSettings } from '../../database/schema';
import { UpdateSettingsDto } from './settings.dto';

const SETTINGS_ID = 'singleton';export class SettingsService {
  constructor(private readonly db: Database) {}

  async get() {
    const [row] = await this.db
      .select()
      .from(schoolSettings)
      .where(eq(schoolSettings.id, SETTINGS_ID))
      .limit(1);
    if (row) return row;
    await this.db.insert(schoolSettings).values({ id: SETTINGS_ID }).onDuplicateKeyUpdate({ set: { id: SETTINGS_ID } });
    const [created] = await this.db
      .select()
      .from(schoolSettings)
      .where(eq(schoolSettings.id, SETTINGS_ID))
      .limit(1);
    return created;
  }

  async update(dto: UpdateSettingsDto) {
    await this.get();
    if (Object.keys(dto).length > 0) {
      await this.db
        .update(schoolSettings)
        .set({
          ...dto,
          latitude: dto.latitude !== undefined ? String(dto.latitude) : undefined,
          longitude: dto.longitude !== undefined ? String(dto.longitude) : undefined,
        })
        .where(eq(schoolSettings.id, SETTINGS_ID));
    }
    return this.get();
  }

  async getSchoolLocation() {
    const s = await this.get();
    return {
      schoolName: s.schoolName,
      address: s.address,
      latitude: Number(s.latitude),
      longitude: Number(s.longitude),
      geofenceRadiusMeters: s.geofenceRadiusMeters,
      gpsAccuracyThresholdMeters: s.gpsAccuracyThresholdMeters,
      verificationPolicy: s.verificationPolicy,
    };
  }
}
