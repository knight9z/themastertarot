// Tra người dùng quản trị (database-design.md bảng admin_users, api-specification.md mục 2.1).
import { and, eq } from 'drizzle-orm';
import type { AdminUser } from '../../../shared/api-types';
import type { Database } from '../../db/client';
import { adminUsers } from '../../db/schema';

/** Người dùng đang hoạt động theo email; cột `email` là COLLATE NOCASE nên không phân biệt hoa thường. */
export async function findActiveAdminByEmail(
  db: Database,
  email: string,
): Promise<AdminUser | null> {
  const [row] = await db
    .select({
      id: adminUsers.id,
      email: adminUsers.email,
      displayName: adminUsers.displayName,
      role: adminUsers.role,
      readerId: adminUsers.readerId,
    })
    .from(adminUsers)
    .where(and(eq(adminUsers.email, email), eq(adminUsers.isActive, true)))
    .limit(1);
  return row ?? null;
}
