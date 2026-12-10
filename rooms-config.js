/* NEXUS — rooms server configuration. The published build has NO rooms server: null keeps the HTTP transport off.
   Only the lab server (server/rooms-server.mjs --static) answers this path with its own same-origin API. */
window.NEXUS_ROOMS_API=null;
