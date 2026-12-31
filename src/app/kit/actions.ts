"use server";
import { revalidatePath } from "next/cache";
import { ownsKit } from "@/lib/toon/kit/owner";
import { kitStore } from "@/lib/toon/kit/store";

const ID = /^[0-9a-f-]{36}$/i;
async function act(form: FormData, fn: (id: string) => Promise<void>) {
  const id = String(form.get("id") ?? ""); if (!ID.test(id) || !(await ownsKit())) throw new Error("not allowed");
  await fn(id); revalidatePath("/kit");
}
export async function keepDrawing(form: FormData) { await act(form, (id) => kitStore().change(id, { status: "good" })); }
/** films made with it keep their own copy */
export async function deleteDrawing(form: FormData) { await act(form, (id) => kitStore().remove(id)); }
