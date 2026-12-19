/**
 * Roles and professions (MASTER §6 item 23, A16h): what a role wears, holds, how it stands, its idle loop and its
 * signature action, as data; seeded instances per cast member; the respect rules; and a reference figure.
 *   const inst = castRole("চা-ওয়ালা", seed, "mama");     // or castRole(cast.role, …)
 *   const f = roleFrame(inst, sec, { action: { start: 1 } }); // pose, hands, holds, prop state, events
 */
export { COSTUME_SLOTS, RESPECT_FLAGS, ROLES, ROLE_BY_ID, ROLE_IDS } from "./table";
export type { CostumeSlot, Feel, RespectFlag, Role, RoleHold } from "./table";
export { MOTIONS, MOTION_EVENT_KINDS, applyMotion, motionAt, motionEvents, readMotion } from "./motion";
export type { Motion, MotionEvent, MotionFrame, MotionKey } from "./motion";
export { castRole, checkRoleUse, dressCharacter, readRole, roleFrame, roleMenu, stancePose, withAction } from "./roles";
export type { RoleCheck, RoleFrame, RoleInstance, RoleUse } from "./roles";
export { PROP_ART, RoleProp } from "./props";
export type { PropArt } from "./props";
export { RoleFigure, roleCharacter } from "./figure";
export type { RoleFigureProps } from "./figure";
