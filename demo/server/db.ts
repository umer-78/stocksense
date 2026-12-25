/** The one table the import page reads directly. */
import { imports, nextId, type DemoImport } from "../store";

export default {
  stockyImport: {
    findMany: async () => [...imports].reverse(),
    findFirst: async ({ where }: { where: { id: number } }) => imports.find((row) => row.id === where.id) ?? null,
    create: async ({ data }: { data: Omit<DemoImport, "id" | "createdAt"> }) => {
      imports.push({ ...data, id: nextId(), createdAt: new Date() });
    },
  },
};
