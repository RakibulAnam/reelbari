import React from "react";

/**
 * A CSS filter over a whole <svg>, on an element around it. Written on the <svg> itself, the browser's video renderer
 * (@remotion/web-renderer 4.0.549) applies it twice: it is in the picture it takes of the svg, and again when it draws
 * that picture. A video made on the customer's device then had stronger colours than the same video from the server.
 */
export const Filtered: React.FC<{ filter?: string; children: React.ReactNode }> = ({ filter, children }) =>
  filter ? <div style={{ position: "absolute", inset: 0, filter, pointerEvents: "none" }}>{children}</div> : <>{children}</>;
