import "server-only";
import { cookies } from "next/headers";
import { LANG_COOKIE, readLang, sayIn, type Say } from "./lang";

/** The visitor's language on a page the server draws. */
export const getSay = async (): Promise<Say> => sayIn(readLang((await cookies()).get(LANG_COOKIE)?.value));
