import { renderChristmasCard } from "./christmas-card";
import { christmasCaptions } from "./christmas-captions";
import { sendImage, sendText, type Config } from "./send";

export type QueuedMessage = {
  item_id: number;
  phone: string;
  message: string;
  attempts: number;
  christmas_name: string | null;
};

export async function sendQueued(config: Config, item: QueuedMessage) {
  if (!item.christmas_name) return sendText(config, item.phone, item.message, item.attempts);
  let image: string;
  try {
    const card = await renderChristmasCard(item.christmas_name);
    image = "data:image/png;base64," + Buffer.from(await card.arrayBuffer()).toString("base64");
  } catch {
    return { status: item.attempts < 3 ? "pending" : "failed", provider: null, detail: "Falha ao gerar cartão de Natal", delay: 60 };
  }
  const captions = christmasCaptions(item.christmas_name);
  const caption = captions[(item.item_id - 1) % captions.length];
  return sendImage(config, item.phone, image, caption, item.attempts);
}
