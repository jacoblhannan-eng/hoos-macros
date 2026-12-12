import { ErrorSchema, ResponseSchemas, type RequestOf, type RequestType, type ResponseFor } from './contracts';

/** Send a typed request to the service worker and validate the reply. */
export async function send<T extends RequestType>(msg: RequestOf<T>): Promise<ResponseFor<T>> {
  const raw: unknown = await chrome.runtime.sendMessage(msg);
  const err = ErrorSchema.safeParse(raw);
  if (err.success) throw new Error(err.data.error);
  return ResponseSchemas[msg.type].parse(raw) as ResponseFor<T>;
}
