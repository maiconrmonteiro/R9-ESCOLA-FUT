import "server-only";
import { deliveryDatabase } from "./birthday-gifts-db";
import { DEFAULT_TEMPLATES, type TemplateMap } from "./birthday-templates";

const TABLE = "whatsapp_birthday_templates";

/** A tabela ainda não foi criada: nenhum texto foi editado, então o padrão está correto. */
function isMissingTable(code?: string) {
  return code === "PGRST205" || code === "42P01";
}

/**
 * Textos em vigor (padrão + editados). Em falha do banco retorna null, para que
 * nenhum envio saia com um texto antigo no lugar do editado.
 */
export async function loadTemplates(): Promise<TemplateMap | null> {
  const { data, error } = await deliveryDatabase().from(TABLE).select("key,body");
  if (error) {
    if (isMissingTable(error.code)) return { ...DEFAULT_TEMPLATES };
    console.error("whatsapp_birthday_templates_failed", error);
    return null;
  }
  const templates = { ...DEFAULT_TEMPLATES };
  for (const row of data) if (Object.hasOwn(templates, row.key)) templates[row.key] = row.body;
  return templates;
}

export async function saveTemplates(changes: TemplateMap): Promise<"ok" | "missing" | "error"> {
  const updated_at = new Date().toISOString();
  const { error } = await deliveryDatabase().from(TABLE)
    .upsert(Object.entries(changes).map(([key, body]) => ({ key, body, updated_at })));
  if (!error) return "ok";
  console.error("whatsapp_birthday_templates_save_failed", error);
  return isMissingTable(error.code) ? "missing" : "error";
}
