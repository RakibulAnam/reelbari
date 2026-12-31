import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { ownsKit } from "@/lib/toon/kit/owner";
import { pictureOf } from "@/lib/toon/kit/picture";
import type { KitEntry } from "@/lib/toon/kit/shape";
import { kitStore } from "@/lib/toon/kit/store";
import { deleteDrawing, keepDrawing } from "./actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "The drawing kit", robots: { index: false, follow: false } };

const KIND = { thing: "Thing", creature: "Character", scenery: "Place", sky: "In the sky", worn: "Worn on the head", move: "Movement" } as const;
const src = (e: KitEntry, look = {}, px = 420) => { try { return `data:image/svg+xml;base64,${Buffer.from(pictureOf(e.drawing, look, px, "#ffffff")).toString("base64")}`; } catch { return ""; } };

/** The owner's page: what the kit has learned to draw. Not linked from the app, and "not found" for everybody else. */
export default async function KitPage() {
  if (!(await ownsKit())) notFound();
  const all = (await kitStore().all()).sort((a, b) => Number(a.status === "good") - Number(b.status === "good") || b.created_at.localeCompare(a.created_at)), fresh = all.filter((e) => e.status !== "good").length;
  return (
    <div className="mx-auto max-w-[1180px] px-4 pt-8 sm:px-5 sm:pt-12">
      <h1 className="text-[32px] font-extrabold leading-tight">The drawing kit</h1>
      <p className="mt-2 max-w-[65ch] text-[17px]">{all.length ? `${all.length} drawings the app learned from stories. ${fresh ? `${fresh} new ones are waiting for you.` : "You have seen them all."} New ones are used in films already. If you delete one, it is drawn again the next time a story needs it.` : "Nothing here yet. When a story needs something the app cannot draw, the drawing appears here."}</p>
      <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {all.map((e) => (
          <li key={e.id} className="flex flex-col rounded-[18px] border-[3px] border-ink bg-white p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src(e)} alt={e.what} className="h-[240px] w-full object-contain" />
            {e.drawing.variations?.length && e.type !== "move" ? (
              <div className="mt-2 flex flex-wrap gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {e.drawing.variations.map((v, i) => <img key={i} src={src(e, v.colors, 120)} alt={v.name} title={v.name} className="h-[64px] w-[64px] object-contain" />)}
              </div>
            ) : null}
            <h2 className="mt-3 text-[20px] font-bold">{e.name.replace(/_/g, " ")}{e.bangla ? <span lang="bn"> ({e.bangla})</span> : null}</h2>
            <p className="text-[15px]">{KIND[e.type]}, used in {e.uses} {e.uses === 1 ? "film" : "films"}{e.status === "good" ? ", approved" : ", new"}</p>
            <p className="mt-2 text-[15px]">{e.what}</p>
            {e.why ? <p className="mt-2 text-[15px]">Why it looks like this: {e.why}</p> : null}
            <div className="mt-auto flex flex-wrap items-center gap-3 pt-4">
              {e.status === "good" ? null : <form action={keepDrawing}><input type="hidden" name="id" value={e.id} /><button className={buttonVariants({ size: "sm" })}>Approve</button></form>}
              <details><summary className="cursor-pointer text-[15px] font-bold underline">Delete</summary><form action={deleteDrawing} className="mt-2"><input type="hidden" name="id" value={e.id} /><button className={buttonVariants({ size: "sm", variant: "outline" })}>Yes, delete it</button></form></details>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
